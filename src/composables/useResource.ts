import { computed, effectScope, onScopeDispose, reactive, ref, shallowRef, toValue, watch, type EffectScope, type MaybeRefOrGetter } from 'vue';
import { storage } from 'wxt/utils/storage';
import { useEventListener } from '@/composables/useEventListener';
import { cacheStorageKey, type CacheEntry } from '@/libs/cache';
import { HttpError, errorCode, errorMessage } from '@/libs/http';
import { MINUTE } from '@/libs/time';

// Stale-while-revalidate cache in extension storage. A Web Lock per key means ten tabs opened at
// once make one request; storage.onChanged fans the result out.

export interface ResourceOptions<T> {
  key: MaybeRefOrGetter<string | null | undefined>;
  // `signal` aborts once the result can no longer land: the key changed or the resource was disposed.
  fetcher: (previous: T | undefined, signal: AbortSignal) => Promise<T>;
  ttl: number;
  retryAfter?: number;
}

const MAX_RETRY_DELAY = 2 * MINUTE;
const MAX_REVALIDATE_INTERVAL = 5 * MINUTE;

export const isStale = <T>(entry: CacheEntry<T>, ttl: number, retryAfter: number, now = Date.now()): boolean => {
  if (entry.retryAt && now < entry.retryAt) return false;
  if (entry.failedAt && now - entry.failedAt < retryAfter) return false;
  return !entry.fetchedAt || now - entry.fetchedAt >= ttl;
};

export const useResource = <T>({ key, fetcher, ttl, retryAfter = Math.min(ttl, MAX_RETRY_DELAY) }: ResourceOptions<T>) => {
  const entry = shallowRef<CacheEntry<T>>({});
  const inFlight = ref(0);
  const hydrated = ref(false);
  let currentKey: string | null = null;
  let unwatch: (() => void) | undefined;
  // Bumped on key change or dispose, so work for a superseded config never lands, even after A → B → A.
  let generation = 0;
  let aborter = new AbortController();
  let disposed = false;
  const supersede = () => {
    generation++;
    aborter.abort();
    aborter = new AbortController();
  };

  const refresh = async (force = false) => {
    const key = currentKey;
    const started = generation;
    const { signal } = aborter;
    const current = () => started === generation;
    if (!key || disposed) return;
    // Waits rather than skips: a holder that closes mid-fetch never writes, and the re-read below
    // stops waiters refetching what a holder did write.
    await navigator.locks.request(`resource:${key}`, async () => {
      if (!current()) return;
      const latest = (await storage.getItem<CacheEntry<T>>(cacheStorageKey(key))) ?? {};
      if (!current()) return;
      if (!force && !isStale(latest, ttl, retryAfter)) {
        entry.value = latest;
        return;
      }
      inFlight.value++;
      let next: CacheEntry<T>;
      try {
        next = { data: await fetcher(latest.data, signal), fetchedAt: Date.now(), ttl };
      } catch (error) {
        if (!current()) return;
        console.warn(`[resource] ${key}:`, error);
        const retryAt = error instanceof HttpError ? error.retryAt : undefined;
        next = { ...latest, error: errorMessage(error), failedAt: Date.now(), errorCode: errorCode(error), retryAt };
      } finally {
        inFlight.value--;
      }
      if (!current()) return;
      await storage.setItem(cacheStorageKey(key), next);
      if (current()) entry.value = next;
    });
  };

  const revalidate = () => {
    if (!disposed && !document.hidden && isStale(entry.value, ttl, retryAfter))
      refresh().catch((error) => console.warn(`[resource] ${currentKey} couldn't refresh:`, error));
  };

  watch(
    () => toValue(key) || null,
    async (next) => {
      supersede();
      const started = generation;
      unwatch?.();
      unwatch = undefined;
      currentKey = next;
      hydrated.value = false;
      if (!next) {
        entry.value = {};
        return;
      }
      const cached = (await storage.getItem<CacheEntry<T>>(cacheStorageKey(next))) ?? {};
      if (started !== generation) return;
      entry.value = cached;
      hydrated.value = true;
      unwatch = storage.watch<CacheEntry<T>>(cacheStorageKey(next), (value) => {
        entry.value = value ?? {};
        // Cleared from settings: refetch straight away.
        if (!value) revalidate();
      });
      revalidate();
    },
    { immediate: true }
  );

  const interval = setInterval(revalidate, Math.min(ttl, MAX_REVALIDATE_INTERVAL));
  useEventListener(document, 'visibilitychange', revalidate);
  onScopeDispose(() => {
    disposed = true;
    supersede();
    currentKey = null;
    unwatch?.();
    clearInterval(interval);
  });

  const failing = computed(() => !!entry.value.failedAt && entry.value.failedAt >= (entry.value.fetchedAt ?? 0));

  // Reactive, not a bag of refs, so it can be handed straight to <WidgetCard :resource>.
  return reactive({
    data: computed(() => entry.value.data),
    error: computed(() => (failing.value ? entry.value.error : undefined)),
    errorCode: computed(() => (failing.value ? entry.value.errorCode : undefined)),
    updatedAt: computed(() => entry.value.fetchedAt),
    loading: computed(() => inFlight.value > 0),
    hydrated,
    pending: computed(() => !!toValue(key) && !entry.value.fetchedAt && !entry.value.failedAt),
    refresh: () => refresh(true),
  });
};

type Resource<T> = ReturnType<typeof useResource<T>>;

// One resource per item, so adding an item fetches only that one. Each item shows its own error;
// the combined status (for <WidgetCard :resource>) reports one only when every item failed.
export const useResources = <T>(items: MaybeRefOrGetter<string[]>, options: (item: string) => ResourceOptions<T>) => {
  const live = new Map<string, { scope: EffectScope; resource: Resource<T> }>();
  const list = shallowRef<{ item: string; resource: Resource<T> }[]>([]);

  watch(
    () => [...toValue(items)],
    (next) => {
      for (const [item, { scope }] of live) {
        if (next.includes(item)) continue;
        scope.stop();
        live.delete(item);
      }
      for (const item of next) {
        if (live.has(item)) continue;
        const scope = effectScope(true);
        live.set(item, { scope, resource: scope.run(() => useResource(options(item)))! });
      }
      list.value = next.map((item) => ({ item, resource: live.get(item)!.resource }));
    },
    { immediate: true }
  );
  onScopeDispose(() => {
    for (const { scope } of live.values()) scope.stop();
  });

  const resources = computed(() => list.value.map(({ resource }) => resource));
  return reactive({
    list,
    loading: computed(() => resources.value.some((r) => r.loading)),
    hydrated: computed(() => resources.value.every((r) => r.hydrated)),
    pending: computed(() => resources.value.length > 0 && resources.value.every((r) => r.pending)),
    error: computed(() => (resources.value.length && resources.value.every((r) => r.error) ? resources.value[0]!.error : undefined)),
    updatedAt: computed(() => {
      const times = resources.value.flatMap((r) => r.updatedAt ?? []);
      return times.length ? Math.min(...times) : undefined;
    }),
    refresh: () => Promise.all(resources.value.map((r) => r.refresh())),
  });
};
