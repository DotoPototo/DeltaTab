import { describe, test, expect } from 'bun:test';
import feeds, { source } from '@/widgets/feeds';
import { fetchSource } from '@/widgets/feeds/sources';
import { stubFetch } from '../../helpers';

describe('cookies', () => {
  const credentialsFor = async (sendCookies?: boolean) => {
    let sent: RequestCredentials | undefined;
    stubFetch((_, init) => ((sent = init.credentials), new Response('<rss><channel></channel></rss>')));
    await fetchSource({ ...source('rss', 'https://a.dev/feed', 'A'), sendCookies }, 10);
    return sent;
  };

  test('a feed is read signed out unless its source opts in', async () => {
    expect(await credentialsFor()).toBe('omit');
    expect(await credentialsFor(true)).toBe('include');
  });

  test('sanitise keeps only a true opt-in', () => {
    const rss = source('rss', 'https://a.dev/feed', 'A');
    const sanitised = feeds.sanitise!({
      ...feeds.defaults(),
      sources: [
        { ...rss, sendCookies: true },
        { ...rss, id: 'b', value: 'https://b.dev/feed', sendCookies: 'yes' as unknown as boolean },
      ],
    });
    expect(sanitised.sources.map((s) => s.sendCookies)).toEqual([true, undefined]);
    expect('sendCookies' in sanitised.sources[1]!).toBe(false);
  });
});

describe('reddit', () => {
  test('the Atom fallback ids match the JSON ones, so read state carries over', async () => {
    stubFetch((url) =>
      url.includes('.json')
        ? new Response('', { status: 429 })
        : new Response(
            '<feed xmlns="http://www.w3.org/2005/Atom"><title>r/rust</title><entry><id>t3_abc12</id><title>Post</title><link href="https://www.reddit.com/r/rust/comments/abc12/post/"/></entry></feed>'
          )
    );
    const [item] = await fetchSource(source('reddit', 'rust', 'r/rust'), 10);
    expect(item?.id).toBe('reddit:abc12');
  });
});
