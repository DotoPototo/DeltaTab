import { computed } from 'vue';
import { useResources } from '@/composables/useResource';
import { hashKey } from '@/libs/cache';
import { hasConsent } from '@/libs/dataConsent';
import { secrets } from '@/libs/secrets';
import { HOUR, MINUTE } from '@/libs/time';
import { useWidgetConfig } from '@/widgets/context';
import { fetchReleases } from './api';
import type { ReleasesConfig } from './index';

export const FRESH = 3 * 24 * HOUR;

export const useReleases = () => {
  const config = useWidgetConfig<ReleasesConfig>();
  // The token is sent only once agreed to (via the GitHub widget); public repos work without it.
  const token = computed(() => (hasConsent('github') ? secrets.state.value.github.trim() : ''));

  // Cached per repo, so adding one fetches only that one.
  const resource = useResources(
    () => config.value.repos,
    (repo) => ({
      // A different token can see different (private) repos, so it gets its own, hashed, cache key.
      // Nothing until the token is read, or the first fetch would be an unauthenticated burst.
      key: () => (secrets.loaded.value ? `releases:${hashKey([repo, config.value.showPrereleases, token.value && hashKey(token.value)])}` : null),
      fetcher: () => fetchReleases(repo, token.value, config.value.showPrereleases),
      // One request per repo an hour: unauthenticated GitHub allows 60 an hour. A mistyped repo
      // fails every time, so retries are spaced out too.
      ttl: HOUR,
      retryAfter: 10 * MINUTE,
    })
  );

  // `shown` is the stable release, or the prerelease for a repo that has only those.
  const rows = computed(() =>
    resource.list
      .filter(({ resource: r }) => r.updatedAt || r.error)
      .map(({ item: repo, resource: { data: releases = [], error } }) => {
        const latest = releases.find((r) => !r.prerelease);
        const pre = releases.find((r) => r.prerelease);
        return { repo, error, latest, pre, shown: latest ?? pre };
      })
      .sort((a, b) => (b.shown?.publishedAt ?? 0) - (a.shown?.publishedAt ?? 0))
  );

  return { config, resource, rows };
};
