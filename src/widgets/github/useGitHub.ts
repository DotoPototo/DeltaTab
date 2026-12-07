import { useResource } from '@/composables/useResource';
import { hashKey } from '@/libs/cache';
import { hasConsent } from '@/libs/dataConsent';
import { githubToken, sharedGithubToken } from '@/libs/github';
import { MINUTE } from '@/libs/time';
import { fetchSummary } from './api';

// The cache key is a hash, so the token itself is never stored twice.
export const useGitHub = () => {
  const resource = useResource({
    key: () => (sharedGithubToken.value ? `github:${hashKey(sharedGithubToken.value)}` : null),
    fetcher: () => fetchSummary(sharedGithubToken.value, () => hasConsent('github')),
    ttl: 5 * MINUTE,
  });
  return { token: githubToken, resource };
};
