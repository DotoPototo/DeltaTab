import { browser } from 'wxt/browser';
import { DEFAULT_QUALITY, processImage, storageOptions } from '@/libs/wallpaper/image';
import { addToLibrary, dailyItem, displayItem, libraryItem, withLibraryLock } from '@/libs/wallpaper/library';

// Converts 1.x `bg-data-<id>` data URLs into the library. A `legacy:<id>` fingerprint stops an
// interrupted run importing one twice; a legacy image is deleted only once its replacement is saved.

const LEGACY_KEYS = [
  'backgrounds',
  'backgrounds-thumbnails',
  'backgrounds-sizes',
  'backgrounds-size',
  'shuffledIndices',
  'currentShuffleIndex',
  'bingImage',
  'bingLastFetch',
  'bingMetadata',
];
const ATTEMPTS_KEY = 'legacy-wallpaper-attempts';
const MAX_ATTEMPTS = 3;

export const migrateLegacyWallpapers = (process: typeof processImage = processImage) =>
  navigator.locks.request('legacy-wallpapers', async () => {
    const { backgrounds, [ATTEMPTS_KEY]: storedAttempts } = await browser.storage.local.get(['backgrounds', ATTEMPTS_KEY]);
    if (!Array.isArray(backgrounds)) {
      // A 1.x install without uploads still left its other keys behind.
      const stored = await browser.storage.local.get([...LEGACY_KEYS, ATTEMPTS_KEY]);
      const leftovers = Object.keys(stored).filter((key) => stored[key] !== undefined);
      if (leftovers.length) await browser.storage.local.remove(leftovers);
      return;
    }

    const attempts = (storedAttempts ?? {}) as Record<string, number>;
    const display = await displayItem.getValue();
    const done = new Set((await libraryItem.getValue()).map((w) => w.fingerprint));
    const remaining: string[] = [];

    for (const id of backgrounds as string[]) {
      const key = `bg-data-${id}`;
      const fingerprint = `legacy:${id}`;
      const data = (await browser.storage.local.get(key))[key];
      if (!done.has(fingerprint) && typeof data === 'string' && data.startsWith('data:image/')) {
        if ((attempts[id] ?? 0) >= MAX_ATTEMPTS) {
          remaining.push(id);
          continue;
        }
        // Counted up front: an image that kills the worker never reaches the catch.
        attempts[id] = (attempts[id] ?? 0) + 1;
        await browser.storage.local.set({ [ATTEMPTS_KEY]: attempts });
        try {
          const blob = await (await fetch(data)).blob();
          await addToLibrary(await process(blob, storageOptions('auto', DEFAULT_QUALITY, display)), { fingerprint });
        } catch (error) {
          console.error(`[migrate] Wallpaper ${id} could not be converted; keeping it to retry:`, error);
          remaining.push(id);
          continue;
        }
      }
      await browser.storage.local.remove(key);
    }

    if (remaining.length) await browser.storage.local.set({ backgrounds: remaining, [ATTEMPTS_KEY]: attempts });
    else await browser.storage.local.remove([...LEGACY_KEYS, ATTEMPTS_KEY]);
  });

// Pre-release builds stored a placeholder image and a single tone on every record, and every new tab parses the whole list.
const LEGACY_FIELDS = ['placeholder', 'tone'];

export const stripLegacyFields = () =>
  withLibraryLock(async () => {
    const stale = (w: object | undefined) => !!w && LEGACY_FIELDS.some((field) => field in w);
    const strip = <W extends object>(w: W) => Object.fromEntries(Object.entries(w).filter(([field]) => !LEGACY_FIELDS.includes(field))) as W;
    const [library, daily] = await Promise.all([libraryItem.getValue(), dailyItem.getValue()]);
    if (library.some(stale)) await libraryItem.setValue(library.map(strip));
    if (Object.values(daily).some(stale)) await dailyItem.setValue(Object.fromEntries(Object.entries(daily).map(([k, w]) => [k, w && strip(w)])));
  });
