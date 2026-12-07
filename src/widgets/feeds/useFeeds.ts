import { computed, onScopeDispose, reactive, ref, watch } from 'vue';
import { useEventListener } from '@/composables/useEventListener';
import { usePermissions } from '@/composables/usePermissions';
import { useResources } from '@/composables/useResource';
import { useShell } from '@/composables/useShell';
import { hashKey } from '@/libs/cache';
import { hasConsent } from '@/libs/dataConsent';
import type { IconName } from '@/libs/icons';
import { MINUTE, SECOND } from '@/libs/time';
import { useWidgetConfig } from '@/widgets/context';
import { sourceKey, type FeedsConfig } from './index';
import { mergeFeeds } from './merge';
import { markSeen, readStateReady, seenIds } from './readState';
import { REDDIT_SIGN_IN, subredditUrl, type RedditProblem } from './reddit';
import { fetchSource, type FeedItem } from './sources';

export const ALL = '__all__';
const MARK_SEEN_DELAY = 3000;
const SIGN_IN_RETRY = 30 * SECOND;

export interface FeedNotice {
  text: string;
  icon: IconName;
  // The sources it concerns, so a source's tab shows only its own.
  sources: string[];
  action?: { label: string; href?: string; run?: () => unknown };
}

const WARNING: IconName = 'material-symbols:warning-outline-rounded';
const LOCKED: IconName = 'material-symbols:lock-open-outline-rounded';

export const useFeeds = () => {
  const config = useWidgetConfig<FeedsConfig>();
  const { open: dashboardOpen } = useShell();
  const sources = computed(() => new Map(config.value.sources.map((s) => [sourceKey(s), s])));

  // Reddit is read signed in, so its sources wait for the user's say-so; the rest never do.
  const redditKeys = computed(() => config.value.sources.filter((s) => s.kind === 'reddit').map(sourceKey));
  const reddit = usePermissions(() => (redditKeys.value.length ? { consent: 'reddit' } : {}));
  const fetchable = computed(() => [...sources.value].filter(([, s]) => s.kind !== 'reddit' || reddit.granted.value).map(([key]) => key));

  // Cached per source, so adding one fetches only that one. A source sending cookies gets its own
  // entry: what it read signed in mustn't show once it stops. Keyed by kind, so withdrawing Reddit
  // consent can purge only Reddit's.
  const resource = useResources<FeedItem[]>(fetchable, (key) => ({
    key: () => {
      const source = sources.value.get(key);
      return source && `feeds:${source.kind}:${hashKey([key, config.value.limit, !!source.sendCookies])}`;
    },
    fetcher: (_, signal) => {
      const source = sources.value.get(key)!;
      // Checked as it goes too: the list above can trail a withdrawal by a tick.
      if (source.kind === 'reddit' && !hasConsent('reddit')) throw new Error('Reddit isn’t allowed');
      return fetchSource(source, config.value.limit, signal);
    },
    ttl: 15 * MINUTE,
  }));
  const lists = computed(() => new Map(resource.list.map(({ item, resource: r }) => [item, r])));

  const tab = ref(ALL);
  const tabs = computed(() => [{ value: ALL, label: 'All' }, ...config.value.sources.map((s) => ({ value: sourceKey(s), label: s.label }))]);
  watch(tabs, (options) => {
    if (!options.some((o) => o.value === tab.value)) tab.value = ALL;
  });

  const items = computed(() =>
    mergeFeeds(
      (tab.value === ALL ? fetchable.value : [tab.value]).map((key) => lists.value.get(key)?.data ?? []),
      config.value.filters
    )
  );

  // Signing in happens in another tab, so coming back retries what was waiting on it.
  let signInRetried = 0;
  const retrySignIn = () => {
    const waiting = resource.list.filter(({ resource: r }) => (r.errorCode as RedditProblem | undefined) === 'signedOut');
    if (document.hidden || !waiting.length || Date.now() - signInRetried < SIGN_IN_RETRY) return;
    signInRetried = Date.now();
    for (const { resource: r } of waiting) r.refresh();
  };
  useEventListener(document, 'visibilitychange', retrySignIn);

  const problems = computed(() => {
    const byText = new Map<string, FeedNotice>();
    const add = (notice: FeedNotice) => {
      const same = byText.get(notice.text);
      if (same) same.sources.push(...notice.sources);
      else byText.set(notice.text, notice);
    };
    if (redditKeys.value.length && reddit.granted.value === false)
      add({
        text: 'Reddit needs your reddit.com sign-in to show posts',
        icon: LOCKED,
        sources: [...redditKeys.value],
        action: { label: 'Allow', run: reddit.request },
      });
    for (const { item, resource: r } of resource.list) {
      if (!r.error) continue;
      const code = r.errorCode as RedditProblem | undefined;
      const source = sources.value.get(item);
      const label = `${source?.label}: ${r.error}`;
      // One sign-in serves every Reddit source, so that notice is shared; anything else is the source's own.
      if (code === 'signedOut')
        add({ text: r.error, icon: LOCKED, sources: [item], action: { label: 'Sign in', href: REDDIT_SIGN_IN, run: () => (signInRetried = 0) } });
      else if (code === 'refused' && source)
        add({ text: label, icon: WARNING, sources: [item], action: { label: 'Open Reddit', href: subredditUrl(source.value) } });
      else add({ text: label, icon: WARNING, sources: [item] });
    }
    return [...byText.values()];
  });

  // Every source failing is the card's error, unless something can be done about it: then each is a notice.
  const actionable = computed(() => problems.value.some((n) => n.action));
  const notices = computed(() => (resource.error && !actionable.value ? [] : problems.value.filter((n) => tab.value === ALL || n.sources.includes(tab.value))));
  const card = reactive({
    loading: computed(() => resource.loading),
    pending: computed(() => resource.pending),
    error: computed(() => (actionable.value ? undefined : resource.error)),
    updatedAt: computed(() => resource.updatedAt),
    refresh: () => resource.refresh(),
  });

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

  return { config, sources, resource, card, tab, tabs, items, notices, fresh };
};
