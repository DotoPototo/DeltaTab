import { storage } from 'wxt/utils/storage';
import { fetchBlob, fetchJson } from '@/libs/http';
import { readSettings } from '@/libs/settings';
import { processImage, storageOptions } from '@/libs/wallpaper/image';
import { MINUTE, dateKey } from '@/libs/time';
import { dailyItem, displayItem, setDaily, sweepOrphans, toWallpaper, type DailySource, type Wallpaper } from '@/libs/wallpaper/library';

interface DailyImage {
  day: string;
  url: string;
  title?: string;
  credit?: string;
  link?: string;
}

interface BingResponse {
  images: { startdate: string; urlbase: string; title: string; copyright: string; copyrightlink: string }[];
}

interface WikimediaResponse {
  image?: {
    title: string;
    thumbnail: { source: string };
    image: { source: string; width: number };
    file_page: string;
    artist?: { text: string };
    description?: { text: string };
    license?: { type: string };
  };
}

// Image URLs come from the API response, so a bad one mustn't send the download elsewhere.
const onHost = (url: URL, host: RegExp) => {
  if (url.protocol !== 'https:' || !host.test(url.host)) throw new Error(`Unexpected image URL: ${url.href}`);
  return url.href;
};

// Wikimedia only serves thumbnails at standard widths; anything else is a 400.
const WIKIMEDIA_WIDTHS = [1280, 1920, 3840];
const WIKIMEDIA_HOST = /(^|\.)wikimedia\.org$/;

export const wikimediaImageUrl = (image: NonNullable<WikimediaResponse['image']>, targetWidth: number): string => {
  const original = new URL(image.image.source);
  // Vectors, documents and formats browsers can't decode only work as rendered thumbnails.
  const thumbnailOnly = /\.(svg|tiff?|pdf|djvu|xcf)$/i.test(original.pathname);
  const width = WIKIMEDIA_WIDTHS.find((w) => w >= targetWidth) ?? WIKIMEDIA_WIDTHS.at(-1)!;
  if (!thumbnailOnly && image.image.width <= width) return onHost(original, WIKIMEDIA_HOST);
  const thumb = new URL(image.thumbnail.source);
  thumb.search = '';
  // Multi-page files name the page: `lossy-page1-640px-X.tif.jpg`.
  thumb.pathname = thumb.pathname.replace(/\/((?:lossy-)?page\d+-)?\d+px-([^/]+)$/, `/$1${width}px-$2`);
  return onHost(thumb, WIKIMEDIA_HOST);
};

const today = (source: DailySource) => {
  const day = dateKey(new Date());
  return source === 'bing' ? day.replaceAll('-', '') : day;
};

export const isOutdated = (wallpaper: Wallpaper, source: DailySource) => !wallpaper.day || wallpaper.day < today(source);

// Bing's day can trail the local date for hours; without a throttle every new tab would ask again.
const CHECK_INTERVAL = 30 * MINUTE;
// A failed check is retried sooner, but not by every tab while offline.
const RETRY_INTERVAL = MINUTE;
const checkedItem = storage.defineItem<Partial<Record<DailySource, number>>>('local:wallpapers-daily-checked', { fallback: {} });
const markChecked = async (source: DailySource, at: number) => checkedItem.setValue({ ...(await checkedItem.getValue()), [source]: at });

const PROVIDERS: Record<DailySource, (targetWidth: number) => Promise<DailyImage>> = {
  async bing() {
    const market = encodeURIComponent(navigator.language || 'en-US');
    const { images } = await fetchJson<BingResponse>(`https://www.bing.com/HPImageArchive.aspx?format=js&idx=0&n=1&mkt=${market}`);
    const [image] = images;
    if (!image) throw new Error('Bing returned no image');
    return {
      day: image.startdate,
      url: onHost(new URL(`${image.urlbase}_UHD.jpg`, 'https://www.bing.com'), /^www\.bing\.com$/),
      title: image.title,
      credit: image.copyright,
      link: image.copyrightlink,
    };
  },

  async wikimedia(targetWidth) {
    const day = dateKey(new Date());
    const { image } = await fetchJson<WikimediaResponse>(`https://api.wikimedia.org/feed/v1/wikipedia/en/featured/${day.replaceAll('-', '/')}`);
    if (!image) throw new Error('No picture of the day yet');
    return {
      day,
      url: wikimediaImageUrl(image, targetWidth),
      title: image.description?.text ?? image.title.replace(/^File:|\.\w+$/g, ''),
      // Attribution as Commons asks for it, with the file page (full licence terms) as the link.
      credit: [image.artist?.text, image.license?.type].filter(Boolean).join(', ') || undefined,
      link: image.file_page,
    };
  },
};

export const DAILY_SOURCES = Object.keys(PROVIDERS) as DailySource[];

const latest = async (source: DailySource, current: Wallpaper | undefined, process: typeof processImage) => {
  const [display, settings] = await Promise.all([displayItem.getValue(), readSettings()]);
  const options = storageOptions(settings.wallpaper.resolution, settings.wallpaper.quality, display);
  const meta = await PROVIDERS[source](Math.min(options.maxWidth, 3840));
  if (current?.day === meta.day) return current;

  const processed = await process(await fetchBlob(meta.url, { timeout: MINUTE }), options);
  const wallpaper = toWallpaper(`daily-${source}-${meta.day}`, processed, source, {
    day: meta.day,
    title: meta.title,
    credit: meta.credit,
    link: meta.link,
  });
  await setDaily(source, wallpaper, processed);
  return wallpaper;
};

// Concurrent callers (tabs, the background alarm) collapse onto one run via a Web Lock.
export const refreshDaily = (source: DailySource, process: typeof processImage = processImage): Promise<Wallpaper | undefined> =>
  navigator.locks.request(`daily:${source}`, async () => {
    const current = (await dailyItem.getValue())[source];
    const checked = await checkedItem.getValue();
    if (Date.now() - (checked[source] ?? 0) < CHECK_INTERVAL) {
      if (current) return current;
      // Only a failed check leaves nothing: offline, every new tab would otherwise retry at once.
      throw new Error(`Couldn’t reach ${source} a moment ago; retrying shortly`);
    }

    const wallpaper = await latest(source, current, process).catch(async (error: unknown) => {
      await markChecked(source, Date.now() - CHECK_INTERVAL + RETRY_INTERVAL);
      throw error;
    });
    await markChecked(source, Date.now());
    if (wallpaper !== current) await sweepOrphans();
    return wallpaper;
  });
