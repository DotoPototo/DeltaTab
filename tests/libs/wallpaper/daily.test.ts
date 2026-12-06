import { describe, test, expect } from 'bun:test';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { refreshDaily, wikimediaImageUrl } from '@/libs/wallpaper/daily';
import { dailyItem, type Wallpaper } from '@/libs/wallpaper/library';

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

  test('rejects images hosted anywhere but Wikimedia', () => {
    expect(() => wikimediaImageUrl(image('https://evil.example/X.jpg', 1800), 1600)).toThrow('Unexpected image URL');
    expect(() => wikimediaImageUrl(image('https://wikimedia.org.evil.example/X.jpg', 1800), 1600)).toThrow('Unexpected image URL');
    expect(() => wikimediaImageUrl(image('http://upload.wikimedia.org/X.jpg', 1800), 1600)).toThrow('Unexpected image URL');
  });
});

describe('refreshDaily', () => {
  test('asks the provider at most once per interval while it has an image', async () => {
    fakeBrowser.reset();
    // Bing still on yesterday: the image is outdated by the local calendar but not by Bing's.
    const yesterday = { id: 'daily-bing-x', origin: 'bing', day: '20000101' } as Wallpaper;
    await dailyItem.setValue({ bing: yesterday });
    const realFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return Response.json({ images: [{ startdate: '20000101', urlbase: '/x', title: '', copyright: '', copyrightlink: '' }] });
    }) as unknown as typeof fetch;
    try {
      expect(await refreshDaily('bing')).toEqual(yesterday);
      expect(await refreshDaily('bing')).toEqual(yesterday);
      expect(calls).toBe(1);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  test('never downloads a Bing image from another host', async () => {
    const realFetch = globalThis.fetch;
    const hosts = new Set<string>();
    let urlbase = '';
    globalThis.fetch = (async (url: string) => {
      hosts.add(new URL(url).host);
      return Response.json({ images: [{ startdate: '20000101', urlbase, title: '', copyright: '', copyrightlink: '' }] });
    }) as unknown as typeof fetch;
    const process = async () => {
      throw new Error('downloaded');
    };
    try {
      for (urlbase of ['.evil.example/x', '@evil.example/x', '//evil.example/x']) {
        fakeBrowser.reset();
        await refreshDaily('bing', process).catch(() => undefined);
      }
      expect([...hosts]).toEqual(['www.bing.com']);
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
