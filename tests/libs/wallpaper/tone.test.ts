import { describe, test, expect } from 'bun:test';
import { legibilityFor, measureTones } from '@/libs/wallpaper/tone';

const SIZE = 40;
// A square screen shows a square image whole.
const SQUARE = 1;

// Each pixel's grey level from its position.
const image = (grey: (x: number, y: number) => number, alpha = 255) => {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      data.fill(grey(x, y), i, i + 3);
      data[i + 3] = alpha;
    }
  return { data, width: SIZE, height: SIZE };
};

describe('measureTones', () => {
  test('reads relative luminance, not raw channel values', () => {
    expect(
      measureTones(
        image(() => 255),
        SQUARE
      ).centre
    ).toEqual({ mean: 1, high: 1, texture: 0 });
    expect(
      measureTones(
        image(() => 0),
        SQUARE
      ).centre
    ).toEqual({ mean: 0, high: 0, texture: 0 });
    // sRGB mid grey is about a fifth as bright in linear light.
    expect(
      measureTones(
        image(() => 128),
        SQUARE
      ).centre.mean
    ).toBeCloseTo(0.216, 2);
  });

  test('a dark image with bright spots behind the clock has a high tone well above its mean', () => {
    const { centre } = measureTones(
      image((x, y) => ((x + y) % 4 === 0 ? 250 : 20)),
      SQUARE
    );
    expect(centre.high).toBeGreaterThan(0.9);
    expect(centre.mean).toBeLessThan(0.3);
  });

  test('fine detail reads as texture; a smooth gradient of the same range does not', () => {
    const speckled = measureTones(
      image((x, y) => ((x + y) % 2 ? 230 : 40)),
      SQUARE
    ).centre;
    const gradient = measureTones(
      image((x) => 40 + x * 5),
      SQUARE
    ).centre;
    expect(speckled.texture).toBeGreaterThan(0.5);
    expect(gradient.texture).toBeLessThan(0.05);
  });

  test('each placement measures only where its clock sits', () => {
    const brightTopLeft = measureTones(
      image((x, y) => (x < 12 && y < 12 ? 255 : 0)),
      SQUARE
    );
    expect(brightTopLeft['top-left'].mean).toBeGreaterThan(0.5);
    expect(brightTopLeft.centre).toEqual({ mean: 0, high: 0, texture: 0 });
    expect(brightTopLeft['top-right']).toEqual({ mean: 0, high: 0, texture: 0 });
  });

  test('a box is measured where a cover fit puts it on the screen', () => {
    const brightTop = image((_, y) => (y < 8 ? 255 : 0));
    expect(measureTones(brightTop, SQUARE)['top-left'].mean).toBeGreaterThan(0.4);
    // A wide screen crops the top and bottom of a square image, so the corner box lands lower, on the dark part.
    expect(measureTones(brightTop, 16 / 9)['top-left'].mean).toBe(0);
  });

  test('transparent pixels are ignored', () => {
    expect(
      measureTones(
        image(() => 255, 0),
        SQUARE
      ).centre
    ).toEqual({ mean: 0, high: 0, texture: 0 });
  });
});

describe('legibilityFor', () => {
  const plain = { dim: 0, blur: 0, placement: 'centre' } as const;
  const busy = { mean: 0.26, high: 0.6, texture: 0.045 };
  const smooth = { ...busy, texture: 0.004 };

  test('a dark wallpaper gets no shade and the usual glow', () => {
    expect(legibilityFor({ mean: 0.04, high: 0.05, texture: 0.04 }, plain)).toEqual({ shade: 0, glow: 0.3, frost: false });
    expect(legibilityFor({ mean: 0.1, high: 0.18, texture: 0.04 }, plain)).toEqual({ shade: 0, glow: 0.3, frost: false });
  });

  test('a busy, bright wallpaper is shaded behind the clock', () => {
    const { shade, glow } = legibilityFor(busy, plain);
    expect(shade).toBeGreaterThan(0.3);
    expect(shade).toBeLessThanOrEqual(0.45);
    expect(glow).toBe(0.3);
  });

  test('the same brightness without texture gets a deeper glow instead of a visible smudge', () => {
    const { shade, glow } = legibilityFor(smooth, plain);
    expect(shade).toBe(0);
    expect(glow).toBeGreaterThan(0.45);
    expect(legibilityFor({ mean: 0.7, high: 0.75, texture: 0.002 }, plain).glow).toBe(0.6);
  });

  test('dim and blur already do part of the work', () => {
    const { shade } = legibilityFor(busy, plain);
    expect(legibilityFor(busy, { ...plain, dim: 0.4 }).shade).toBeLessThan(shade);
    // Fully blurred, the texture is gone and the bright patches smear into the mean: a flat image.
    expect(legibilityFor(busy, { ...plain, blur: 30 }).shade).toBe(0);
  });

  test('the dim gradient is lighter at the top, so a corner clock is shaded more than a centred one', () => {
    const dimmed = { ...plain, dim: 0.5 };
    expect(legibilityFor(busy, { ...dimmed, placement: 'top-left' }).shade).toBeGreaterThan(legibilityFor(busy, dimmed).shade);
  });

  test('subtle leaves every wallpaper alone', () => {
    expect(legibilityFor(busy, plain, 'subtle')).toEqual({ shade: 0, glow: 0.3, frost: false });
  });

  test('strong always backs the clock, frosted, and shades bright images further than auto', () => {
    expect(legibilityFor({ mean: 0.04, high: 0.05, texture: 0 }, plain, 'strong')).toEqual({ shade: 0.15, glow: 0.6, frost: true });
    expect(legibilityFor(busy, plain, 'strong').shade).toBeGreaterThan(legibilityFor(busy, plain).shade);
    expect(legibilityFor({ mean: 1, high: 1, texture: 0 }, plain, 'strong').shade).toBe(0.54);
  });
});
