import { describe, test, expect, setSystemTime } from 'bun:test';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { refreshDaily, wikimediaImageUrl } from '@/libs/wallpaper/daily';
import { dailyItem, type Wallpaper } from '@/libs/wallpaper/library';
import { stubFetch } from '../../helpers';

describe('wikimediaImageUrl', () => {
  const image = (source: string, width: number) => ({
    title: 'File:X.jpg',
    file_page: '',
    image: { source, width },
    thumbnail: { source: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/X.jpg/960px-X.jpg?utm_source=x' },
  });

  test('requests the smallest standard thumbnail covering the display', () => {
    expect(wikimediaImageUrl(image('https://upload.wikimedia.org/a/X.jpg', 6000), 2560)).toBe(
      'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/X.jpg/3840px-X.jpg'
    );
    expect(wikimediaImageUrl(image('https://upload.wikimedia.org/a/X.jpg', 6000), 1600)).toContain('/1920px-X.jpg');
  });

  test('uses the original when it is no larger than the thumbnail', () => {
    expect(wikimediaImageUrl(image('https://upload.wikimedia.org/a/X.jpg', 1800), 1600)).toBe('https://upload.wikimedia.org/a/X.jpg');
  });

  test('always rasterises vectors', () => {
    expect(wikimediaImageUrl(image('https://upload.wikimedia.org/a/X.svg', 500), 1600)).toContain('/1920px-');
  });

  test('rasterises formats browsers cannot show, keeping the page of multi-page files', () => {
    const paged = (file: string, thumb: string) => ({
      ...image(`https://upload.wikimedia.org/wikipedia/commons/a/ab/${file}`, 1000),
      thumbnail: { source: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${file}/${thumb}` },
    });
    expect(wikimediaImageUrl(paged('X.tif', 'lossy-page1-640px-X.tif.jpg'), 1600)).toBe(
      'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/X.tif/lossy-page1-1920px-X.tif.jpg'
    );
    expect(wikimediaImageUrl(paged('X.pdf', 'page3-640px-X.pdf.jpg'), 1600)).toEndWith('/X.pdf/page3-1920px-X.pdf.jpg');
    for (const file of ['X.tiff', 'X.djvu', 'X.xcf']) expect(wikimediaImageUrl(paged(file, `640px-${file}.png`), 1600)).toEndWith(`/1920px-${file}.png`);
  });

  test('rejects images hosted anywhere but Wikimedia', () => {
    expect(() => wikimediaImageUrl(image('https://evil.example/X.jpg', 1800), 1600)).toThrow('Unexpected image URL');
    expect(() => wikimediaImageUrl(image('https://wikimedia.org.evil.example/X.jpg', 1800), 1600)).toThrow('Unexpected image URL');
    expect(() => wikimediaImageUrl(image('http://upload.wikimedia.org/X.jpg', 1800), 1600)).toThrow('Unexpected image URL');
  });
});

describe('refreshDaily', () => {
  test('asks the provider at most once per interval while it has an image', async () => {
    // Bing still on yesterday: the image is outdated by the local calendar but not by Bing's.
    const yesterday = { id: 'daily-bing-x', origin: 'bing', day: '20000101' } as Wallpaper;
    await dailyItem.setValue({ bing: yesterday });
    let calls = 0;
    stubFetch(async () => {
      calls++;
      return Response.json({ images: [{ startdate: '20000101', urlbase: '/x', title: '', copyright: '', copyrightlink: '' }] });
    });
    expect(await refreshDaily('bing')).toEqual(yesterday);
    expect(await refreshDaily('bing')).toEqual(yesterday);
    expect(calls).toBe(1);
  });

  test('retries a failed download after a minute rather than half an hour', async () => {
    const yesterday = { id: 'daily-bing-x', origin: 'bing', day: '20000101' } as Wallpaper;
    await dailyItem.setValue({ bing: yesterday });
    let calls = 0;
    stubFetch(async () => {
      calls++;
      return Response.json({ images: [{ startdate: '20000102', urlbase: '/x', title: '', copyright: '', copyrightlink: '' }] });
    });
    const process = async () => {
      throw new Error('Download failed');
    };
    try {
      await expect(refreshDaily('bing', process)).rejects.toThrow('Download failed');
      expect(await refreshDaily('bing', process)).toEqual(yesterday);
      expect(calls).toBe(2);
      setSystemTime(Date.now() + 61_000);
      await expect(refreshDaily('bing', process)).rejects.toThrow('Download failed');
      expect(calls).toBe(4);
    } finally {
      setSystemTime();
    }
  });

  test('waits out the retry interval after a failure even with no image yet', async () => {
    let calls = 0;
    stubFetch(async () => {
      calls++;
      throw new TypeError('offline');
    });
    try {
      await expect(refreshDaily('bing')).rejects.toThrow();
      await expect(refreshDaily('bing')).rejects.toThrow();
      expect(calls).toBe(1);
      setSystemTime(Date.now() + 61_000);
      await expect(refreshDaily('bing')).rejects.toThrow();
      expect(calls).toBe(2);
    } finally {
      setSystemTime();
    }
  });

  test('never downloads a Bing image from another host', async () => {
    const hosts = new Set<string>();
    let urlbase = '';
    stubFetch(async (url: string) => {
      hosts.add(new URL(url).host);
      return Response.json({ images: [{ startdate: '20000101', urlbase, title: '', copyright: '', copyrightlink: '' }] });
    });
    const process = async () => {
      throw new Error('downloaded');
    };
    for (urlbase of ['.evil.example/x', '@evil.example/x', '//evil.example/x']) {
      fakeBrowser.reset();
      await refreshDaily('bing', process).catch(() => undefined);
    }
    expect([...hosts]).toEqual(['www.bing.com']);
  });
});
