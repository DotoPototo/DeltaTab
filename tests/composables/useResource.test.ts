import { describe, test, expect } from 'bun:test';
import { effectScope, ref } from 'vue';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { isStale, useResource, useResources } from '@/composables/useResource';
import type { CacheEntry } from '@/libs/cache';
import { fetchText } from '@/libs/http';
import { MINUTE } from '@/libs/time';
import { settle, stubFetch, tick } from '../helpers';

describe('isStale', () => {
  const now = 1_000_000;
  test('empty entries are stale', () => {
    expect(isStale({}, 1000, 100, now)).toBe(true);
  });

  test('fresh within ttl', () => {
    expect(isStale({ fetchedAt: now - 500 }, 1000, 100, now)).toBe(false);
    expect(isStale({ fetchedAt: now - 1500 }, 1000, 100, now)).toBe(true);
  });

  test('waits out a rate limit, however long ago the failure was', () => {
    expect(isStale({ fetchedAt: now - 5000, failedAt: now - 500, retryAt: now + 1 }, 1000, 100, now)).toBe(false);
    expect(isStale({ fetchedAt: now - 5000, failedAt: now - 500, retryAt: now }, 1000, 100, now)).toBe(true);
  });

  test('backs off after a recent failure', () => {
    expect(isStale({ fetchedAt: now - 5000, failedAt: now - 50 }, 1000, 100, now)).toBe(false);
    expect(isStale({ fetchedAt: now - 5000, failedAt: now - 150 }, 1000, 100, now)).toBe(true);
  });
});

describe('useResource lifecycle', () => {
  const deferred = <T>() => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((r) => (resolve = r));
    return { promise, resolve };
  };

  test('a fetch started for A is not cached after the key goes A → B → A', async () => {
    const config = ref('A');
    const pending: { promise: Promise<string>; resolve: (v: string) => void }[] = [];
    const scope = effectScope();
    const resource = scope.run(() =>
      useResource({
        key: () => config.value,
        fetcher: () => {
          const d = deferred<string>();
          pending.push(d);
          // Like a real widget, the fetcher reads whatever the config is when it runs.
          return d.promise.then((v) => `${v} for ${config.value}`);
        },
        ttl: MINUTE,
      })
    )!;
    await tick();
    expect(pending).toHaveLength(1); // generation 1 fetching for A
    config.value = 'B';
    await tick();
    config.value = 'A';
    await tick();
    pending[0]!.resolve('first');
    await tick();
    await tick();
    const stored = await fakeBrowser.storage.local.get(['cache:A', 'cache:B']);
    expect(stored['cache:A']).toBeUndefined(); // the superseded fetch was dropped…
    expect(pending.length).toBeGreaterThan(1); // …and A fetched again in its own generation
    pending.at(-1)!.resolve('second');
    await tick();
    await tick();
    expect(resource.data).toBe('second for A');
    scope.stop();
  });

  test('fetches once another tab holding the lock goes away without writing', async () => {
    const otherTab = deferred<void>();
    const held = navigator.locks.request('resource:closed', () => otherTab.promise);
    const scope = effectScope();
    const resource = scope.run(() => useResource({ key: 'closed', fetcher: async () => 7, ttl: MINUTE }))!;
    await tick();
    expect(resource.pending).toBe(true);
    otherTab.resolve();
    await held;
    await tick();
    await tick();
    expect(resource.data).toBe(7);
    scope.stop();
  });

  test('a resource disposed while hydrating never starts watching', async () => {
    const scope = effectScope();
    const resource = scope.run(() => useResource({ key: 'K', fetcher: () => new Promise<number>(() => {}), ttl: MINUTE }))!;
    scope.stop(); // before the cache read resolves
    await tick();
    await fakeBrowser.storage.local.set({ 'cache:K': { data: 42, fetchedAt: Date.now() } });
    await tick();
    expect(resource.data).toBeUndefined();
  });

  test('a resource disposed mid-fetch never fetches again or writes its cache', async () => {
    const calls: { resolve: (v: number) => void }[] = [];
    const scope = effectScope();
    scope.run(() =>
      useResource({
        key: 'disposal',
        fetcher: () => {
          const d = deferred<number>();
          calls.push(d);
          return d.promise;
        },
        ttl: MINUTE,
      })
    );
    await tick();
    await tick();
    expect(calls).toHaveLength(1);
    scope.stop(); // the widget is removed while its fetch is in flight
    calls[0]!.resolve(1);
    await tick();
    await tick();
    expect(calls).toHaveLength(1); // no second fetch for an abandoned resource
    expect((await fakeBrowser.storage.local.get('cache:disposal'))['cache:disposal']).toBeUndefined();
  });
});

describe('useResource failures', () => {
  test('a fetch for a superseded key is aborted', async () => {
    // Keys of their own: a lock another test's endless fetch holds is never released.
    const key = ref('abort-a');
    const signals: AbortSignal[] = [];
    const scope = effectScope();
    scope.run(() => useResource({ key, fetcher: (_, signal) => (signals.push(signal), new Promise<number>(() => {})), ttl: MINUTE }));
    await settle();
    expect(signals[0]?.aborted).toBe(false);
    key.value = 'abort-b';
    await settle();
    expect(signals[0]?.aborted).toBe(true);
    expect(signals).toHaveLength(2);
    scope.stop();
    expect(signals[1]?.aborted).toBe(true);
  });

  test('an error’s code and rate-limit reset are kept, and cleared by a success', async () => {
    let fail = true;
    const scope = effectScope();
    const resource = scope.run(() =>
      useResource({
        key: 'coded',
        fetcher: async () => {
          if (fail) throw Object.assign(new Error('Sign in'), { code: 'signedOut' });
          return 1;
        },
        ttl: MINUTE,
      })
    )!;
    await settle();
    expect(resource.error).toBe('Sign in');
    expect(resource.errorCode).toBe('signedOut');
    fail = false;
    await resource.refresh();
    expect(resource.errorCode).toBeUndefined();
    scope.stop();
  });

  test('a rate limit holds off retries until it lifts', async () => {
    stubFetch(() => new Response('', { status: 429, headers: { 'retry-after': '600' } }));
    const scope = effectScope();
    scope.run(() => useResource({ key: 'limited', fetcher: () => fetchText('https://a.dev/'), ttl: MINUTE }));
    await settle();
    const stored = (await fakeBrowser.storage.local.get('cache:limited'))['cache:limited'] as CacheEntry<string>;
    expect(stored.retryAt).toBeGreaterThan(Date.now() + 9 * MINUTE);
    expect(isStale(stored, MINUTE, 0, Date.now() + 5 * MINUTE)).toBe(false);
    scope.stop();
  });
});

describe('useResources', () => {
  test('adding an item fetches only that one; removing one stops it', async () => {
    const items = ref(['a', 'b']);
    const fetched: string[] = [];
    const scope = effectScope();
    const resources = scope.run(() =>
      useResources(items, (item) => ({
        key: `list:${item}`,
        fetcher: async () => (fetched.push(item), item.toUpperCase()),
        ttl: MINUTE,
      }))
    )!;
    await settle();
    expect(fetched.sort()).toEqual(['a', 'b']);
    items.value = ['a', 'b', 'c'];
    await settle();
    expect(fetched.sort()).toEqual(['a', 'b', 'c']);
    expect(resources.list.map(({ item, resource }) => [item, resource.data])).toEqual([
      ['a', 'A'],
      ['b', 'B'],
      ['c', 'C'],
    ]);
    items.value = ['c'];
    await settle();
    expect(resources.list.map(({ item }) => item)).toEqual(['c']);
    await fakeBrowser.storage.local.remove(['cache:list:a', 'cache:list:c']);
    await settle();
    expect(fetched.filter((item) => item === 'a')).toHaveLength(1); // stopped
    expect(fetched.filter((item) => item === 'c')).toHaveLength(2); // still live: refetched once cleared
    scope.stop();
  });

  test('reports an error only when every item failed', async () => {
    const failing = ref(['bad']);
    const scope = effectScope();
    const resources = scope.run(() =>
      useResources(failing, (item) => ({
        key: `status:${item}`,
        fetcher: async () => {
          if (item === 'bad') throw new Error('nope');
          return 1;
        },
        ttl: MINUTE,
      }))
    )!;
    await settle();
    expect(resources.error).toBe('nope');
    expect(resources.updatedAt).toBeUndefined();
    failing.value = ['bad', 'good'];
    await settle();
    expect(resources.error).toBeUndefined();
    expect(resources.list.map(({ resource }) => resource.error)).toEqual(['nope', undefined]);
    expect(resources.updatedAt).toBeNumber();
    scope.stop();
  });
});
