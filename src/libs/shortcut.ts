// Matched by physical key (`code`), so a shortcut stays on the same keys whatever the keyboard layout.
export interface Shortcut {
  code: string;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
}

export type KeyPress = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>;

export const DEFAULT_DASHBOARD_SHORTCUT: Readonly<Shortcut> = { code: 'Space', ctrl: true, alt: false, shift: false, meta: false };

const MODIFIER_CODE = /^(?:(?:Control|Alt|Shift|Meta|OS)(?:Left|Right)|CapsLock|Fn|FnLock)$/;

export const isModifier = (code: string) => MODIFIER_CODE.test(code);

export const isShortcut = (value: unknown): value is Shortcut => {
  if (typeof value !== 'object' || value === null) return false;
  const { code, ctrl, alt, shift, meta } = value as Record<string, unknown>;
  if (typeof code !== 'string' || !/^[A-Za-z][A-Za-z0-9]*$/.test(code) || isModifier(code)) return false;
  if (![ctrl, alt, shift, meta].every((flag) => typeof flag === 'boolean')) return false;
  return !!(ctrl || alt || meta);
};

export const sanitiseShortcut = (value: unknown, fallback: Readonly<Shortcut>): Shortcut => {
  const { code, ctrl, alt, shift, meta } = isShortcut(value) ? value : fallback;
  return { code, ctrl, alt, shift, meta };
};

const pressed = ({ code, ctrlKey, altKey, shiftKey, metaKey }: KeyPress): Shortcut => ({ code, ctrl: ctrlKey, alt: altKey, shift: shiftKey, meta: metaKey });

// Undefined for a lone modifier, or a key that would type text.
export const shortcutFromKey = (key: KeyPress): Shortcut | undefined => {
  const shortcut = pressed(key);
  return isShortcut(shortcut) ? shortcut : undefined;
};

export const sameShortcut = (a: Shortcut, b: Shortcut) => (['code', 'ctrl', 'alt', 'shift', 'meta'] as const).every((part) => a[part] === b[part]);

export const matchesShortcut = (key: KeyPress, shortcut: Shortcut) => sameShortcut(pressed(key), shortcut);

const isMac = () => /mac|iphone|ipad/i.test(navigator.platform);

export const modifierLabels = (mac = isMac()) => ({ ctrl: 'Ctrl', alt: mac ? 'Option' : 'Alt', shift: 'Shift', meta: mac ? 'Cmd' : 'Meta' });

const KEY_LABELS: Record<string, string> = {
  Escape: 'Esc',
  Backquote: '`',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
};

const keyLabel = (code: string) => KEY_LABELS[code] ?? code.replace(/^(?:Key|Digit)(?=.)/, '').replace(/^Numpad(?=.)/, 'Num ');

export const shortcutKeys = (shortcut: Shortcut, mac = isMac()): string[] => {
  const labels = modifierLabels(mac);
  const modifiers = (['ctrl', 'alt', 'shift', 'meta'] as const).filter((modifier) => shortcut[modifier]).map((modifier) => labels[modifier]);
  return [...modifiers, keyLabel(shortcut.code)];
};

export const formatShortcut = (shortcut: Shortcut, mac = isMac()) => shortcutKeys(shortcut, mac).join('+');
