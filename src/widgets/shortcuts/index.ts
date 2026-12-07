import { lazy } from '@/libs/lazy';
import { uniqueBy } from '@/libs/list';
import { mergeDefaults } from '@/libs/persist';
import { defineWidget, hasStrings, isString } from '@/widgets/types';

export interface Shortcut {
  url: string;
  title: string;
}

export interface ShortcutsConfig {
  topSites: boolean;
  pinned: Shortcut[];
  hidden: string[];
  max: number;
  style: 'tiles' | 'icons' | 'list';
}

const defaults = (): ShortcutsConfig => ({ topSites: true, pinned: [], hidden: [], max: 12, style: 'tiles' });

export default defineWidget<ShortcutsConfig>({
  type: 'shortcuts',
  name: 'Shortcuts',
  description: 'Your pinned sites plus the ones you visit most, with icons from the browser’s own cache.',
  icon: 'material-symbols:bookmark-outline-rounded',
  defaults,
  sanitise: (config) => {
    const c = mergeDefaults(defaults(), config);
    return { ...c, pinned: uniqueBy(c.pinned.filter(hasStrings<Shortcut>('url', 'title')), (s) => s.url), hidden: uniqueBy(c.hidden.filter(isString)) };
  },
  view: lazy(() => import('./ShortcutsWidget.vue')),
  settings: lazy(() => import('./ShortcutsSettings.vue')),
  permissions: (config) => ({ permissions: config.topSites ? ['topSites'] : [] }),
  permissionReason: 'Shows the sites you visit most, read locally from your browser.',
});
