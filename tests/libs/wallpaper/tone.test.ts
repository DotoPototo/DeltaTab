import { describe, test, expect } from 'bun:test';
import { legibilityFor, measureTone } from '@/libs/wallpaper/tone';

const SIZE = 20;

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

describe('measureTone', () => {
  test('reads relative luminance, not raw channel values', () => {
    expect(measureTone(image(() => 255))).toEqual({ mean: 1, high: 1 });
    expect(measureTone(image(() => 0))).toEqual({ mean: 0, high: 0 });
    // sRGB mid grey is about a fifth as bright in linear light.
    expect(measureTone(image(() => 128)).mean).toBeCloseTo(0.216, 2);
  });

  test('a dark image with bright spots behind the clock has a high tone well above its mean', () => {
    const tone = measureTone(image((x, y) => ((x + y) % 4 === 0 ? 250 : 20)));
    expect(tone.high).toBeGreaterThan(0.9);
    expect(tone.mean).toBeLessThan(0.3);
  });

  test('only the middle, where the clock sits, counts', () => {
    const brightEdges = image((x, y) => (x >= 5 && x < 15 && y >= 6 && y < 15 ? 0 : 255));
    expect(measureTone(brightEdges)).toEqual({ mean: 0, high: 0 });
  });

  test('transparent pixels are ignored', () => {
    expect(measureTone(image(() => 255, 0))).toEqual({ mean: 0, high: 0 });
  });
});

describe('legibilityFor', () => {
  const plain = { dim: 0, blur: 0 };

  test('a dark wallpaper gets no shade and the usual glow', () => {
    expect(legibilityFor({ mean: 0.04, high: 0.05 }, plain)).toEqual({ shade: 0, glow: 0.3, frost: false });
    expect(legibilityFor({ mean: 0.15, high: 0.3 }, plain)).toEqual({ shade: 0, glow: 0.3, frost: false });
  });

  test('a busy, bright wallpaper is shaded behind the clock', () => {
    const { shade, glow } = legibilityFor({ mean: 0.39, high: 0.73 }, plain);
    expect(shade).toBeGreaterThan(0.25);
    expect(shade).toBeLessThanOrEqual(0.45);
    expect(glow).toBe(0.3);
  });

  test('a flat, bright wallpaper gets a stronger glow instead of a visible smudge', () => {
    const { shade, glow } = legibilityFor({ mean: 0.7, high: 0.75 }, plain);
    expect(shade).toBe(0);
    expect(glow).toBeGreaterThan(0.5);
    expect(glow).toBeLessThanOrEqual(0.6);
  });

  test('dim and blur already do part of the work', () => {
    const tone = { mean: 0.39, high: 0.73 };
    const { shade } = legibilityFor(tone, plain);
    expect(legibilityFor(tone, { dim: 0.4, blur: 0 }).shade).toBeLessThan(shade);
    // Fully blurred, the bright patches smear into the mean: a flat image.
    expect(legibilityFor(tone, { dim: 0, blur: 30 }).shade).toBe(0);
  });

  test('subtle leaves every wallpaper alone', () => {
    expect(legibilityFor({ mean: 0.39, high: 0.73 }, plain, 'subtle')).toEqual({ shade: 0, glow: 0.3, frost: false });
  });

  test('strong always backs the clock, frosted, and shades bright images further than auto', () => {
    expect(legibilityFor({ mean: 0.04, high: 0.05 }, plain, 'strong')).toEqual({ shade: 0.15, glow: 0.6, frost: true });
    const tone = { mean: 0.39, high: 0.73 };
    expect(legibilityFor(tone, plain, 'strong').shade).toBeGreaterThan(legibilityFor(tone, plain).shade);
    expect(legibilityFor({ mean: 1, high: 1 }, plain, 'strong').shade).toBe(0.54);
  });
});
