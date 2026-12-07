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

describe('sanitise', () => {
  test('keeps only real subreddit names, in one form', () => {
    const sanitised = feeds.sanitise!({
      ...feeds.defaults(),
      sources: [
        { ...source('reddit', 'Rust+golang', 'A'), id: 'a' },
        { ...source('reddit', 'rust+GOLANG', 'B'), id: 'b' },
        { ...source('reddit', '../../x', 'C'), id: 'c' },
        { ...source('reddit', '', 'D'), id: 'd' },
      ],
    });
    expect(sanitised.sources.map((s) => [s.id, s.value])).toEqual([['a', 'rust+golang']]);
  });
});
