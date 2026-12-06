import { describe, test, expect, beforeEach, spyOn } from 'bun:test';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { migrateLegacyWallpapers } from '@/libs/migrations/wallpapers';
import { libraryItem, type Wallpaper } from '@/libs/wallpaper/library';

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const failing = () => Promise.reject(new Error('out of memory'));
const local = () => fakeBrowser.storage.local.get(null) as Promise<Record<string, unknown>>;

beforeEach(() => fakeBrowser.reset());

describe('migrateLegacyWallpapers', () => {
  test('a failed conversion keeps the original to retry', async () => {
    await fakeBrowser.storage.local.set({ backgrounds: ['a'], 'bg-data-a': PIXEL, bingImage: 'x' });
    await migrateLegacyWallpapers(failing);
    const stored = await local();
    expect(stored['bg-data-a']).toBe(PIXEL);
    expect(stored.backgrounds).toEqual(['a']);
    expect(stored['legacy-wallpaper-attempts']).toEqual({ a: 1 });
  });

  test('after repeated failures the image is left alone, never deleted', async () => {
    await fakeBrowser.storage.local.set({ backgrounds: ['a'], 'bg-data-a': PIXEL });
    for (let i = 0; i < 5; i++) await migrateLegacyWallpapers(failing);
    const stored = await local();
    expect(stored['bg-data-a']).toBe(PIXEL);
    expect(stored['legacy-wallpaper-attempts']).toEqual({ a: 3 });
  });

  test('an attempt is counted before converting, in case the conversion kills the worker', async () => {
    await fakeBrowser.storage.local.set({ backgrounds: ['a'], 'bg-data-a': PIXEL });
    let during: unknown;
    await migrateLegacyWallpapers(async () => {
      during = (await local())['legacy-wallpaper-attempts'];
      throw new Error('out of memory');
    });
    expect(during).toEqual({ a: 1 });
  });

  test('only fetches image data URLs', async () => {
    await fakeBrowser.storage.local.set({ backgrounds: ['a'], 'bg-data-a': 'https://example.com/x.jpg' });
    const fetchSpy = spyOn(globalThis, 'fetch');
    await migrateLegacyWallpapers(failing);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
    expect((await local())['bg-data-a']).toBeUndefined();
  });

  test('an image converted before an interruption is not imported again', async () => {
    await libraryItem.setValue([{ id: 'x', fingerprint: 'legacy:a' } as Wallpaper]);
    await fakeBrowser.storage.local.set({ backgrounds: ['a'], 'bg-data-a': PIXEL, bingImage: 'x' });
    await migrateLegacyWallpapers(failing); // would fail if it tried
    const stored = await local();
    expect(stored['bg-data-a']).toBeUndefined();
    expect(stored.backgrounds).toBeUndefined();
    expect(stored.bingImage).toBeUndefined();
  });

  test('the other legacy keys are removed even without uploaded images', async () => {
    await fakeBrowser.storage.local.set({ bingImage: 'x', shuffledIndices: [1], settings: 'kept' });
    await migrateLegacyWallpapers(failing);
    expect(await local()).toEqual({ settings: 'kept' });
  });

  test('nothing is written when there is nothing to migrate', async () => {
    const remove = spyOn(fakeBrowser.storage.local, 'remove');
    await migrateLegacyWallpapers(failing);
    expect(remove).not.toHaveBeenCalled();
    remove.mockRestore();
  });
});
