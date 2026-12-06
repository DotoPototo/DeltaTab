import { computed, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue';
import { MINUTE, SECOND } from '@/libs/time';

type Granularity = 'second' | 'minute';

const PERIOD: Record<Granularity, number> = { second: SECOND, minute: MINUTE };

interface Ticker {
  now: Ref<number>;
  subscribers: number;
  timer?: ReturnType<typeof setTimeout>;
}

const tickers: Record<Granularity, Ticker> = {
  second: { now: ref(Date.now()), subscribers: 0 },
  minute: { now: ref(Date.now()), subscribers: 0 },
};

// Ticks just after the wall-clock boundary so minute displays flip exactly on :00.
const schedule = (unit: Granularity) => {
  const ticker = tickers[unit];
  clearTimeout(ticker.timer);
  ticker.now.value = Date.now();
  if (document.hidden) return;
  const period = PERIOD[unit];
  ticker.timer = setTimeout(() => schedule(unit), period - (Date.now() % period) + 5);
};

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    for (const unit of Object.keys(tickers) as Granularity[]) {
      if (tickers[unit].subscribers > 0) schedule(unit);
    }
  });
}

const subscribe = (unit: Granularity) => {
  const ticker = tickers[unit];
  if (ticker.subscribers++ === 0) schedule(unit);
  return () => {
    if (--ticker.subscribers === 0) clearTimeout(ticker.timer);
  };
};

export const useNow = (unit: MaybeRefOrGetter<Granularity> = 'minute'): Readonly<Ref<number>> => {
  const granularity = computed(() => toValue(unit));
  watch(granularity, (value, _, onCleanup) => onCleanup(subscribe(value)), { immediate: true });
  return computed(() => tickers[granularity.value].now.value);
};
