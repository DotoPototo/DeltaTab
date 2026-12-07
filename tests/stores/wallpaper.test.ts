import { describe, test, expect, mock, afterAll } from 'bun:test';
import { ref } from 'vue';
import { defineStore } from 'pinia';
import { defaultSettings } from '@/libs/settings';
import { dateKey } from '@/libs/time';
import { TONE_VERSION } from '@/libs/wallpaper/tone';
import { dailyItem, libraryItem, type Wallpaper } from '@/libs/wallpaper/library';
import { stubFetch, tick } from '../helpers';

mock.module('@/libs/wallpaper/image.worker?worker', () => ({ default: class {} }));
mock.module('@/libs/wallpaper/idb', () => ({ idbGet: async () => new Blob() }));
const { useWallpaperStore } = await import('@/stores/wallpaper');

const saved = { Image: globalThis.Image, screen: globalThis.screen, window: globalThis.window };
Object.assign(globalThis, {
  Image: class {
    src = '';
    decode = async () => undefined;
  },
  screen: { width: 1920, height: 1080 },
  window: { devicePixelRatio: 1 },
});
afterAll(() => Object.assign(globalThis, saved));

// Registered under the real store's id, so persisted settings (and their global registry) stay out of it.
const useFakeSettings = defineStore('settings', () => ({ settings: ref(defaultSettings()) }));

const record = (id: string, extra: Partial<Wallpaper> = {}) => ({ id, origin: 'upload', accentPicked: true, toneVersion: TONE_VERSION, ...extra }) as Wallpaper;

describe('wallpaper store', () => {
  test('showing one of your images while a daily source is chosen switches to yours and keeps it', async () => {
    const { settings } = useFakeSettings();
    const [mine, other] = [record('mine'), record('other')];
    await libraryItem.setValue([mine, other]);
    await dailyItem.setValue({ wikimedia: record('daily-wikimedia', { origin: 'wikimedia', day: dateKey(new Date()) }) });
    const store = useWallpaperStore();
    await store.init();
    expect(store.current?.id).toBe('daily-wikimedia');

    await store.showNow('mine');
    await tick(10);
    expect(settings.wallpaper.source).toBe('library');
    expect(store.current?.id).toBe('mine');
    expect(store.upcoming?.id).toBe('other');
  });

  test('switching to a daily source that has nothing yet keeps your image up', async () => {
    stubFetch(() => Promise.reject(new TypeError('offline')));
    const { settings } = useFakeSettings();
    settings.wallpaper.source = 'library';
    await libraryItem.setValue([record('mine')]);
    const store = useWallpaperStore();
    await store.init();
    expect(store.current?.id).toBe('mine');

    settings.wallpaper.source = 'bing';
    await tick(10);
    expect(store.current?.id).toBe('mine');
    expect(store.url).toBeDefined();
  });

  test('removing the image on screen with nothing to replace it clears it', async () => {
    const { settings } = useFakeSettings();
    settings.wallpaper.source = 'library';
    await libraryItem.setValue([record('mine')]);
    const store = useWallpaperStore();
    await store.init();

    await libraryItem.setValue([]);
    await tick(10);
    expect(store.current).toBeNull();
    expect(store.url).toBeUndefined();
  });
});
