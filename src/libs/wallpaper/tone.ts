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

const round = (value: number) => Math.round(value * 1000) / 1000;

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
  return { mean: round(mean), high: round(values[Math.floor((values.length - 1) * HIGH_PERCENTILE)]!) };
};
