import { lazy } from '@/libs/lazy';
import { defineWidget } from '@/widgets/types';

export default defineWidget<Record<string, never>>({
  type: 'scratchpad',
  name: 'Scratchpad',
  description: 'Quick notes and checklists in Markdown. Click to edit, tick boxes in place, keep several pads.',
  icon: 'material-symbols:sticky-note-2-outline-rounded',
  defaults: () => ({}),
  // Waits for the notes too, so the welcome pad never shows in their place.
  view: lazy(async () => {
    const [view, { usePadsStore }] = await Promise.all([import('./ScratchpadWidget.vue'), import('./pads')]);
    await usePadsStore().ready;
    return view;
  }),
});
