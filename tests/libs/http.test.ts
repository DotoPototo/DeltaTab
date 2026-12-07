import { describe, test, expect } from 'bun:test';
import { HttpError, INSECURE, NetworkError, errorMessage, fetchText } from '@/libs/http';
import { stubFetch } from '../helpers';

describe('errorMessage', () => {
  test('distinguishes rate limits from access denied', () => {
    expect(errorMessage(new HttpError(403, 'https://api.github.com/x', true))).toContain('Rate limited');
    expect(errorMessage(new HttpError(403, 'https://api.github.com/x'))).toBe('Access denied by api.github.com');
    expect(errorMessage(new HttpError(429, 'https://a.dev/'))).toContain('Rate limited');
    expect(errorMessage(new HttpError(404, 'https://a.dev/'))).toBe('Not found');
  });

  test('timeouts and network failures read naturally', () => {
    expect(errorMessage(new DOMException('x', 'TimeoutError'))).toBe('Request timed out');
    expect(errorMessage(new NetworkError())).toBe('Network error');
  });

  test('a bug is not mistaken for a network failure', () => {
    expect(errorMessage(new TypeError('x is null'))).not.toBe('Network error');
  });
});

describe('request', () => {
  test('refuses plain http before anything is sent', async () => {
    let sent = 0;
    stubFetch(() => (sent++, new Response('x')));
    await expect(fetchText('http://example.com/feed.rss?token=secret')).rejects.toThrow(INSECURE);
    expect(sent).toBe(0);
  });

  test('only a 429, or a 403 with no quota left, is a rate limit', async () => {
    const rateLimited = (status: number) => {
      stubFetch(() => new Response('', { status, headers: { 'x-ratelimit-remaining': '0' } }));
      return fetchText('https://api.github.com/x').then(
        () => undefined,
        (e: HttpError) => e.rateLimited
      );
    };
    expect(await rateLimited(429)).toBe(true);
    expect(await rateLimited(403)).toBe(true);
    expect(await rateLimited(404)).toBe(false);
  });

  test('sends cookies only when the caller opts in', async () => {
    const sent: RequestInit[] = [];
    stubFetch((_, init) => (sent.push(init), new Response('x')));
    await fetchText('https://a.dev/');
    await fetchText('https://a.dev/', { credentials: 'include' });
    expect(sent.map((init) => init.credentials)).toEqual(['omit', 'include']);
  });

  test('a failed fetch becomes a NetworkError', async () => {
    stubFetch(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(fetchText('https://a.dev/')).rejects.toBeInstanceOf(NetworkError);
  });
});
