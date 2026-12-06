import { describe, test, expect } from 'bun:test';
import { measureTone } from '@/libs/wallpaper/tone';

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
