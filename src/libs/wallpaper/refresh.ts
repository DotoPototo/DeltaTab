import { analyseBitmap, type Analysis } from '@/libs/wallpaper/image';
import { dailyItem, displayItem, getImage, libraryItem, needsAnalysis, updateAnalyses, type Wallpaper } from '@/libs/wallpaper/library';

const SAVE_EVERY = 8;
const SAVE_AFTER_MS = 3000;

export interface RefreshDeps {
  analyse: (id: string) => Promise<Analysis | undefined>;
  saveAfterMs: number;
}

// The wallpaper a new tab is showing: the running pass does it next, even if asked after it started.
let priority: string | undefined;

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
const refreshStaleAnalyses = async ({ analyse, saveAfterMs }: RefreshDeps): Promise<number> => {
  const [library, daily] = await Promise.all([libraryItem.getValue(), dailyItem.getValue()]);
  const stale = [...library, ...Object.values(daily)].filter((w): w is Wallpaper => !!w && needsAnalysis(w));
  const queue = stale.map((w) => w.id);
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
    while (queue.length) {
      const index = priority ? queue.indexOf(priority) : -1;
      priority = undefined;
      const [id] = queue.splice(Math.max(index, 0), 1) as [string];
      // A broken image mustn't stop the rest; it's retried next run.
      try {
        const analysis = await analyse(id);
        if (analysis) analyses.set(id, analysis);
      } catch (error) {
        console.warn(`[wallpaper] Couldn't analyse ${id}:`, error);
      }
      if (analyses.size >= SAVE_EVERY || index !== -1) await flush();
    }
  } finally {
    clearInterval(timer);
    await flush();
  }
  if (updated) console.info(`[wallpaper] Analysed ${updated} of ${stale.length} stale wallpapers`);
  return updated;
};

// Skipped if a refresh is running in any context: that run covers everything stale.
export const refreshStaleAnalysesOnce = (first?: string, deps: RefreshDeps = { analyse: analyseStored, saveAfterMs: SAVE_AFTER_MS }) => {
  if (first) priority = first;
  return navigator.locks.request('wallpaper-analysis', { ifAvailable: true }, (lock) => (lock ? refreshStaleAnalyses(deps) : 0)) as Promise<number>;
};
