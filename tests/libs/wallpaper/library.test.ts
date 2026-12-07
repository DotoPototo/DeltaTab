import { describe, test, expect, mock } from 'bun:test';
import { storage } from 'wxt/utils/storage';
import { ACCENT_VERSION } from '@/libs/accent';
import {
  findRecord,
  isAccentStale,
  isStillCurrent,
  libraryItem,
  needsAnalysis,
  saveToLibrary,
  savedCopyOf,
  shuffled,
  takeFromQueue,
  updateAccents,
  updateAnalyses,
  type Wallpaper,
} from '@/libs/wallpaper/library';
import { TONE_VERSION } from '@/libs/wallpaper/tone';

const blobs = new Map<string, unknown>();
mock.module('@/libs/wallpaper/idb', () => ({
  idbGet: async (store: string, key: string) => blobs.get(`${store}/${key}`),
  idbPut: async (records: { store: string; key: string; value: unknown }[]) => {
    for (const { store, key, value } of records) blobs.set(`${store}/${key}`, value);
  },
}));

describe('shuffled', () => {
  const seq = (values: number[]) => () => values.shift() ?? 0;

  test('is a permutation', () => {
    expect(shuffled(['a', 'b', 'c', 'd']).sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  test('avoids repeating the previous image at a bag boundary', () => {
    const result = shuffled(['a', 'b', 'c'], 'c', seq([0.99, 0.99]));
    expect(result[0]).not.toBe('c');
    expect(result.sort()).toEqual(['a', 'b', 'c']);
  });
});

describe('takeFromQueue', () => {
  test('never hands back the wallpaper being replaced', async () => {
    await storage.setItem('local:wallpaper-queue', ['b', 'c']);
    expect(await takeFromQueue(['a', 'b', 'c'], 'b')).toBe('c');
    await storage.setItem('local:wallpaper-queue', ['b']);
    expect(await takeFromQueue(['a', 'b'], 'b')).toBe('a');
  });
});

describe('saveToLibrary', () => {
  test('saving the same daily image twice keeps one copy', async () => {
    const daily = { id: 'daily-bing-20260101', origin: 'bing', day: '20260101' } as Wallpaper;
    blobs.set(`images/${daily.id}`, new Blob());
    blobs.set(`thumbs/${daily.id}`, new Blob());
    const [first, second] = await Promise.all([saveToLibrary(daily), saveToLibrary(daily)]);
    expect(second).toEqual(first);
    expect(await libraryItem.getValue()).toEqual([first]);
  });
});

describe('savedCopyOf', () => {
  test('matches a saved copy by source and day, never an upload', () => {
    const copy = { id: 'x', origin: 'bing', day: '20260101' } as Wallpaper;
    const upload = { id: 'y', origin: 'upload' } as Wallpaper;
    expect(savedCopyOf([upload, copy], { id: 'daily-bing-20260101', origin: 'bing', day: '20260101' } as Wallpaper)).toBe(copy);
    expect(savedCopyOf([copy], { id: 'daily-wikimedia-2026-01-01', origin: 'wikimedia', day: '20260101' } as Wallpaper)).toBeUndefined();
    expect(savedCopyOf([upload], { id: 'z', origin: 'upload' } as Wallpaper)).toBeUndefined();
  });
});

describe('isStillCurrent', () => {
  const at = new Date(2026, 9, 29, 10, 15).getTime();
  test('every tab never keeps the same image', () => {
    expect(isStillCurrent('tab', at, at)).toBe(false);
  });

  test('hourly keeps it within the same clock hour', () => {
    expect(isStillCurrent('hour', at, new Date(2026, 9, 29, 10, 59).getTime())).toBe(true);
    expect(isStillCurrent('hour', at, new Date(2026, 9, 29, 11, 0).getTime())).toBe(false);
  });

  test('daily keeps it until midnight', () => {
    expect(isStillCurrent('day', at, new Date(2026, 9, 29, 23, 59).getTime())).toBe(true);
    expect(isStillCurrent('day', at, new Date(2026, 9, 30, 0, 1).getTime())).toBe(false);
  });
});

describe('updateAccents and updateAnalyses', () => {
  test('an analysis never replaces a hand-picked accent, but still records the tones', async () => {
    await libraryItem.setValue([{ id: 'a', accent: '#111111' } as Wallpaper, { id: 'b', accent: '#222222' } as Wallpaper]);
    const tone = { mean: 0.1, high: 0.4, texture: 0.01 };
    const tones = { centre: tone, 'top-left': tone, 'top-right': tone };

    await updateAccents(new Map([['a', '#ff0000']]), true);
    await updateAnalyses(
      new Map([
        ['a', { accent: '#00ff00', tones }],
        ['b', { accent: '#0000ff', tones }],
      ])
    );
    const [a, b] = await libraryItem.getValue();
    expect(a).toMatchObject({ accent: '#ff0000', accentPicked: true, tones, toneVersion: TONE_VERSION });
    expect(b).toMatchObject({ accent: '#0000ff', accentVersion: ACCENT_VERSION, tones });

    await updateAccents(new Map([['a', '#00ff00']]), false);
    const [reset] = await libraryItem.getValue();
    expect(reset!.accent).toBe('#00ff00');
    expect(reset!.accentPicked).toBeUndefined();
  });
});

describe('needsAnalysis', () => {
  test('a stale accent, or tones missing or measured by an older version, are due an analysis', () => {
    const tone = { mean: 0, high: 0, texture: 0 };
    const tones = { centre: tone, 'top-left': tone, 'top-right': tone };
    const toneVersion = TONE_VERSION;
    expect(needsAnalysis({ id: 'a', accentVersion: ACCENT_VERSION, tones, toneVersion } as Wallpaper)).toBe(false);
    expect(needsAnalysis({ id: 'a', accentVersion: ACCENT_VERSION } as Wallpaper)).toBe(true);
    expect(needsAnalysis({ id: 'a', accentVersion: ACCENT_VERSION, tones } as Wallpaper)).toBe(true);
    expect(needsAnalysis({ id: 'a', accentVersion: ACCENT_VERSION - 1, tones, toneVersion } as Wallpaper)).toBe(true);
    expect(needsAnalysis({ id: 'a', accentVersion: 1, accentPicked: true, tones, toneVersion } as Wallpaper)).toBe(false);
  });
});

describe('isAccentStale', () => {
  test('an accent from an older picker is due a recompute, unless the user picked it', () => {
    expect(isAccentStale({ id: 'a', accentVersion: ACCENT_VERSION - 1 } as Wallpaper)).toBe(true);
    expect(isAccentStale({ id: 'a' } as Wallpaper)).toBe(true); // made before versioning
    expect(isAccentStale({ id: 'a', accentVersion: ACCENT_VERSION } as Wallpaper)).toBe(false);
    expect(isAccentStale({ id: 'a', accentVersion: 1, accentPicked: true } as Wallpaper)).toBe(false);
  });
});

describe('findRecord', () => {
  test('finds the latest library or daily record, or nothing once deleted', () => {
    const older = { id: 'a', accent: '#111111' } as Wallpaper;
    const latest = { id: 'a', accent: '#ff0000', accentPicked: true } as Wallpaper;
    const daily = { id: 'daily-bing-x', accent: '#00ff00' } as Wallpaper;
    expect(findRecord(older.id, [latest], {})).toBe(latest);
    expect(findRecord(daily.id, [latest], { bing: daily })).toBe(daily);
    expect(findRecord('gone', [latest], { bing: daily })).toBeUndefined();
  });
});
