import { fitWithin, processImage, type ProcessOptions, type ProcessedImage } from '@/libs/wallpaper/image';
import { MINUTE, SECOND } from '@/libs/time';
import type { ImageJob, ImageJobResult } from '@/libs/wallpaper/image.worker';
import ImageWorker from '@/libs/wallpaper/image.worker?worker';

// Dev builds process on the main thread: Vite serves workers cross-origin to the extension page,
// and Chromium 150+ kills the renderer for that before any catchable error.

interface QueuedJob {
  blob: Blob;
  options: ProcessOptions;
  resolve: (result: ProcessedImage) => void;
  reject: (error: Error) => void;
}

interface PooledWorker {
  worker: Worker;
  job?: QueuedJob & { id: number };
  // The job's deadline while busy, the idle shutdown otherwise.
  timer?: ReturnType<typeof setTimeout>;
}

// Half the cores less one: a bulk import on every core starves the browser's own drawing.
export const POOL_SIZE = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2) - 1));
const IDLE_TIMEOUT = 30 * SECOND;
// Chrome fires no error when it kills a worker for memory mid-decode.
const JOB_TIMEOUT = 2 * MINUTE;

const pool: PooledWorker[] = [];
const queue: QueuedJob[] = [];
let nextId = 0;

const retire = (slot: PooledWorker) => {
  clearTimeout(slot.timer);
  slot.worker.terminate();
  const index = pool.indexOf(slot);
  if (index !== -1) pool.splice(index, 1);
};

const fail = (slot: PooledWorker, message: string) => {
  retire(slot);
  slot.job?.reject(new Error(message));
  dispatch();
};

const spawn = (): PooledWorker => {
  const slot: PooledWorker = { worker: new ImageWorker() };
  slot.worker.onmessage = ({ data }: MessageEvent<ImageJobResult>) => {
    const { job } = slot;
    if (!job || data.id !== job.id) return;
    slot.job = undefined;
    clearTimeout(slot.timer);
    slot.timer = setTimeout(() => retire(slot), IDLE_TIMEOUT);
    if ('error' in data) job.reject(new Error(data.error));
    else job.resolve(data.result);
    dispatch();
  };
  slot.worker.onerror = (event) => fail(slot, event.message || 'Image worker crashed');
  pool.push(slot);
  return slot;
};

const dispatch = () => {
  while (queue.length) {
    const slot = pool.find((w) => !w.job) ?? (pool.length < POOL_SIZE ? spawn() : undefined);
    if (!slot) return;
    const job = { ...queue.shift()!, id: nextId++ };
    slot.job = job;
    clearTimeout(slot.timer);
    slot.timer = setTimeout(() => fail(slot, 'Image worker stopped responding'), JOB_TIMEOUT);
    slot.worker.postMessage({ id: job.id, blob: job.blob, options: job.options } satisfies ImageJob);
  }
};

export const processInWorker = (blob: Blob, options: ProcessOptions): Promise<ProcessedImage> => {
  if (import.meta.env.DEV || typeof Worker === 'undefined') return processImage(blob, options);
  return new Promise((resolve, reject) => {
    queue.push({ blob, options, resolve, reject });
    dispatch();
  });
};

export const displayTarget = () => {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const [width, height] = fitWithin(Math.round(screen.width * dpr), Math.round(screen.height * dpr), 3840);
  return { width, height };
};
