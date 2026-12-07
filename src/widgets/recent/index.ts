import { lazy } from '@/libs/lazy';
import { uniqueBy } from '@/libs/list';
import { mergeDefaults } from '@/libs/persist';
import { defineWidget, hasStrings, isString } from '@/widgets/types';
import type { CustomRecipe } from './recipes';

export interface RecentConfig {
  disabled: string[];
  custom: CustomRecipe[];
  days: number;
  sort: 'recent' | 'frequent';
}

const defaults = (): RecentConfig => ({ disabled: [], custom: [], days: 14, sort: 'recent' });

export default defineWidget<RecentConfig>({
  type: 'recent',
  name: 'Recent Work',
  description: 'PRs, issues, tickets, docs and designs from your history, grouped by project. Runs entirely on-device.',
  icon: 'material-symbols:history-rounded',
  defaults,
  sanitise: (config) => {
    const c = mergeDefaults(defaults(), config);
    return {
      ...c,
      disabled: uniqueBy(c.disabled.filter(isString)),
      custom: uniqueBy(c.custom.filter(hasStrings<CustomRecipe>('id', 'label', 'pattern')), (r) => r.id),
    };
  },
  view: lazy(() => import('./RecentWidget.vue')),
  settings: lazy(() => import('./RecentSettings.vue')),
  permissions: () => ({ permissions: ['history'] }),
  permissionReason: 'Reads your recent history on this device to find what you were working on. Nothing is sent anywhere.',
});
