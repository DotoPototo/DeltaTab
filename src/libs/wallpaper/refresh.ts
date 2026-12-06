import { analyseBitmap, type Analysis } from '@/libs/wallpaper/image';
import { dailyItem, displayItem, getImage, libraryItem, needsAnalysis, updateAnalyses, type Wallpaper } from '@/libs/wallpaper/library';

const SAVE_EVERY = 8;
const SAVE_AFTER_MS = 3000;

export interface RefreshDeps {
  analyse: (id: string) => Promise<Analysis | undefined>;
  saveAfterMs: number;
}

const analyseStored = async (id: string) => {
  const image = await getImage(id);
  if (!image) return undefined;
  const [bitmap, display] = await Promise.all([createImageBitmap(image), displayItem.getValue()]);
  try {
    return analyseBitmap(bitmap, display.width / display.height);
  } finally {
    bitmap.close();
  }
};

// Uses the full stored image, never the 360px thumbnail, where small vivid subjects smudge and the pick flips.
// Saves as it goes: the browser may stop the worker mid-library, and the next run resumes.
export const refreshStaleAnalyses = async (
  first?: string,
  { analyse, saveAfterMs }: RefreshDeps = { analyse: analyseStored, saveAfterMs: SAVE_AFTER_MS }
): Promise<number> => {
  const [library, daily] = await Promise.all([libraryItem.getValue(), dailyItem.getValue()]);
  const stale = [...library, ...Object.values(daily)].filter((w): w is Wallpaper => !!w && needsAnalysis(w));
  stale.sort((a, b) => Number(b.id === first) - Number(a.id === first));
  const analyses = new Map<string, Analysis>();
  let updated = 0;
  // Saves are chained; the timer also saves during a slow decode in case the worker is stopped mid-decode.
  let saving = Promise.resolve();
  const flush = () =>
    (saving = saving.then(async () => {
      if (!analyses.size) return;
      const batch = new Map(analyses);
      analyses.clear();
      try {
        await updateAnalyses(batch);
        updated += batch.size;
      } catch (error) {
        console.warn('[wallpaper] Saving analyses failed:', error);
        for (const [id, analysis] of batch) if (!analyses.has(id)) analyses.set(id, analysis);
      }
    }));
  const timer = setInterval(flush, saveAfterMs);
  try {
    for (const w of stale) {
      // A broken image mustn't stop the rest; it's retried next run.
      try {
        const analysis = await analyse(w.id);
        if (analysis) analyses.set(w.id, analysis);
      } catch (error) {
        console.warn(`[wallpaper] Couldn't analyse ${w.id}:`, error);
      }
      if (analyses.size >= SAVE_EVERY || w.id === first) await flush();
    }
  } finally {
    clearInterval(timer);
    await flush();
  }
  if (updated) console.info(`[wallpaper] Analysed ${updated} of ${stale.length} stale wallpapers`);
  return updated;
};

// Skipped if a refresh is running in any context: that run covers everything stale.
export const refreshStaleAnalysesOnce = (first?: string) =>
  navigator.locks.request('wallpaper-analysis', { ifAvailable: true }, (lock) => (lock ? refreshStaleAnalyses(first) : 0)) as Promise<number>;
