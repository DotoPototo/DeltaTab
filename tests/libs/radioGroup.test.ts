import { describe, expect, test } from 'bun:test';
import { tabStop } from '@/libs/radioGroup';

describe('tabStop', () => {
  test('is the checked value', () => {
    expect(tabStop('b', ['a', 'b', 'c'])).toBe('b');
  });

  test('falls back to the first when nothing offered is checked', () => {
    expect(tabStop('gone', ['a', 'b', 'c'])).toBe('a');
  });
});
