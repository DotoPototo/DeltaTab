import { storage } from 'wxt/utils/storage';
import { isHexColour } from '@/libs/colour';
import { mergeDefaults } from '@/libs/persist';
import { DEFAULT_DASHBOARD_SHORTCUT, sanitiseShortcut, type Shortcut } from '@/libs/shortcut';
import { DEFAULT_QUALITY, DEFAULT_RESOLUTION, RESOLUTIONS, type ImageResolution } from '@/libs/wallpaper/image';
import { WALLPAPER_SOURCES, type WallpaperSource } from '@/libs/wallpaper/library';

// No Pinia here, so the background worker shares one definition with the pages.

export const SETTINGS_KEY = 'local:settings';

export const DEFAULT_ACCENT = '#718c4d';

export const THEMES = [
  { id: 'transparent', label: 'Transparent' },
  { id: 'blue', label: 'Blue' },
  { id: 'grey', label: 'Grey' },
  { id: 'dark', label: 'Dark' },
  { id: 'matrix', label: 'Matrix' },
  { id: 'retro', label: 'Retro' },
  { id: 'arctic', label: 'Arctic' },
  { id: 'bubblegum', label: 'Bubblegum' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

export const ACCENT_SOURCES = ['wallpaper', 'custom'] as const;
export type AccentSource = (typeof ACCENT_SOURCES)[number];

export const ROTATIONS = ['tab', 'hour', 'day'] as const;
export type Rotation = (typeof ROTATIONS)[number];

export const CLOCK_FORMATS = ['auto', '12', '24'] as const;
export type ClockFormat = (typeof CLOCK_FORMATS)[number];

export const CLOCK_SIZES = ['sm', 'md', 'lg'] as const;
export type ClockSize = (typeof CLOCK_SIZES)[number];

export const CLOCK_WEIGHTS = ['bold', 'light'] as const;
export type ClockWeight = (typeof CLOCK_WEIGHTS)[number];

export const CLOCK_PLACEMENTS = ['centre', 'top-left', 'top-right'] as const;
export type ClockPlacement = (typeof CLOCK_PLACEMENTS)[number];

// How far the clock is set apart from the wallpaper.
export const CONTRASTS = ['subtle', 'auto', 'strong'] as const;
export type Contrast = (typeof CONTRASTS)[number];

export const UNITS = ['auto', 'metric', 'imperial'] as const;
export type Units = (typeof UNITS)[number];

export interface Settings {
  theme: ThemeId;
  accent: { source: AccentSource; custom: string };
  wallpaper: {
    source: WallpaperSource;
    // 0 to 0.7
    dim: number;
    blur: number;
    motion: boolean;
    resolution: ImageResolution;
    // 0.5 to 1
    quality: number;
    rotate: Rotation;
  };
  clock: { format: ClockFormat; seconds: boolean };
  start: {
    clock: boolean;
    clockSize: ClockSize;
    clockWeight: ClockWeight;
    clockPlacement: ClockPlacement;
    date: boolean;
    contrast: Contrast;
    glances: boolean;
    credit: boolean;
  };
  units: Units;
  openDashboard: boolean;
  dashboardShortcut: Shortcut;
  openLinksInNewTab: boolean;
}

export const defaultSettings = (): Settings => ({
  theme: 'transparent',
  accent: { source: 'wallpaper', custom: DEFAULT_ACCENT },
  wallpaper: { source: 'wikimedia', dim: 0, blur: 0, motion: false, rotate: 'tab', resolution: DEFAULT_RESOLUTION, quality: DEFAULT_QUALITY },
  clock: { format: 'auto', seconds: false },
  start: { clock: true, clockSize: 'lg', clockWeight: 'bold', clockPlacement: 'centre', date: true, contrast: 'auto', glances: true, credit: true },
  units: 'auto',
  openDashboard: false,
  dashboardShortcut: { ...DEFAULT_DASHBOARD_SHORTCUT },
  openLinksInNewTab: false,
});

const oneOf = <V extends string>(value: V, allowed: readonly V[], fallback: V): V => (allowed.includes(value) ? value : fallback);
const clamp = (value: number, min: number, max: number, fallback: number) => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback);

export const sanitiseSettings = (settings: Settings): Settings => {
  const d = defaultSettings();
  const { wallpaper, clock, start, accent } = settings;
  return {
    ...settings,
    theme: oneOf(
      settings.theme,
      THEMES.map((t) => t.id),
      d.theme
    ),
    accent: {
      source: oneOf(accent.source, ACCENT_SOURCES, d.accent.source),
      custom: isHexColour(accent.custom) ? accent.custom : d.accent.custom,
    },
    wallpaper: {
      ...wallpaper,
      source: oneOf(wallpaper.source, WALLPAPER_SOURCES, d.wallpaper.source),
      dim: clamp(wallpaper.dim, 0, 0.7, d.wallpaper.dim),
      blur: clamp(wallpaper.blur, 0, 30, d.wallpaper.blur),
      rotate: oneOf(wallpaper.rotate, ROTATIONS, d.wallpaper.rotate),
      resolution: oneOf(wallpaper.resolution, ['auto', 'original', ...(Object.keys(RESOLUTIONS) as ImageResolution[])], d.wallpaper.resolution),
      quality: clamp(wallpaper.quality, 0.5, 1, d.wallpaper.quality),
    },
    clock: { ...clock, format: oneOf(clock.format, CLOCK_FORMATS, d.clock.format) },
    start: {
      ...start,
      clockSize: oneOf(start.clockSize, CLOCK_SIZES, d.start.clockSize),
      clockWeight: oneOf(start.clockWeight, CLOCK_WEIGHTS, d.start.clockWeight),
      clockPlacement: oneOf(start.clockPlacement, CLOCK_PLACEMENTS, d.start.clockPlacement),
      contrast: oneOf(start.contrast, CONTRASTS, d.start.contrast),
    },
    units: oneOf(settings.units, UNITS, d.units),
    dashboardShortcut: sanitiseShortcut(settings.dashboardShortcut, d.dashboardShortcut),
  };
};

export const settingsFrom = (stored: unknown): Settings => sanitiseSettings(mergeDefaults(defaultSettings(), stored));

export const readSettings = async (): Promise<Settings> => settingsFrom(await storage.getItem(SETTINGS_KEY));
