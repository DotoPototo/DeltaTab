import { describe, test, expect, afterEach } from 'bun:test';
import { coverScale, displayTarget, fitWithin, keepsOriginal, storageOptions } from '@/libs/wallpaper/image';

describe('coverScale', () => {
  test('scales down to cover the target box', () => {
    expect(coverScale(6000, 4000, 3000, 1000)).toBe(0.5);
  });

  test('never upscales', () => {
    expect(coverScale(800, 600, 2560, 1440)).toBe(1);
  });
});

describe('fitWithin', () => {
  test('fits the long edge and keeps aspect', () => {
    expect(fitWithin(4000, 2000, 360)).toEqual([360, 180]);
    expect(fitWithin(1000, 3000, 24)).toEqual([8, 24]);
  });

  test('never returns zero', () => {
    expect(fitWithin(10000, 10, 24)).toEqual([24, 1]);
  });
});

describe('storageOptions', () => {
  const display = { width: 2880, height: 1800 };

  test('auto sizes to the screen, a preset to its resolution', () => {
    expect(storageOptions('auto', 0.9, display)).toEqual({ maxWidth: 2880, maxHeight: 1800, viewAspect: 1.6, quality: 0.9 });
    expect(storageOptions('720p', 0.6, display)).toEqual({ maxWidth: 1280, maxHeight: 720, viewAspect: 1.6, quality: 0.6 });
  });

  test('original never resizes and keeps the file', () => {
    expect(storageOptions('original', 1, display)).toEqual({ maxWidth: Infinity, maxHeight: Infinity, viewAspect: 1.6, quality: 1, keepOriginal: true });
    expect(coverScale(6000, 4000, Infinity, Infinity)).toBe(1);
  });
});

describe('keepsOriginal', () => {
  const file = (type: string, bytes = 1000) => new Blob([new Uint8Array(bytes)], { type });

  test('keeps a small, already compressed file that needs no resizing', () => {
    expect(keepsOriginal(file('image/jpeg'), 1, 0.9)).toBe(true);
    expect(keepsOriginal(file('image/jpeg'), 0.5, 0.9)).toBe(false);
    expect(keepsOriginal(file('image/jpeg'), 1, 0.6)).toBe(false);
    expect(keepsOriginal(file('image/webp', 5 * 1024 * 1024), 1, 0.9)).toBe(false);
  });

  test('re-encodes a PNG unless originals are kept, which keeps it lossless', () => {
    expect(keepsOriginal(file('image/png'), 1, 1)).toBe(false);
    expect(keepsOriginal(file('image/png', 20 * 1024 * 1024), 1, 0.6, true)).toBe(true);
  });

  test('re-encodes formats that are not worth keeping even when asked to', () => {
    expect(keepsOriginal(file('image/bmp'), 1, 1, true)).toBe(false);
    expect(keepsOriginal(file('image/gif'), 1, 1, true)).toBe(false);
  });
});

const withScreen = (width: number, height: number, devicePixelRatio: number) =>
  Object.assign(globalThis, { screen: { width, height }, window: { devicePixelRatio } });

describe('displayTarget', () => {
  const saved = { screen: globalThis.screen, window: globalThis.window };
  afterEach(() => Object.assign(globalThis, saved));

  test('keeps the screen shape when capping a 5K display at 4K', () => {
    withScreen(2560, 1440, 2);
    expect(displayTarget()).toEqual({ width: 3840, height: 2160 });
  });

  test('leaves a smaller screen at its physical size', () => {
    withScreen(1920, 1080, 1.5);
    expect(displayTarget()).toEqual({ width: 2880, height: 1620 });
  });
});
