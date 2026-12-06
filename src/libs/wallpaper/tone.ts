import type { ClockPlacement, Contrast } from '@/libs/settings';

// How the wallpaper looks where the clock sits, as relative luminance from 0 to 1.
export interface Tone {
  mean: number;
  // The brighter patches, which white text vanishes into on a busy image.
  high: number;
  // The mean step between neighbouring pixels: fine detail that competes with the clock's strokes.
  texture: number;
}

export type Tones = Record<ClockPlacement, Tone>;

export interface TonePixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

// Where the clock, date and glances sit, as fractions of the screen.
const BOXES: Record<ClockPlacement, Box> = {
  centre: { left: 0.25, right: 0.75, top: 0.3, bottom: 0.72 },
  'top-left': { left: 0.02, right: 0.3, top: 0.05, bottom: 0.35 },
  'top-right': { left: 0.7, right: 0.98, top: 0.05, bottom: 0.35 },
};

// Bumped when measuring changes, so stored tones are measured again.
export const TONE_VERSION = 1;
// Long edge of the image tones are measured on: fine enough to resolve detail the size of the clock's strokes.
export const TONE_SAMPLE_SIZE = 640;
const HIGH_PERCENTILE = 0.9;
const ALPHA_MIN = 128;

const LINEAR = Float64Array.from({ length: 256 }, (_, i) => {
  const c = i / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

const round = (value: number, places: number) => Math.round(value * 10 ** places) / 10 ** places;

// NaN where a pixel is transparent.
const luminances = ({ data, width, height }: TonePixels) =>
  Float32Array.from({ length: width * height }, (_, p) => {
    const i = p * 4;
    return data[i + 3]! < ALPHA_MIN ? NaN : 0.2126 * LINEAR[data[i]!]! + 0.7152 * LINEAR[data[i + 1]!]! + 0.0722 * LINEAR[data[i + 2]!]!;
  });

const measureBox = (lum: Float32Array, width: number, height: number, box: Box): Tone => {
  const values: number[] = [];
  let steps = 0;
  let pairs = 0;
  const step = (a: number, b: number | undefined) => {
    if (b === undefined || Number.isNaN(b)) return;
    steps += Math.abs(a - b);
    pairs++;
  };
  const top = Math.floor(height * box.top);
  const bottom = Math.ceil(height * box.bottom);
  const left = Math.floor(width * box.left);
  const right = Math.ceil(width * box.right);
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const i = y * width + x;
      const v = lum[i]!;
      if (Number.isNaN(v)) continue;
      values.push(v);
      if (x + 1 < right) step(v, lum[i + 1]);
      if (y + 1 < bottom) step(v, lum[i + width]);
    }
  }
  if (!values.length) return { mean: 0, high: 0, texture: 0 };
  values.sort((a, b) => a - b);
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return {
    mean: round(mean, 3),
    high: round(values[Math.floor((values.length - 1) * HIGH_PERCENTILE)]!, 3),
    texture: round(pairs ? steps / pairs : 0, 4),
  };
};

// The part of an image that a centred cover fit shows on a screen of `viewAspect`, as fractions of the image.
const coverCrop = (imageAspect: number, viewAspect: number) => {
  const width = Math.min(1, viewAspect / imageAspect);
  const height = Math.min(1, imageAspect / viewAspect);
  return { left: (1 - width) / 2, top: (1 - height) / 2, width, height };
};

// For one screen shape, which decides the part of the image each placement's box falls on.
export const measureTones = (pixels: TonePixels, viewAspect: number): Tones => {
  const { width, height } = pixels;
  const lum = luminances(pixels);
  const crop = coverCrop(width / height, viewAspect);
  const onImage = (box: Box): Box => ({
    left: crop.left + box.left * crop.width,
    right: crop.left + box.right * crop.width,
    top: crop.top + box.top * crop.height,
    bottom: crop.top + box.bottom * crop.height,
  });
  return Object.fromEntries(Object.entries(BOXES).map(([placement, box]) => [placement, measureBox(lum, width, height, onImage(box))])) as Tones;
};

export interface LegibilityContext {
  // The wallpaper dim and blur settings.
  dim: number;
  blur: number;
  placement: ClockPlacement;
}

export interface Legibility {
  // Blur behind the clock as well, which removes a busy image's texture outright.
  frost: boolean;
  // Opacity of black laid behind the clock. Lost in a busy image's texture, but a visible smudge on a flat one.
  shade: number;
  // Opacity of the glow around each letter, which suits a flat image instead.
  glow: number;
}

// White text on luminance L has contrast 1.05 / (L + 0.05): 0.3 is 3:1, the floor for large text, and 0.18 is
// 4.5:1, the floor for body text. Texture costs legibility that contrast doesn't capture, so busy images aim lower.
const TARGET = 0.3;
const BUSY_TARGET = 0.2;
const STRONG_TARGET = 0.18;
const STRONG_MIN_SHADE = 0.15;
// Below FLAT texture an image is smooth; by BUSY, fully busy.
const FLAT = 0.01;
const BUSY = 0.035;
const MAX_SHADE = 0.45;
const BASE_GLOW = 0.3;
const MAX_GLOW = 0.6;
// Blur smooths texture away, and pulls the bright patches towards the mean.
const BLUR_SMOOTHS_AT = 24;
// The dim gradient runs from this share of its strength at the top to full at the bottom (WallpaperLayer.vue).
const DIM_TOP = 0.45;
// Black over a colour scales its sRGB values; luminance follows roughly to the power 2.2.
const GAMMA = 2.2;

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const dimAt = (placement: ClockPlacement) => {
  const { top, bottom } = BOXES[placement];
  return DIM_TOP + (1 - DIM_TOP) * ((top + bottom) / 2);
};

export const legibilityFor = ({ mean, high, texture }: Tone, { dim, blur, placement }: LegibilityContext, contrast: Contrast = 'auto'): Legibility => {
  if (contrast === 'subtle') return { shade: 0, glow: BASE_GLOW, frost: false };
  const smoothing = Math.min(1, blur / BLUR_SMOOTHS_AT);
  const bright = high - (high - mean) * smoothing;
  const dimmed = bright * (1 - dim * dimAt(placement)) ** GAMMA;
  // The black opacity that would bring the brighter patches down to the target.
  const needed = (target: number) => (dimmed > target ? 1 - (target / dimmed) ** (1 / GAMMA) : 0);
  if (contrast === 'strong') {
    return { shade: round(Math.max(STRONG_MIN_SHADE, needed(STRONG_TARGET)), 2), glow: MAX_GLOW, frost: true };
  }
  const busy = clamp01((texture * (1 - smoothing) - FLAT) / (BUSY - FLAT));
  return {
    shade: round(Math.min(MAX_SHADE, needed(TARGET - (TARGET - BUSY_TARGET) * busy) * busy), 2),
    glow: round(Math.min(MAX_GLOW, BASE_GLOW + needed(TARGET) * (1 - busy)), 2),
    frost: false,
  };
};
