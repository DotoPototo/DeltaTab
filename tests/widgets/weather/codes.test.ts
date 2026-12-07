import { describe, test, expect } from 'bun:test';
import { isPrecipitating } from '@/widgets/weather/codes';

describe('isPrecipitating', () => {
  test('only falling rain, snow or thunder counts, never a clear sky or fog', () => {
    for (const code of [51, 61, 65, 71, 80, 82, 85, 95, 99]) expect(isPrecipitating(code)).toBe(true);
    for (const code of [0, 1, 2, 3, 45, 48]) expect(isPrecipitating(code)).toBe(false);
  });
});
