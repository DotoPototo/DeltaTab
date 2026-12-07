import { ACCENT_SAMPLE_SIZE, accentCandidates, displayColour, extractAccent } from '@/libs/accent';
import { toHex } from '@/libs/colour';
import { measureTones, TONE_SAMPLE_SIZE, type Tones } from '@/libs/wallpaper/tone';

// Runs once at upload or download, so a new tab never decodes, resizes or analyses anything.

export interface ProcessOptions {
  // Usually the display size × devicePixelRatio.
  maxWidth: number;
  maxHeight: number;
  // Width over height of the screen it's shown on.
  viewAspect: number;
  quality?: number;
  keepOriginal?: boolean;
}

export type ImageResolution = 'auto' | '720p' | '1080p' | '1440p' | '4k' | 'original';

export const RESOLUTIONS: Record<Exclude<ImageResolution, 'auto' | 'original'>, { width: number; height: number }> = {
  '720p': { width: 1280, height: 720 },
  '1080p': { width: 1920, height: 1080 },
  '1440p': { width: 2560, height: 1440 },
  '4k': { width: 3840, height: 2160 },
};

export const DEFAULT_RESOLUTION: ImageResolution = 'auto';
export const DEFAULT_QUALITY = 0.9;

export const aspectOf = ({ width, height }: { width: number; height: number }) => width / height;

export const storageOptions = (resolution: ImageResolution, quality: number, display: { width: number; height: number }): ProcessOptions => {
  const viewAspect = aspectOf(display);
  if (resolution === 'original') return { maxWidth: Infinity, maxHeight: Infinity, viewAspect, quality, keepOriginal: true };
  const { width, height } = resolution === 'auto' ? display : RESOLUTIONS[resolution];
  return { maxWidth: width, maxHeight: height, viewAspect, quality };
};

export interface Analysis {
  accent: string;
  tones: Tones;
}

export interface ProcessedImage extends Analysis {
  image: Blob;
  thumb: Blob;
  width: number;
  height: number;
  // Fills a thumbnail until it loads and tints the clock's halo.
  average: string;
}

const THUMB_SIZE = 360;
const KEEP_ORIGINAL_MAX_BYTES = 4 * 1024 * 1024;
const PASSTHROUGH_TYPES = new Set(['image/jxl', 'image/avif', 'image/webp', 'image/jpeg']);
// A PNG is usually far bigger than a lossy re-encode, so it's kept only when originals are asked for.
const ORIGINAL_TYPES = new Set([...PASSTHROUGH_TYPES, 'image/png']);

// Browsers ship only WebP, JPEG and PNG encoders today; an unsupported type silently falls back to
// PNG, which is how support is detected.
const ENCODE_CANDIDATES = ['image/jxl', 'image/avif', 'image/webp'];
let preferredType: Promise<string> | undefined;

const encodeType = () =>
  (preferredType ??= (async () => {
    const canvas = new OffscreenCanvas(1, 1);
    canvas.getContext('2d'); // convertToBlob needs a rendering context
    for (const type of ENCODE_CANDIDATES) {
      try {
        if ((await canvas.convertToBlob({ type })).type === type) return type;
      } catch {
        // Detection must never break processing.
      }
    }
    return 'image/jpeg';
  })());

export const coverScale = (width: number, height: number, maxWidth: number, maxHeight: number): number =>
  Math.min(1, Math.max(maxWidth / width, maxHeight / height));

export const fitWithin = (width: number, height: number, size: number): [number, number] => {
  const scale = Math.min(1, size / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
};

export const displayTarget = () => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const [width, height] = fitWithin(Math.round(screen.width * dpr), Math.round(screen.height * dpr), 3840);
  return { width, height };
};

const canvasFor = (source: ImageBitmap, width: number, height: number) => {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return { canvas, ctx };
};

// Frees a canvas's backing store now: at 4K that's 33 MB that would otherwise wait for garbage collection.
const release = (canvas: OffscreenCanvas) => {
  canvas.width = canvas.height = 0;
};

const pixelsOf = (source: ImageBitmap, width: number, height: number) => {
  const { canvas, ctx } = canvasFor(source, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);
  release(canvas);
  return { data, width, height };
};

const accentSample = (source: ImageBitmap) => pixelsOf(source, ACCENT_SAMPLE_SIZE, ACCENT_SAMPLE_SIZE);

const accentOf = (sample: ReturnType<typeof accentSample>) => toHex(displayColour(extractAccent(sample)));

const tonesOf = (source: ImageBitmap, viewAspect: number) =>
  measureTones(pixelsOf(source, ...fitWithin(source.width, source.height, TONE_SAMPLE_SIZE)), viewAspect);

export const analyseBitmap = (source: ImageBitmap, viewAspect: number): Analysis => ({
  accent: accentOf(accentSample(source)),
  tones: tonesOf(source, viewAspect),
});

export const accentChoicesOfBitmap = (source: ImageBitmap) => {
  const sample = accentSample(source);
  return { candidates: [...new Set(accentCandidates(sample).map((c) => toHex(displayColour(c))))], automatic: accentOf(sample) };
};

const encode = async (source: ImageBitmap, width: number, height: number, quality: number) => {
  const type = await encodeType();
  const { canvas } = canvasFor(source, width, height);
  try {
    return await canvas.convertToBlob({ type, quality });
  } finally {
    release(canvas);
  }
};

// Re-encoding an already-optimal JPEG/WebP only loses quality, unless a lower quality was asked for.
export const keepsOriginal = (source: Blob, scale: number, quality: number, keepAlways = false) =>
  scale === 1 &&
  (keepAlways ? ORIGINAL_TYPES.has(source.type) : PASSTHROUGH_TYPES.has(source.type) && quality >= DEFAULT_QUALITY && source.size <= KEEP_ORIGINAL_MAX_BYTES);

const averageColour = (data: Uint8ClampedArray) => {
  let r = 0;
  let g = 0;
  let b = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    r += data[i]!;
    g += data[i + 1]!;
    b += data[i + 2]!;
  }
  return toHex(`rgb(${Math.round(r / pixels)}, ${Math.round(g / pixels)}, ${Math.round(b / pixels)})`);
};

export const processImage = async (
  source: Blob,
  { maxWidth, maxHeight, viewAspect, quality = DEFAULT_QUALITY, keepOriginal: keepAlways }: ProcessOptions
): Promise<ProcessedImage> => {
  const original = await createImageBitmap(source);
  const scale = coverScale(original.width, original.height, maxWidth, maxHeight);
  const width = Math.round(original.width * scale);
  const height = Math.round(original.height * scale);

  let sized = original;
  try {
    // Beats a drawImage downscale, and avoids decoding the (often 10+ MB) source twice.
    if (scale < 1) sized = await createImageBitmap(original, { resizeWidth: width, resizeHeight: height, resizeQuality: 'high' });

    const image = keepsOriginal(source, scale, quality, keepAlways) ? source : await encode(sized, width, height, quality);
    const thumb = await encode(sized, ...fitWithin(width, height, THUMB_SIZE), 0.8);
    const sample = accentSample(sized);
    return { image, thumb, width, height, accent: accentOf(sample), tones: tonesOf(sized, viewAspect), average: averageColour(sample.data) };
  } finally {
    original.close();
    if (sized !== original) sized.close();
  }
};
