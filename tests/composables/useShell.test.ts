import { describe, test, expect } from 'bun:test';
import { useShell } from '@/composables/useShell';

describe('customising live', () => {
  test('closes settings, then reopens the section it came from', () => {
    const shell = useShell();
    for (const [kind, section] of [
      ['look', 'background'],
      ['home', 'start'],
    ] as const) {
      shell.openSettings(section);
      shell.preview(kind);
      expect(shell.settingsOpen.value).toBe(false);
      expect(shell.previewing.value).toBe(kind);
      shell.endPreview();
      expect(shell.previewing.value).toBeNull();
      expect(shell.settingsOpen.value).toBe(true);
      expect(shell.settingsSection.value).toBe(section);
    }
    shell.settingsOpen.value = false;
  });
});
