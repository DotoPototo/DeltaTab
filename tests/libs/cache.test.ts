import { describe, test, expect } from 'bun:test';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { clearCache, hashKey, pruneCache } from '@/libs/cache';
import { DAY } from '@/libs/time';

describe('hashKey', () => {
  test('is stable and sensitive to content', () => {
    expect(hashKey({ a: 1 })).toBe(hashKey({ a: 1 }));
    expect(hashKey({ a: 1 })).not.toBe(hashKey({ a: 2 }));
  });
});

describe('pruneCache', () => {
  test('drops old entries but keeps ones whose own ttl is longer', async () => {
    fakeBrowser.reset();
    const old = Date.now() - 10 * DAY;
    await fakeBrowser.storage.local.set({ 'cache:short': { fetchedAt: old }, 'cache:long': { fetchedAt: old, ttl: 30 * DAY }, other: { fetchedAt: old } });
    await pruneCache(7 * DAY);
    expect(Object.keys(await fakeBrowser.storage.local.get(null)).sort()).toEqual(['cache:long', 'other']);
  });
});

describe('clearCache', () => {
  test('clears every entry, or only those under the given prefixes', async () => {
    fakeBrowser.reset();
    await fakeBrowser.storage.local.set({ 'cache:github:a': {}, 'cache:releases:b': {}, 'cache:weather:c': {}, github: 'kept' });
    await clearCache('github:', 'releases:');
    expect(Object.keys(await fakeBrowser.storage.local.get(null)).sort()).toEqual(['cache:weather:c', 'github']);
    await clearCache();
    expect(Object.keys(await fakeBrowser.storage.local.get(null))).toEqual(['github']);
  });
});
