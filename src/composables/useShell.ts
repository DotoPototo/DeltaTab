import { ref } from 'vue';

// What's being customised live on the home screen, and the settings section it was opened from.
export type Preview = 'look' | 'home';
const PREVIEW_SECTIONS: Record<Preview, string> = { look: 'background', home: 'start' };

const open = ref(false);
const settingsOpen = ref(false);
const settingsSection = ref<string>();
const previewing = ref<Preview | null>(null);

const openSettings = (section?: string) => {
  settingsSection.value = section;
  settingsOpen.value = true;
};

export const useShell = () => ({
  open,
  settingsOpen,
  settingsSection,
  previewing,
  toggle: () => {
    open.value = !open.value;
  },
  openSettings,
  preview: (kind: Preview) => {
    previewing.value = kind;
    settingsOpen.value = false;
  },
  endPreview: () => {
    const kind = previewing.value;
    previewing.value = null;
    if (kind) openSettings(PREVIEW_SECTIONS[kind]);
  },
});
