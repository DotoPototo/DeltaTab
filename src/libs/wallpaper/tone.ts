import type { Contrast } from '@/libs/settings';

// How bright the wallpaper is behind the clock, as relative luminance from 0 to 1.
export interface Tone {
  mean: number;
  // The brighter patches, which white text vanishes into on a busy image.
  high: number;
}

export interface TonePixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

// Where the clock and glances sit, as fractions of the image. Cover-cropping trims edges evenly, so this holds.
const BOX = { left: 0.25, right: 0.75, top: 0.3, bottom: 0.72 };
const HIGH_PERCENTILE = 0.85;
const ALPHA_MIN = 128;

const LINEAR = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

const round3 = (value: number) => Math.round(value * 1000) / 1000;

export const measureTone = ({ data, width, height }: TonePixels): Tone => {
  const values: number[] = [];
  const top = Math.floor(height * BOX.top);
  const bottom = Math.ceil(height * BOX.bottom);
  const left = Math.floor(width * BOX.left);
  const right = Math.ceil(width * BOX.right);
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3]! < ALPHA_MIN) continue;
      values.push(0.2126 * LINEAR[data[i]!]! + 0.7152 * LINEAR[data[i + 1]!]! + 0.0722 * LINEAR[data[i + 2]!]!);
    }
  }
  if (!values.length) return { mean: 0, high: 0 };
  values.sort((a, b) => a - b);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return { mean: round3(mean), high: round3(values[Math.floor((values.length - 1) * HIGH_PERCENTILE)]!) };
};

export interface LegibilityContext {
  // The wallpaper dim and blur settings.
  dim: number;
  blur: number;
}

export interface Legibility {
  // Blur behind the clock as well, which removes a busy image's texture outright.
  frost: boolean;
  // Opacity of black laid behind the clock. Lost in a busy image's texture, but a visible smudge on a flat one.
  shade: number;
  // Opacity of the glow around each letter, which suits a flat image instead.
  glow: number;
}

// White text on luminance L has contrast 1.05 / (L + 0.05): 0.3 is 3:1, the floor for large text,
// and 0.18 is 4.5:1, the floor for body text.
const TARGET = 0.3;
const STRONG_TARGET = 0.18;
const STRONG_MIN_SHADE = 0.15;
// How far the brighter patches stand above the mean: below FLAT, the image counts as flat; by BUSY, fully busy.
const FLAT = 0.06;
const BUSY = 0.3;
const MAX_SHADE = 0.45;
const BASE_GLOW = 0.3;
const MAX_GLOW = 0.6;
const BLUR_SMOOTHS_AT = 24;
// The dim gradient's strength halfway down, where the clock sits.
const DIM_AT_CLOCK = 0.725;
// Black over a colour scales its sRGB values; luminance follows roughly to the power 2.2.
const GAMMA = 2.2;

const round = (value: number) => Math.round(value * 100) / 100;

export const legibilityFor = ({ mean, high }: Tone, { dim, blur }: LegibilityContext, contrast: Contrast = 'auto'): Legibility => {
  if (contrast === 'subtle') return { shade: 0, glow: BASE_GLOW, frost: false };
  const bright = high - (high - mean) * Math.min(1, blur / BLUR_SMOOTHS_AT);
  const dimmed = bright * (1 - dim * DIM_AT_CLOCK) ** GAMMA;
  // The black opacity that would bring the brighter patches down to the target.
  const needed = (target: number) => (dimmed > target ? 1 - (target / dimmed) ** (1 / GAMMA) : 0);
  if (contrast === 'strong') {
    return { shade: round(Math.max(STRONG_MIN_SHADE, needed(STRONG_TARGET))), glow: MAX_GLOW, frost: true };
  }
  const busy = Math.min(1, Math.max(0, bright - mean - FLAT) / (BUSY - FLAT));
  return {
    shade: round(Math.min(MAX_SHADE, needed(TARGET) * busy)),
    glow: round(Math.min(MAX_GLOW, BASE_GLOW + needed(TARGET) * (1 - busy))),
    frost: false,
  };
};
