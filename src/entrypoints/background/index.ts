import { browser } from 'wxt/browser';
import { storage } from 'wxt/utils/storage';
import { pruneCache } from '@/libs/cache';
import { refreshDaily } from '@/libs/wallpaper/daily';
import { migrateLegacyWallpapers, stripLegacyFields } from '@/libs/migrations/wallpapers';
import { SETTINGS_KEY, readSettings, settingsFrom } from '@/libs/settings';
import { DAY } from '@/libs/time';
import { welcomePending } from '@/libs/welcome';
import { REFRESH_ANALYSIS_MESSAGE, sweepOrphans } from '@/libs/wallpaper/library';
import { refreshStaleAnalysesOnce } from '@/libs/wallpaper/refresh';

const REFRESH_ALARM = 'daily-wallpaper';
const REFRESH_PERIOD_MINUTES = 3 * 60;

const refreshActive = async () => {
  const { source } = (await readSettings()).wallpaper;
  if (source === 'library') return;
  try {
    await refreshDaily(source);
  } catch (error) {
    console.warn(`[wallpaper] ${source} refresh failed:`, error);
  }
};

const refreshAnalyses = (first?: string) => refreshStaleAnalysesOnce(first).catch((error) => console.warn('[wallpaper] Analysis failed:', error));
const sweep = () => sweepOrphans().catch((error) => console.warn('[wallpaper] Sweep failed:', error));

const maintenance = async () => {
  await migrateLegacyWallpapers().catch((error) => console.error('[migrate] Wallpaper migration failed:', error));
  await Promise.all([
    sweep(),
    pruneCache(7 * DAY).catch((error) => console.warn('[cache] Prune failed:', error)),
    stripLegacyFields().catch((error) => console.warn('[migrate] Legacy field cleanup failed:', error)),
    refreshAnalyses(),
    refreshActive(),
  ]);
};

// Listeners register synchronously so a woken service worker or event page sees the event that woke it.
const main = () => {
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') welcomePending.setValue(true);
    maintenance();
  });
  browser.runtime.onStartup.addListener(maintenance);

  browser.runtime.onMessage.addListener((message: { type?: string; first?: string }) => {
    if (message?.type === REFRESH_ANALYSIS_MESSAGE) refreshAnalyses(message.first);
  });

  // The worker wakes on every storage write; re-creating the alarm would keep pushing it back.
  browser.alarms.get(REFRESH_ALARM).then((alarm) => {
    if (!alarm) browser.alarms.create(REFRESH_ALARM, { periodInMinutes: REFRESH_PERIOD_MINUTES, delayInMinutes: 1 });
  });
  browser.alarms.onAlarm.addListener(({ name }) => {
    if (name !== REFRESH_ALARM) return;
    refreshActive();
    refreshAnalyses();
    sweep();
  });

  storage.watch(SETTINGS_KEY, (next, previous) => {
    if (settingsFrom(next).wallpaper.source !== settingsFrom(previous).wallpaper.source) refreshActive();
  });

  (browser.action ?? browser.browserAction).onClicked.addListener(() => browser.tabs.create({}));
};

export default defineBackground({ persistent: false, main });
