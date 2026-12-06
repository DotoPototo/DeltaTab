import { describe, test, expect } from 'bun:test';
import { legibilityFor, measureTones } from '@/libs/wallpaper/tone';

const SIZE = 40;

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
    expect(measureTones(image(() => 255)).centre).toEqual({ mean: 1, high: 1, texture: 0 });
    expect(measureTones(image(() => 0)).centre).toEqual({ mean: 0, high: 0, texture: 0 });
    // sRGB mid grey is about a fifth as bright in linear light.
    expect(measureTones(image(() => 128)).centre.mean).toBeCloseTo(0.216, 2);
  });

  test('a dark image with bright spots behind the clock has a high tone well above its mean', () => {
    const { centre } = measureTones(image((x, y) => ((x + y) % 4 === 0 ? 250 : 20)));
    expect(centre.high).toBeGreaterThan(0.9);
    expect(centre.mean).toBeLessThan(0.3);
  });

  test('fine detail reads as texture; a smooth gradient of the same range does not', () => {
    const speckled = measureTones(image((x, y) => ((x + y) % 2 ? 230 : 40))).centre;
    const gradient = measureTones(image((x) => 40 + x * 5)).centre;
    expect(speckled.texture).toBeGreaterThan(0.5);
    expect(gradient.texture).toBeLessThan(0.05);
  });

  test('each placement measures only where its clock sits', () => {
    const brightTopLeft = measureTones(image((x, y) => (x < 12 && y < 12 ? 255 : 0)));
    expect(brightTopLeft['top-left'].mean).toBeGreaterThan(0.5);
    expect(brightTopLeft.centre).toEqual({ mean: 0, high: 0, texture: 0 });
    expect(brightTopLeft['top-right']).toEqual({ mean: 0, high: 0, texture: 0 });
  });

  test('transparent pixels are ignored', () => {
    expect(measureTones(image(() => 255, 0)).centre).toEqual({ mean: 0, high: 0, texture: 0 });
  });
});

describe('legibilityFor', () => {
  const plain = { dim: 0, blur: 0 };

  test('a dark wallpaper gets no shade and the usual glow', () => {
    expect(legibilityFor({ mean: 0.04, high: 0.05, texture: 0 }, plain)).toEqual({ shade: 0, glow: 0.3, frost: false });
    expect(legibilityFor({ mean: 0.15, high: 0.3, texture: 0 }, plain)).toEqual({ shade: 0, glow: 0.3, frost: false });
  });

  test('a busy, bright wallpaper is shaded behind the clock', () => {
    const { shade, glow } = legibilityFor({ mean: 0.39, high: 0.73, texture: 0 }, plain);
    expect(shade).toBeGreaterThan(0.25);
    expect(shade).toBeLessThanOrEqual(0.45);
    expect(glow).toBe(0.3);
  });

  test('a flat, bright wallpaper gets a stronger glow instead of a visible smudge', () => {
    const { shade, glow } = legibilityFor({ mean: 0.7, high: 0.75, texture: 0 }, plain);
    expect(shade).toBe(0);
    expect(glow).toBeGreaterThan(0.5);
    expect(glow).toBeLessThanOrEqual(0.6);
  });

  test('dim and blur already do part of the work', () => {
    const tone = { mean: 0.39, high: 0.73, texture: 0 };
    const { shade } = legibilityFor(tone, plain);
    expect(legibilityFor(tone, { dim: 0.4, blur: 0 }).shade).toBeLessThan(shade);
    // Fully blurred, the bright patches smear into the mean: a flat image.
    expect(legibilityFor(tone, { dim: 0, blur: 30 }).shade).toBe(0);
  });

  test('subtle leaves every wallpaper alone', () => {
    expect(legibilityFor({ mean: 0.39, high: 0.73, texture: 0 }, plain, 'subtle')).toEqual({ shade: 0, glow: 0.3, frost: false });
  });

  test('strong always backs the clock, frosted, and shades bright images further than auto', () => {
    expect(legibilityFor({ mean: 0.04, high: 0.05, texture: 0 }, plain, 'strong')).toEqual({ shade: 0.15, glow: 0.6, frost: true });
    const tone = { mean: 0.39, high: 0.73, texture: 0 };
    expect(legibilityFor(tone, plain, 'strong').shade).toBeGreaterThan(legibilityFor(tone, plain).shade);
    expect(legibilityFor({ mean: 1, high: 1, texture: 0 }, plain, 'strong').shade).toBe(0.54);
  });
});
