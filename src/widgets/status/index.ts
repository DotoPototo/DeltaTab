import { lazy } from '@/libs/lazy';
import { uniqueBy } from '@/libs/list';
import { mergeDefaults } from '@/libs/persist';
import { defineWidget, hasStrings, isString } from '@/widgets/types';
import type { StatusService } from './services';

export interface StatusConfig {
  services: string[];
  custom: StatusService[];
}

const defaults = (): StatusConfig => ({ services: ['github', 'cloudflare', 'npm', 'vercel', 'anthropic', 'openai'], custom: [] });

export default defineWidget<StatusConfig>({
  type: 'status',
  name: 'Service Status',
  description: 'Live health of the services you depend on. Stays quiet until something breaks.',
  icon: 'material-symbols:monitor-heart-outline-rounded',
  defaults,
  sanitise: (config) => {
    const c = mergeDefaults(defaults(), config);
    return {
      ...c,
      services: uniqueBy(c.services.filter(isString)),
      custom: uniqueBy(c.custom.filter(hasStrings<StatusService>('id', 'name', 'url')), (s) => s.id),
    };
  },
  view: lazy(() => import('./StatusWidget.vue')),
  settings: lazy(() => import('./StatusSettings.vue')),
  glance: lazy(() => import('./StatusGlance.vue')),
});
