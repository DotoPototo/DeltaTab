import { describe, test, expect } from 'bun:test';
import { HttpError } from '@/libs/http';
import { RedditError, fetchReddit, parseSubreddits } from '@/widgets/feeds/reddit';
import { stubFetch } from '../../helpers';

const post = (id: string, stickied = false) => ({
  data: {
    id,
    title: `Post ${id}`,
    permalink: `/r/rust/comments/${id}/post/`,
    url: `https://a.dev/${id}`,
    is_self: false,
    stickied,
    score: 10,
    num_comments: 2,
    created_utc: 1,
    subreddit_name_prefixed: 'r/rust',
  },
});
const listing = (...children: ReturnType<typeof post>[]) => Response.json({ data: { children } });
const html = (status = 200) => new Response('<html>blocked</html>', { status, headers: { 'content-type': 'text/html' } });

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => undefined,
    (error: unknown) => error
  );

describe('parseSubreddits', () => {
  test('takes names, r/ prefixes, any separator, or a pasted link', () => {
    expect(parseSubreddits('rust')).toEqual(['rust']);
    expect(parseSubreddits(' r/rust, /r/golang+webdev ')).toEqual(['rust', 'golang', 'webdev']);
    expect(parseSubreddits('https://www.reddit.com/r/rust+golang/hot/?sort=new')).toEqual(['rust', 'golang']);
    expect(parseSubreddits('old.reddit.com/r/rust')).toEqual(['rust']);
    expect(parseSubreddits('Rust rust')).toEqual(['rust']);
    expect(() => parseSubreddits('reddit.com/r/rust%ZZ')).toThrow('isn’t a subreddit name');
  });

  test('rejects what can’t be a subreddit', () => {
    expect(() => parseSubreddits('')).toThrow('Enter a subreddit');
    expect(() => parseSubreddits('rust/../x')).toThrow('isn’t a subreddit name');
    expect(() => parseSubreddits('https://example.com/r/rust')).toThrow('isn’t a subreddit name');
  });
});

describe('fetchReddit', () => {
  test('reads signed in, dropping stickied posts', async () => {
    const sent: { url: string; credentials?: RequestCredentials }[] = [];
    stubFetch((url, init) => (sent.push({ url, credentials: init.credentials }), listing(post('a', true), post('b'))));
    const items = await fetchReddit('rust+golang', 10);
    expect(items.map((i) => i.id)).toEqual(['reddit:b']);
    expect(items[0]?.discussionUrl).toBe('https://www.reddit.com/r/rust/comments/b/post/');
    expect(sent).toEqual([{ url: 'https://api.reddit.com/r/rust+golang/hot?limit=15&raw_json=1', credentials: 'include' }]);
  });

  test('a relative link is made absolute', async () => {
    stubFetch(() => listing({ data: { ...post('g').data, url: '/gallery/g' } }));
    const [item] = await fetchReddit('rust', 10);
    expect(item?.url).toBe('https://www.reddit.com/gallery/g');
  });

  test('JSON that isn’t a listing fails cleanly', async () => {
    stubFetch(() => Response.json({ error: 'nope' }));
    expect(((await failure(fetchReddit('rust', 10))) as Error).message).toBe('Reddit sent something other than posts');
  });

  test('withdrawn while failing, it doesn’t go on to check the sign-in', async () => {
    const controller = new AbortController();
    let checks = 0;
    stubFetch((url) => {
      if (url.includes('/api/me.json')) checks++;
      controller.abort();
      return html(403);
    });
    await failure(fetchReddit('rust', 10, controller.signal));
    expect(checks).toBe(0);
  });

  test('a sign-in page means signed out, once Reddit confirms no one is signed in', async () => {
    stubFetch((url) => (url.includes('/api/me.json') ? Response.json({}) : html()));
    const error = await failure(fetchReddit('rust', 10));
    expect(error).toBeInstanceOf(RedditError);
    expect((error as RedditError).code).toBe('signedOut');
  });

  test('refused while signed in is not mistaken for signed out', async () => {
    stubFetch((url) => (url.includes('/api/me.json') ? Response.json({ data: { name: 'me' } }) : html(403)));
    const error = (await failure(fetchReddit('rust', 10))) as RedditError;
    expect(error.code).toBe('refused');
    expect(error.message).toContain('though you’re signed in');
  });

  test('when the sign-in check is refused too, nothing is assumed about the sign-in', async () => {
    stubFetch(() => html(403));
    const error = (await failure(fetchReddit('rust', 10))) as RedditError;
    expect(error.code).toBe('refused');
    expect(error.message).toContain('Are you signed in');
  });

  test('a subreddit Reddit won’t show is named, without blaming the sign-in', async () => {
    let checks = 0;
    stubFetch((url) => (url.includes('/api/me.json') ? (checks++, Response.json({})) : Response.json({ reason: 'private' }, { status: 403 })));
    expect(((await failure(fetchReddit('secret', 10))) as Error).message).toBe('r/secret is private');
    expect(checks).toBe(0);
  });

  test('a rate limit stays a rate limit', async () => {
    stubFetch(() => new Response('', { status: 429 }));
    const error = (await failure(fetchReddit('rust', 10))) as HttpError;
    expect(error.rateLimited).toBe(true);
  });

  test('sources failing together share one sign-in check', async () => {
    let checks = 0;
    stubFetch((url) => (url.includes('/api/me.json') ? (checks++, Response.json({})) : html()));
    await Promise.all([failure(fetchReddit('rust', 10)), failure(fetchReddit('golang', 10))]);
    expect(checks).toBe(1);
  });
});
