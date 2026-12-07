import { describe, test, expect, mock, afterEach } from 'bun:test';

mock.module('@/libs/wallpaper/image.worker?worker', () => ({ default: class {} }));
const { displayTarget } = await import('@/libs/wallpaper/imageWorker');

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
