import { afterEach, describe, expect, jest, test } from 'bun:test';
import { effectScope, nextTick, ref } from 'vue';
import { useNow } from '@/composables/useNow';

describe('useNow', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test('ticks at the granularity it is given, following a change', async () => {
    jest.useFakeTimers({ now: new Date('2026-01-01T12:00:00.500Z') });
    const unit = ref<'second' | 'minute'>('minute');
    const scope = effectScope();
    const now = scope.run(() => useNow(unit))!;
    const start = now.value;

    jest.advanceTimersByTime(1000);
    expect(now.value).toBe(start);

    unit.value = 'second';
    await nextTick();
    jest.advanceTimersByTime(1000);
    expect(now.value).toBeGreaterThan(start);

    scope.stop();
    const stopped = now.value;
    jest.advanceTimersByTime(60_000);
    expect(now.value).toBe(stopped);
  });
});
