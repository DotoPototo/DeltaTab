import { describe, test, expect } from 'bun:test';
import { useShell } from '@/composables/useShell';

describe('customising live', () => {
  test('closes settings, then reopens the Home Screen section', () => {
    const shell = useShell();
    for (const kind of ['look', 'home'] as const) {
      shell.openSettings('home');
      shell.preview(kind);
      expect(shell.settingsOpen.value).toBe(false);
      expect(shell.previewing.value).toBe(kind);
      shell.endPreview();
      expect(shell.previewing.value).toBeNull();
      expect(shell.settingsOpen.value).toBe(true);
      expect(shell.settingsSection.value).toBe('home');
    }
    shell.settingsOpen.value = false;
  });
});
