import { lazy } from '@/libs/lazy';
import { uniqueBy } from '@/libs/list';
import { mergeDefaults } from '@/libs/persist';
import { defineWidget, isString } from '@/widgets/types';
import { parseRepo } from './api';

export interface ReleasesConfig {
  repos: string[];
  showPrereleases: boolean;
}

const defaults = (): ReleasesConfig => ({ repos: ['vuejs/core', 'vitejs/vite', 'microsoft/TypeScript', 'oven-sh/bun', 'wxt-dev/wxt'], showPrereleases: false });

export default defineWidget<ReleasesConfig>({
  type: 'releases',
  name: 'Release Radar',
  description: 'Latest versions of the GitHub projects you depend on, with fresh releases highlighted.',
  icon: 'material-symbols:rocket-launch-outline-rounded',
  defaults,
  // Repos go into GitHub API paths as they are.
  sanitise: (config) => {
    const c = mergeDefaults(defaults(), config);
    return { ...c, repos: uniqueBy(c.repos.filter((r) => isString(r) && parseRepo(r) === r)) };
  },
  view: lazy(() => import('./ReleasesWidget.vue')),
  settings: lazy(() => import('./ReleasesSettings.vue')),
  glance: lazy(() => import('./ReleasesGlance.vue')),
});
