import { describe, test, expect, mock, afterAll } from 'bun:test';
import { ref } from 'vue';
import { createPinia, defineStore, setActivePinia } from 'pinia';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { defaultSettings } from '@/libs/settings';
import { dateKey } from '@/libs/time';
import { TONE_VERSION } from '@/libs/wallpaper/tone';
import { dailyItem, libraryItem, type Wallpaper } from '@/libs/wallpaper/library';

mock.module('@/workers/image.worker?worker', () => ({ default: class {} }));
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
afterAll(() => {
  // The store's storage watchers outlive the test.
  fakeBrowser.reset();
  Object.assign(globalThis, saved);
});

// Registered under the real store's id, so persisted settings (and their global registry) stay out of it.
const useFakeSettings = defineStore('settings', () => ({ settings: ref(defaultSettings()) }));

const settle = () => new Promise((resolve) => setTimeout(resolve, 10));
const record = (id: string, extra: Partial<Wallpaper> = {}) => ({ id, origin: 'upload', accentPicked: true, toneVersion: TONE_VERSION, ...extra }) as Wallpaper;

describe('wallpaper store', () => {
  test('showing one of your images while a daily source is chosen switches to yours and keeps it', async () => {
    fakeBrowser.reset();
    setActivePinia(createPinia());
    const { settings } = useFakeSettings();
    const [mine, other] = [record('mine'), record('other')];
    await libraryItem.setValue([mine, other]);
    await dailyItem.setValue({ wikimedia: record('daily-wikimedia', { origin: 'wikimedia', day: dateKey(new Date()) }) });
    const store = useWallpaperStore();
    await store.init();
    expect(store.current?.id).toBe('daily-wikimedia');

    await store.showNow('mine');
    await settle();
    expect(settings.wallpaper.source).toBe('library');
    expect(store.current?.id).toBe('mine');
    expect(store.upcoming?.id).toBe('other');
  });
});
