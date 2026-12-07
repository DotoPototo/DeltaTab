import { computed } from 'vue';
import { hasConsent } from '@/libs/dataConsent';
import { secrets } from '@/libs/secrets';

// One token, shared by the GitHub widget and Release Radar.
export const githubToken = computed(() => secrets.state.value.github.trim());

// What may be sent: nothing until GitHub sharing is allowed.
export const sharedGithubToken = computed(() => (hasConsent('github') ? githubToken.value : ''));

export const githubHeaders = (token: string): HeadersInit => ({
  Accept: 'application/vnd.github+json',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

export const NEW_TOKEN_URL = 'https://github.com/settings/tokens/new?scopes=repo,notifications&description=Delta%20Tab';
