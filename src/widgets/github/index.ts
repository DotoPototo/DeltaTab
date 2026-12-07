import { lazy } from '@/libs/lazy';
import { mergeDefaults } from '@/libs/persist';
import { defineWidget } from '@/widgets/types';

export interface GitHubConfig {
  showReviews: boolean;
  showMine: boolean;
}

const defaults = (): GitHubConfig => ({ showReviews: true, showMine: true });

export default defineWidget<GitHubConfig>({
  type: 'github',
  name: 'GitHub',
  description: 'Pull requests waiting on your review, your open PRs with CI status, and unread notifications.',
  icon: 'fa6-brands:github',
  defaults,
  sanitise: (config) => mergeDefaults(defaults(), config),
  permissions: () => ({ consent: 'github' }),
  permissionReason:
    'GitHub sends your access token to GitHub, and only GitHub, to read your pull requests and notifications. Release Radar uses it too, for private repos.',
  view: lazy(() => import('./GitHubWidget.vue')),
  settings: lazy(() => import('./GitHubSettings.vue')),
  glance: lazy(() => import('./GitHubGlance.vue')),
});
