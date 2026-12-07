import { describe, test, expect } from 'bun:test';
import { reactive } from 'vue';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { requestPermissions } from '@/composables/usePermissions';
import { revokeConsent } from '@/libs/dataConsent';
import { source } from '@/widgets/feeds';
import { useFeeds } from '@/widgets/feeds/useFeeds';
import { inWidget, settle, stubFetch } from '../../helpers';

const hn = (...ids: string[]) =>
  Response.json({ hits: ids.map((id) => ({ objectID: id, title: `Story ${id}`, url: `https://a.dev/${id}`, points: 1, num_comments: 0, created_at_i: 0 })) });

describe('useFeeds', () => {
  test('sources are fetched on their own; a failing one is noted, not the card', async () => {
    const fetched: string[] = [];
    stubFetch((url) => {
      fetched.push(new URL(url).host);
      return url.includes('algolia') ? hn('1', '2') : new Response('', { status: 500 });
    });
    const config = reactive({ sources: [source('hn', 'front_page', 'HN')], filters: [], limit: 30, density: 'comfortable' });
    const { result, stop } = inWidget(config, useFeeds);
    await settle(10);
    expect(result.items.value.map((i) => i.id)).toEqual(['hn:1', 'hn:2']);

    config.sources.push(source('rss', 'https://b.dev/feed', 'B'));
    await settle(10);
    expect(fetched).toEqual(['hn.algolia.com', 'b.dev']);
    expect(result.notices.value.map((n) => n.text)).toEqual(['B: HTTP 500 for b.dev']);
    expect(result.resource.error).toBeUndefined();

    config.sources.shift();
    await settle(10);
    expect(result.notices.value).toEqual([]);
    expect(result.resource.error).toBe('HTTP 500 for b.dev');
    expect(result.card.error).toBe('HTTP 500 for b.dev');
    stop();
  });

  test('a source sending cookies is cached apart from the same one signed out', async () => {
    let cookies = 0;
    stubFetch((_, init) => {
      if (init.credentials === 'include') cookies++;
      return new Response('<rss><channel><title>B</title><item><title>Hi</title><link>https://b.dev/1</link></item></channel></rss>');
    });
    const feed = source('rss', 'https://b.dev/feed', 'B');
    const config = reactive({ sources: [feed], filters: [], limit: 30, density: 'comfortable' });
    const { stop } = inWidget(config, useFeeds);
    await settle(10);
    config.sources[0]!.sendCookies = true;
    await settle(10);
    expect(cookies).toBe(1);
    stop();
  });

  describe('Reddit', () => {
    const listing = Response.json({
      data: {
        children: [
          {
            data: {
              id: 'r1',
              title: 'R',
              permalink: '/r/rust/comments/r1/',
              url: 'https://a.dev/r',
              is_self: false,
              stickied: false,
              score: 1,
              num_comments: 0,
              created_utc: 1,
              subreddit_name_prefixed: 'r/rust',
            },
          },
        ],
      },
    });
    const feeds = (...sources: ReturnType<typeof source>[]) => reactive({ sources, filters: [], limit: 30, density: 'comfortable' });

    test('is never contacted until allowed, and the rest of the card works meanwhile', async () => {
      const hosts: string[] = [];
      stubFetch((url) => (hosts.push(new URL(url).host), url.includes('algolia') ? hn('1') : listing.clone()));
      const { result, stop } = inWidget(feeds(source('hn', 'front_page', 'HN'), source('reddit', 'rust', 'r/rust')), useFeeds);
      await settle(10);
      expect(hosts).toEqual(['hn.algolia.com']);
      expect(result.items.value.map((i) => i.id)).toEqual(['hn:1']);
      expect(result.resource.hydrated).toBe(true);
      expect(result.notices.value.map((n) => n.action?.label)).toEqual(['Allow']);

      await result.notices.value[0]!.action!.run!();
      await settle(10);
      expect(hosts).toContain('api.reddit.com');
      expect(result.items.value.map((i) => i.id).sort()).toEqual(['hn:1', 'reddit:r1']);
      expect(result.notices.value).toEqual([]);
      stop();
      await revokeConsent('reddit');
    });

    test('signed out, the card offers to sign in rather than failing', async () => {
      await requestPermissions({ consent: 'reddit' });
      stubFetch((url) => (url.includes('/api/me.json') ? Response.json({}) : new Response('<html>', { headers: { 'content-type': 'text/html' } })));
      const { result, stop } = inWidget(feeds(source('reddit', 'rust', 'r/rust'), source('reddit', 'golang', 'r/golang')), useFeeds);
      await settle(10);
      expect(result.resource.error).toBeDefined();
      expect(result.card.error).toBeUndefined();
      expect(result.notices.value.map((n) => n.action?.label)).toEqual(['Sign in']);
      expect(result.notices.value[0]?.sources).toHaveLength(2); // one sign-in serves both
      stop();
      await revokeConsent('reddit');
    });

    test('a source’s tab shows only its own notices', async () => {
      stubFetch((url) => (url.includes('algolia') ? hn('1') : listing.clone()));
      const { result, stop } = inWidget(feeds(source('hn', 'front_page', 'HN'), source('reddit', 'rust', 'r/rust')), useFeeds);
      await settle(10);
      expect(result.notices.value).toHaveLength(1);
      result.tab.value = 'hn:front_page';
      expect(result.notices.value).toEqual([]);
      result.tab.value = 'reddit:rust';
      expect(result.notices.value.map((n) => n.action?.label)).toEqual(['Allow']);
      stop();
    });

    test('a refused source links to its own subreddit', async () => {
      await requestPermissions({ consent: 'reddit' });
      stubFetch((url) => (url.includes('/api/me.json') ? Response.json({ data: { name: 'me' } }) : new Response('<html>', { status: 403 })));
      const { result, stop } = inWidget(feeds(source('reddit', 'rust', 'r/rust'), source('reddit', 'golang', 'r/golang')), useFeeds);
      await settle(10);
      expect(result.notices.value.map((n) => n.action?.href).sort()).toEqual(['https://www.reddit.com/r/golang', 'https://www.reddit.com/r/rust']);
      stop();
      await revokeConsent('reddit');
    });

    test('withdrawing consent purges only what Reddit returned', async () => {
      await requestPermissions({ consent: 'reddit' });
      stubFetch((url) => (url.includes('algolia') ? hn('1') : listing.clone()));
      const { result, stop } = inWidget(feeds(source('hn', 'front_page', 'HN'), source('reddit', 'rust', 'r/rust')), useFeeds);
      await settle(10);
      expect(result.items.value).toHaveLength(2);
      await revokeConsent('reddit');
      await settle(10);
      expect(result.items.value.map((i) => i.id)).toEqual(['hn:1']);
      const cached = Object.keys(await fakeBrowser.storage.local.get(null)).filter((k) => k.startsWith('cache:feeds:'));
      expect(cached).toEqual([expect.stringMatching(/^cache:feeds:hn:/)]);
      stop();
    });
  });
});
