import { describe, expect, test } from 'bun:test';
import { settingsFrom } from '@/libs/settings';
import { DEFAULT_DASHBOARD_SHORTCUT, formatShortcut, matchesShortcut, sanitiseShortcut, shortcutFromKey, shortcutKeys, type KeyPress } from '@/libs/shortcut';

const press = (code: string, modifiers: Partial<KeyPress> = {}): KeyPress => ({
  code,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  metaKey: false,
  ...modifiers,
});
const shortcut = (code: string, modifiers: Partial<{ ctrl: boolean; alt: boolean; shift: boolean; meta: boolean }> = {}) => ({
  code,
  ctrl: false,
  alt: false,
  shift: false,
  meta: false,
  ...modifiers,
});

describe('matchesShortcut', () => {
  test('matches the exact key and modifiers', () => {
    expect(matchesShortcut(press('Space', { ctrlKey: true }), DEFAULT_DASHBOARD_SHORTCUT)).toBe(true);
  });

  test('an extra or missing modifier is a different shortcut', () => {
    expect(matchesShortcut(press('Space', { ctrlKey: true, shiftKey: true }), DEFAULT_DASHBOARD_SHORTCUT)).toBe(false);
    expect(matchesShortcut(press('Space'), DEFAULT_DASHBOARD_SHORTCUT)).toBe(false);
    expect(matchesShortcut(press('KeyK', { ctrlKey: true }), DEFAULT_DASHBOARD_SHORTCUT)).toBe(false);
  });
});

describe('shortcutFromKey', () => {
  test('takes a key held with Ctrl, Alt or Meta', () => {
    expect(shortcutFromKey(press('KeyK', { altKey: true, shiftKey: true }))).toEqual(shortcut('KeyK', { alt: true, shift: true }));
    expect(shortcutFromKey(press('Period', { metaKey: true }))).toEqual(shortcut('Period', { meta: true }));
  });

  test('ignores a key that would type text', () => {
    expect(shortcutFromKey(press('KeyK'))).toBeUndefined();
    expect(shortcutFromKey(press('KeyK', { shiftKey: true }))).toBeUndefined();
  });

  test('ignores a modifier on its own', () => {
    expect(shortcutFromKey(press('ControlLeft', { ctrlKey: true }))).toBeUndefined();
    expect(shortcutFromKey(press('MetaRight', { metaKey: true }))).toBeUndefined();
  });
});

describe('formatShortcut', () => {
  test('lists modifiers in a fixed order before the key', () => {
    expect(shortcutKeys(shortcut('KeyK', { meta: true, shift: true, ctrl: true, alt: true }), false)).toEqual(['Ctrl', 'Alt', 'Shift', 'Meta', 'K']);
  });

  test('uses Mac names on a Mac', () => {
    expect(formatShortcut(shortcut('Digit1', { alt: true, meta: true }), true)).toBe('Option+Cmd+1');
  });

  test('names keys readably', () => {
    expect(formatShortcut(DEFAULT_DASHBOARD_SHORTCUT, false)).toBe('Ctrl+Space');
    expect(formatShortcut(shortcut('Slash', { ctrl: true }), false)).toBe('Ctrl+/');
    expect(formatShortcut(shortcut('Numpad5', { ctrl: true }), false)).toBe('Ctrl+Num 5');
    expect(formatShortcut(shortcut('F2', { alt: true }), false)).toBe('Alt+F2');
  });
});

describe('sanitiseShortcut', () => {
  test('keeps a valid shortcut, dropping unknown fields', () => {
    expect(sanitiseShortcut({ ...shortcut('KeyJ', { alt: true }), extra: 1 }, DEFAULT_DASHBOARD_SHORTCUT)).toEqual(shortcut('KeyJ', { alt: true }));
  });

  test('falls back for one without Ctrl, Alt or Meta, a bad key, or wrong types', () => {
    for (const value of [
      shortcut('KeyJ', { shift: true }),
      shortcut('ShiftLeft', { ctrl: true }),
      shortcut('<script>', { ctrl: true }),
      { ...shortcut('KeyJ'), ctrl: 'yes' },
      null,
      'Ctrl+J',
    ]) {
      expect(sanitiseShortcut(value, DEFAULT_DASHBOARD_SHORTCUT)).toEqual(DEFAULT_DASHBOARD_SHORTCUT);
    }
  });

  test('settings default to Ctrl+Space and repair a damaged shortcut', () => {
    expect(settingsFrom({}).dashboardShortcut).toEqual(DEFAULT_DASHBOARD_SHORTCUT);
    expect(settingsFrom({ dashboardShortcut: { code: 'KeyD', ctrl: false } }).dashboardShortcut).toEqual(DEFAULT_DASHBOARD_SHORTCUT);
    expect(settingsFrom({ dashboardShortcut: { code: 'KeyD', ctrl: false, alt: true } }).dashboardShortcut).toEqual(shortcut('KeyD', { alt: true }));
  });
});
