import { describe, test, expect } from 'bun:test';
import { reactive } from 'vue';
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
    expect(result.partialErrors.value).toBe('B: HTTP 500 for b.dev');
    expect(result.resource.error).toBeUndefined();

    config.sources.shift();
    await settle(10);
    expect(result.partialErrors.value).toBe('');
    expect(result.resource.error).toBe('HTTP 500 for b.dev');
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
});
