import { describe, test, expect } from 'bun:test';
import { isRecord } from '@/libs/guards';

describe('isRecord', () => {
  test('accepts plain objects only', () => {
    expect(isRecord({})).toBe(true);
    expect(isRecord(JSON.parse('{"a":1}'))).toBe(true);
    for (const value of [null, undefined, [], 'x', 1, new Date(), new Map()]) expect(isRecord(value)).toBe(false);
  });
});
