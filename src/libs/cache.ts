import { browser } from 'wxt/browser';

// Stale-while-revalidate cache entries in extension storage, written by useResource.

export interface CacheEntry<T> {
  data?: T;
  fetchedAt?: number;
  // Stored so pruning never drops a long-lived entry early.
  ttl?: number;
  error?: string;
  failedAt?: number;
  // From errorCode(), for a failure the UI offers a fix for.
  errorCode?: string;
  // A rate limit's reset time: no retry before it.
  retryAt?: number;
}

const CACHE_PREFIX = 'cache:';
export const cacheStorageKey = (key: string) => `local:${CACHE_PREFIX}${key}` as const;

export const hashKey = (value: unknown): string => {
  const text = JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
};

// getKeys, where the browser has it, avoids reading every value (notes, wallpaper metadata…).
const cacheKeys = async (): Promise<string[]> => {
  const local = browser.storage.local as typeof browser.storage.local & { getKeys?: () => Promise<string[]> };
  let keys: string[] | undefined;
  try {
    keys = await local.getKeys?.();
  } catch {
    // Unsupported: fall back to reading everything.
  }
  keys ??= Object.keys(await local.get(null));
  return keys.filter((key) => key.startsWith(CACHE_PREFIX));
};

const cacheEntries = async () => {
  const keys = await cacheKeys();
  return keys.length ? Object.entries(await browser.storage.local.get(keys)) : [];
};

export const cacheStats = async () => {
  const entries = await cacheEntries();
  const encoder = new TextEncoder();
  return { count: entries.length, bytes: entries.reduce((sum, [, value]) => sum + encoder.encode(JSON.stringify(value)).length, 0) };
};

// Everything, or only the entries whose resource key starts with one of `prefixes`.
export const clearCache = async (...prefixes: string[]) => {
  const keys = (await cacheKeys()).filter((key) => !prefixes.length || prefixes.some((prefix) => key.startsWith(CACHE_PREFIX + prefix)));
  if (keys.length) await browser.storage.local.remove(keys);
};

export const pruneCache = async (maxAge: number) => {
  const now = Date.now();
  const expired = (entry: CacheEntry<unknown> | undefined) => now - (entry?.fetchedAt ?? 0) > Math.max(maxAge, entry?.ttl ?? 0);
  const stale = (await cacheEntries()).filter(([, v]) => expired(v as CacheEntry<unknown>)).map(([k]) => k);
  if (stale.length) await browser.storage.local.remove(stale);
};
