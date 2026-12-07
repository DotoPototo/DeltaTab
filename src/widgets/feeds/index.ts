import { originsFor } from '@/composables/usePermissions';
import { lazy } from '@/libs/lazy';
import { uniqueBy } from '@/libs/list';
import { mergeDefaults } from '@/libs/persist';
import { defineWidget, hasStrings, isString } from '@/widgets/types';
import { normaliseSubreddits } from './reddit';

export const LOBSTERS_ORIGIN = 'https://lobste.rs/*';

export type FeedKind = 'hn' | 'reddit' | 'lobsters' | 'rss';

export interface FeedSource {
  id: string;
  kind: FeedKind;
  /** HN list tag, "sub1+sub2", Lobsters list, or a feed URL. */
  value: string;
  label: string;
  /** RSS/Atom only: for a private feed that needs the user signed in to its site. */
  sendCookies?: boolean;
}

export interface FeedsConfig {
  sources: FeedSource[];
  filters: string[];
  limit: number;
  density: 'comfortable' | 'compact';
}

export const HN_LISTS = [
  { value: 'front_page', label: 'Front page' },
  { value: 'show_hn', label: 'Show HN' },
  { value: 'ask_hn', label: 'Ask HN' },
];

export const LOBSTERS_LISTS = [
  { value: 'hottest', label: 'Hottest' },
  { value: 'newest', label: 'Newest' },
];

// Keyed by content, not instance id, so a re-created identical source reuses its cached results.
export const sourceKey = ({ kind, value }: Pick<FeedSource, 'kind' | 'value'>) => `${kind}:${value}`;

const KINDS: readonly string[] = ['hn', 'reddit', 'lobsters', 'rss'] satisfies FeedKind[];

const isSource = (value: unknown): value is FeedSource => hasStrings<FeedSource>('id', 'kind', 'value', 'label')(value) && KINDS.includes(value.kind);

export const source = (kind: FeedKind, value: string, label: string): FeedSource => ({ id: crypto.randomUUID(), kind, value, label });

const defaults = (): FeedsConfig => ({
  // Reddit needs the user's sign-in, so it's never a default.
  sources: [source('hn', 'front_page', 'Hacker News')],
  filters: [],
  limit: 30,
  density: 'comfortable',
});

export default defineWidget<FeedsConfig>({
  type: 'feeds',
  name: 'Feeds',
  description: 'Hacker News, Reddit and any RSS or Atom feed, merged into one list.',
  icon: 'material-symbols:rss-feed-rounded',
  defaults,
  // Site access is worked out from each source, so a malformed one would break the whole card.
  sanitise: ({ sources, ...config }) => {
    const c = mergeDefaults(defaults(), config);
    const valid = (Array.isArray(sources) ? sources.filter(isSource) : []).flatMap(({ sendCookies, ...s }): FeedSource[] => {
      // Subreddits go into Reddit links and requests, so only real names are kept.
      const value = s.kind === 'reddit' ? normaliseSubreddits(s.value) : s.value;
      return value ? [{ ...s, value, ...(sendCookies === true && { sendCookies }) }] : [];
    });
    return {
      ...c,
      sources: uniqueBy(uniqueBy(valid, sourceKey), (s) => s.id),
      filters: uniqueBy(c.filters.filter(isString)),
    };
  },
  view: lazy(() => import('./FeedsWidget.vue')),
  settings: lazy(() => import('./FeedsSettings.vue')),
  // HN allows cross-origin reads; other sites are asked for when added. Reddit is asked for on its own,
  // so Hacker News and the rest work without it.
  permissions: (config) => ({
    origins: [
      ...originsFor(config.sources.filter((s) => s.kind === 'rss').map((s) => s.value)),
      ...(config.sources.some((s) => s.kind === 'lobsters') ? [LOBSTERS_ORIGIN] : []),
    ],
  }),
  permissionReason: 'Feeds reads your custom feeds (and Lobsters, if added) straight from their sites. Nothing is sent to them but the request.',
  partialPermissions: (config) => (config.sources.some((s) => s.kind === 'reddit') ? { consent: 'reddit' } : {}),
});
