import { describe, test, expect } from 'bun:test';
import { isoWeek } from '@/widgets/calendar/week';

describe('isoWeek', () => {
  test('handles year boundaries', () => {
    expect(isoWeek(new Date(2026, 9, 29))).toBe(44);
    expect(isoWeek(new Date(2027, 0, 1))).toBe(53); // Friday 1 Jan 2027 belongs to 2026-W53
    expect(isoWeek(new Date(2024, 11, 30))).toBe(1); // Monday 30 Dec 2024 is 2025-W01
  });
});
