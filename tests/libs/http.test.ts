import { describe, test, expect } from 'bun:test';
import { HttpError, INSECURE, errorMessage, fetchText } from '@/libs/http';

describe('errorMessage', () => {
  test('distinguishes rate limits from access denied', () => {
    expect(errorMessage(new HttpError(403, 'https://api.github.com/x', true))).toContain('Rate limited');
    expect(errorMessage(new HttpError(403, 'https://api.github.com/x'))).toBe('Access denied by api.github.com');
    expect(errorMessage(new HttpError(429, 'https://a.dev/'))).toContain('Rate limited');
    expect(errorMessage(new HttpError(404, 'https://a.dev/'))).toBe('Not found');
  });

  test('timeouts and network failures read naturally', () => {
    expect(errorMessage(new DOMException('x', 'TimeoutError'))).toBe('Request timed out');
    expect(errorMessage(new TypeError('Failed to fetch'))).toBe('Network error');
  });
});

describe('request', () => {
  const withFetch = async <R>(fake: () => Promise<Response>, run: () => Promise<R>): Promise<R> => {
    const original = globalThis.fetch;
    globalThis.fetch = fake as unknown as typeof fetch;
    try {
      return await run();
    } finally {
      globalThis.fetch = original;
    }
  };

  test('refuses plain http before anything is sent', async () => {
    let sent = 0;
    await withFetch(
      async () => (sent++, new Response('x')),
      async () => {
        await expect(fetchText('http://example.com/feed.rss?token=secret')).rejects.toThrow(INSECURE);
        expect(sent).toBe(0);
      }
    );
  });

  test('only a 429, or a 403 with no quota left, is a rate limit', async () => {
    const rateLimited = (status: number) =>
      withFetch(
        async () => new Response('', { status, headers: { 'x-ratelimit-remaining': '0' } }),
        () =>
          fetchText('https://api.github.com/x').then(
            () => undefined,
            (e: HttpError) => e.rateLimited
          )
      );
    expect(await rateLimited(429)).toBe(true);
    expect(await rateLimited(403)).toBe(true);
    expect(await rateLimited(404)).toBe(false);
  });
});
