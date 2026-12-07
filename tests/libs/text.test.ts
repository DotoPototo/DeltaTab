import { describe, test, expect } from 'bun:test';
import { formatBytes, hostname, plural, safeHref, siteName, toHttpsUrl } from '@/libs/text';

describe('text helpers', () => {
  test('plural', () => {
    expect(plural(1, 'image')).toBe('1 image');
    expect(plural(3, 'image')).toBe('3 images');
    expect(plural(2, 'person', 'people')).toBe('2 people');
  });

  test('hostname strips www and tolerates garbage', () => {
    expect(hostname('https://www.bbc.co.uk/news')).toBe('bbc.co.uk');
    expect(hostname('nope')).toBe('');
  });

  test('siteName', () => {
    expect(siteName('https://www.github.com/x')).toBe('Github');
    expect(siteName('https://doto.gg')).toBe('Doto');
    expect(siteName('nope')).toBe('Nope');
  });

  test('safeHref keeps only http(s) URLs', () => {
    expect(safeHref('https://example.com/a')).toBe('https://example.com/a');
    expect(safeHref('http://example.com')).toBe('http://example.com');
    expect(safeHref('javascript:alert(1)')).toBeUndefined();
    expect(safeHref('data:text/html,hi')).toBeUndefined();
    expect(safeHref('/relative')).toBeUndefined();
    expect(safeHref('')).toBeUndefined();
    expect(safeHref(undefined)).toBeUndefined();
  });

  test('formatBytes', () => {
    expect(formatBytes(512 * 1024)).toBe('512 KB');
    expect(formatBytes(3.5 * 1024 ** 2)).toBe('3.5 MB');
  });
});

describe('toHttpsUrl', () => {
  const href = (input: string, keepHttp?: boolean) => toHttpsUrl(input, { keepHttp }).href;

  test('a bare address is https', () => {
    expect(href(' example.com/feed ')).toBe('https://example.com/feed');
    expect(href('localhost:8080')).toBe('https://localhost:8080/');
  });

  test('http is upgraded unless kept', () => {
    expect(href('http://example.com')).toBe('https://example.com/');
    expect(href('HTTP://example.com', true)).toBe('http://example.com/');
  });

  test('anything but a web address is refused', () => {
    for (const input of ['javascript:alert(1)', 'ftp://example.com', 'file:///etc/passwd', 'https://', 'exa mple.com'])
      expect(() => toHttpsUrl(input)).toThrow('That isn’t a web address');
  });
});
