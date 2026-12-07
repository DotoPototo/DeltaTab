import { describe, test, expect } from 'bun:test';
import { uniqueBy } from '@/libs/list';

describe('uniqueBy', () => {
  test('keeps the first of each key', () => {
    expect(uniqueBy(['a', 'b', 'a'])).toEqual(['a', 'b']);
    expect(
      uniqueBy(
        [
          { id: 1, n: 'x' },
          { id: 1, n: 'y' },
        ],
        (i) => i.id
      )
    ).toEqual([{ id: 1, n: 'x' }]);
  });
});
