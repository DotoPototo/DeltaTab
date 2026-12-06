import { beforeEach, describe, expect, test } from 'bun:test';
import { applyBoot, readBoot } from '@/libs/boot';

const style = () => document.documentElement.style;

beforeEach(() => {
  localStorage.clear();
  style().removeProperty('--accent');
});

describe('applyBoot', () => {
  test('applies a valid accent', () => {
    localStorage.setItem('deltatab:boot', '{"accent":"#4cd310"}');
    applyBoot();
    expect(style().getPropertyValue('--accent')).toBe('#4cd310');
  });

  test.each(['{"accent":123}', '{"accent":"#4cd3100"}'])('ignores a corrupt accent: %s', (json) => {
    localStorage.setItem('deltatab:boot', json);
    expect(() => applyBoot()).not.toThrow();
    expect(style().getPropertyValue('--accent')).toBe('');
    expect(readBoot().accent).toBeUndefined();
  });
});
