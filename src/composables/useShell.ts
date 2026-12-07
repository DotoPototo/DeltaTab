import { ref } from 'vue';

// What's being customised live on the home screen.
export type Preview = 'look' | 'home';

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
    if (!previewing.value) return;
    previewing.value = null;
    openSettings('home');
  },
});
