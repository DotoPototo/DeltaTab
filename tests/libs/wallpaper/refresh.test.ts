import { describe, test, expect, beforeEach } from 'bun:test';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { ACCENT_VERSION } from '@/libs/accent';
import { libraryItem, type Wallpaper } from '@/libs/wallpaper/library';
import { refreshStaleAnalysesOnce } from '@/libs/wallpaper/refresh';
import { TONE_VERSION } from '@/libs/wallpaper/tone';

const TONE = { mean: 0.2, high: 0.6, texture: 0.01 };
const TONES = { centre: TONE, 'top-left': TONE, 'top-right': TONE };
const stale = (id: string, extra: Partial<Wallpaper> = {}) => ({ id, accent: '#111111', accentVersion: ACCENT_VERSION - 1, ...extra }) as Wallpaper;
const stored = async () => Object.fromEntries((await libraryItem.getValue()).map((w) => [w.id, w]));
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const result = (accent: string) => ({ accent, tones: TONES });

describe('refreshStaleAnalysesOnce', () => {
  beforeEach(() => fakeBrowser.reset());

  test('an image that fails to decode is skipped; the others are saved', async () => {
    await libraryItem.setValue([stale('a'), stale('broken'), stale('c')]);
    const analyse = async (id: string) => {
      if (id === 'broken') throw new Error('decode failed');
      return result('#ff0000');
    };
    expect(await refreshStaleAnalysesOnce(undefined, { analyse, saveAfterMs: 1000 })).toBe(2);
    const after = await stored();
    expect(after.a).toMatchObject({ accent: '#ff0000', accentVersion: ACCENT_VERSION, tones: TONES, toneVersion: TONE_VERSION });
    expect(after.c).toMatchObject({ accent: '#ff0000', accentVersion: ACCENT_VERSION, tones: TONES });
    expect(after.broken!.accentVersion).toBe(ACCENT_VERSION - 1);
    expect(after.broken!.tones).toBeUndefined();
    expect(after.broken!.toneVersion).toBeUndefined();
  });

  test('finished work is saved while a slow decode is still running', async () => {
    await libraryItem.setValue([stale('fast'), stale('slow')]);
    let releaseSlow!: () => void;
    const slowDone = new Promise<void>((resolve) => (releaseSlow = resolve));
    const analyse = async (id: string) => {
      if (id === 'slow') await slowDone;
      return result('#00ff00');
    };
    const run = refreshStaleAnalysesOnce(undefined, { analyse, saveAfterMs: 20 });
    await sleep(80);
    // the worker could be stopped here: 'fast' must already be stored
    expect((await stored()).fast!.accentVersion).toBe(ACCENT_VERSION);
    expect((await stored()).slow!.accentVersion).toBe(ACCENT_VERSION - 1);
    releaseSlow();
    expect(await run).toBe(2);
    expect((await stored()).slow!.accentVersion).toBe(ACCENT_VERSION);
  });

  test('does the wallpaper on screen first, and never touches an accent picked by hand', async () => {
    await libraryItem.setValue([stale('a'), stale('picked', { accentPicked: true }), stale('shown')]);
    const order: string[] = [];
    const analyse = async (id: string) => {
      order.push(id);
      return result('#0000ff');
    };
    await refreshStaleAnalysesOnce('shown', { analyse, saveAfterMs: 1000 });
    expect(order).toEqual(['shown', 'a', 'picked']);
    expect((await stored()).picked).toMatchObject({ accent: '#111111', accentPicked: true, tones: TONES });
  });

  test('a wallpaper shown while a pass is running is done next and saved straight away', async () => {
    await libraryItem.setValue([stale('a'), stale('b'), stale('c'), stale('shown')]);
    const order: string[] = [];
    let asked: Promise<number> | undefined;
    let savedBeforeNext: boolean | undefined;
    const analyse = async (id: string) => {
      order.push(id);
      if (id === 'a') asked = refreshStaleAnalysesOnce('shown', { analyse, saveAfterMs: 1000 });
      if (id === 'b') savedBeforeNext = (await stored()).shown!.accentVersion === ACCENT_VERSION;
      return result('#0000ff');
    };
    expect(await refreshStaleAnalysesOnce(undefined, { analyse, saveAfterMs: 1000 })).toBe(4);
    expect(await asked).toBe(0);
    expect(order).toEqual(['a', 'shown', 'b', 'c']);
    expect(savedBeforeNext).toBe(true);
  });

  test('an image whose tones are missing or out of date is measured again, and keeps its current accent', async () => {
    await libraryItem.setValue([
      { id: 'old', accent: '#111111', accentVersion: ACCENT_VERSION } as Wallpaper,
      { id: 'outdated', accent: '#333333', accentVersion: ACCENT_VERSION, tones: TONES } as Wallpaper,
      { id: 'done', accent: '#222222', accentVersion: ACCENT_VERSION, tones: TONES, toneVersion: TONE_VERSION } as Wallpaper,
    ]);
    const order: string[] = [];
    const analyse = async (id: string) => {
      order.push(id);
      return result('#0000ff');
    };
    await refreshStaleAnalysesOnce(undefined, { analyse, saveAfterMs: 1000 });
    expect(order).toEqual(['old', 'outdated']);
    expect((await stored()).old).toMatchObject({ accent: '#111111', tones: TONES, toneVersion: TONE_VERSION });
  });
});
