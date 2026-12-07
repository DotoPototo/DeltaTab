import { describe, test, expect, spyOn } from 'bun:test';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { migrateLegacyWallpapers, stripLegacyFields } from '@/libs/migrations/wallpapers';
import { dailyItem, libraryItem, type Wallpaper } from '@/libs/wallpaper/library';

const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
const failing = () => Promise.reject(new Error('out of memory'));
const local = () => fakeBrowser.storage.local.get(null) as Promise<Record<string, unknown>>;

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

describe('stripLegacyFields', () => {
  test('drops pre-release placeholders and single tones from every record', async () => {
    const legacy = { id: 'a', accent: '#123456', placeholder: 'data:image/webp;base64,x', tone: { mean: 0.5 } } as unknown as Wallpaper;
    await libraryItem.setValue([legacy]);
    await dailyItem.setValue({ bing: { ...legacy, id: 'daily-bing-x' } });
    await stripLegacyFields();
    expect(await libraryItem.getValue()).toEqual([{ id: 'a', accent: '#123456' } as Wallpaper]);
    expect(await dailyItem.getValue()).toEqual({ bing: { id: 'daily-bing-x', accent: '#123456' } as Wallpaper });
  });

  test('leaves clean records unwritten, so open tabs are not woken', async () => {
    await libraryItem.setValue([{ id: 'a', accent: '#123456' } as Wallpaper]);
    const write = spyOn(libraryItem, 'setValue');
    await stripLegacyFields();
    expect(write).not.toHaveBeenCalled();
  });
});
