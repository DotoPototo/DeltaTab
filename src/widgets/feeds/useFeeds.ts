import { computed, onScopeDispose, ref, watch } from 'vue';
import { useResources } from '@/composables/useResource';
import { useShell } from '@/composables/useShell';
import { hashKey } from '@/libs/cache';
import { MINUTE } from '@/libs/time';
import { useWidgetConfig } from '@/widgets/context';
import { sourceKey, type FeedsConfig } from './index';
import { mergeFeeds } from './merge';
import { markSeen, readStateReady, seenIds } from './readState';
import { fetchSource } from './sources';

export const ALL = '__all__';
const MARK_SEEN_DELAY = 3000;

export const useFeeds = () => {
  const config = useWidgetConfig<FeedsConfig>();
  const { open: dashboardOpen } = useShell();
  const sources = computed(() => new Map(config.value.sources.map((s) => [sourceKey(s), s])));

  // Cached per source, so adding one fetches only that one. A source sending cookies gets its own
  // entry: what it read signed in mustn't show once it stops.
  const resource = useResources(
    () => [...sources.value.keys()],
    (key) => ({
      key: () => {
        const source = sources.value.get(key);
        return source && `feeds:${hashKey([key, config.value.limit, !!source.sendCookies])}`;
      },
      fetcher: () => fetchSource(sources.value.get(key)!, config.value.limit),
      ttl: 15 * MINUTE,
    })
  );
  const lists = computed(() => new Map(resource.list.map(({ item, resource: r }) => [item, r])));

  const tab = ref(ALL);
  const tabs = computed(() => [{ value: ALL, label: 'All' }, ...config.value.sources.map((s) => ({ value: sourceKey(s), label: s.label }))]);
  watch(tabs, (options) => {
    if (!options.some((o) => o.value === tab.value)) tab.value = ALL;
  });

  const items = computed(() =>
    mergeFeeds(
      (tab.value === ALL ? [...sources.value.keys()] : [tab.value]).map((key) => lists.value.get(key)?.data ?? []),
      config.value.filters
    )
  );

  // Every source failing is the card's error; otherwise each failure is noted above the list.
  const partialErrors = computed(() =>
    resource.error
      ? ''
      : resource.list
          .filter(({ resource: r }) => r.error)
          .map(({ item, resource: r }) => `${sources.value.get(item)?.label}: ${r.error}`)
          .join(' · ')
  );

  const fresh = ref(new Set<string>());
  let seenTimer: ReturnType<typeof setTimeout> | undefined;
  watch(
    [items, dashboardOpen],
    async ([list, visible]) => {
      await readStateReady;
      const unseen = list.filter((item) => !seenIds.value.has(item.id)).map((item) => item.id);
      if (!unseen.length) return;
      // A first-ever load would mark everything new, which is noise rather than signal.
      if (seenIds.value.size) fresh.value = new Set([...fresh.value, ...unseen]);
      clearTimeout(seenTimer);
      // The card stays mounted behind a closed dashboard, where nothing has been seen.
      if (visible) seenTimer = setTimeout(() => markSeen(unseen), MARK_SEEN_DELAY);
    },
    { immediate: true }
  );
  onScopeDispose(() => clearTimeout(seenTimer));

  return { config, sources, resource, tab, tabs, items, partialErrors, fresh };
};
