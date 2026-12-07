import { afterAll, describe, expect, test } from 'bun:test';
import { effectScope, nextTick, ref } from 'vue';
import { useNearViewport } from '@/composables/useNearViewport';

class FakeObserver {
  static all: FakeObserver[] = [];
  observed = new Set<Element>();
  callback: (entries: Partial<IntersectionObserverEntry>[]) => void;
  options: IntersectionObserverInit;
  constructor(callback: FakeObserver['callback'], options: IntersectionObserverInit) {
    this.callback = callback;
    this.options = options;
    FakeObserver.all.push(this);
  }
  observe(element: Element) {
    this.observed.add(element);
  }
  unobserve(element: Element) {
    this.observed.delete(element);
  }
  enter(target: Element) {
    this.callback([{ target, isIntersecting: true }]);
  }
}

const saved = { IntersectionObserver: globalThis.IntersectionObserver, getComputedStyle: globalThis.getComputedStyle };
Object.assign(globalThis, {
  IntersectionObserver: FakeObserver,
  getComputedStyle: (element: HTMLElement) => ({ overflowX: element.style.overflowX || 'visible', overflowY: element.style.overflowY || 'visible' }),
});
afterAll(() => Object.assign(globalThis, saved));

const nested = (scrolls: boolean) => {
  const outer = document.createElement('div');
  if (scrolls) outer.style.overflowY = 'auto';
  const item = document.createElement('div');
  item.style.overflowX = 'hidden';
  const thumbs = [document.createElement('span'), document.createElement('span')];
  item.append(...thumbs);
  outer.append(item);
  return { outer, thumbs };
};

const watch = async (element: Element) => {
  const near = effectScope().run(() => useNearViewport(ref(element)))!;
  await nextTick();
  return near;
};

describe('useNearViewport', () => {
  test('watches against the scroll container, so the margin reaches past what it clips', async () => {
    const { outer, thumbs } = nested(true);
    const [first, second] = await Promise.all(thumbs.map(watch));
    const observer = FakeObserver.all.at(-1)!;
    expect(observer.options.root).toBe(outer);
    expect(observer.options.rootMargin).toBe('400px');
    expect([...observer.observed]).toEqual(thumbs);

    observer.enter(thumbs[0]!);
    expect(first!.value).toBe(true);
    expect(second!.value).toBe(false);
    expect([...observer.observed]).toEqual([thumbs[1]!]);
  });

  test('falls back to the viewport outside any scroll container', async () => {
    const { thumbs } = nested(false);
    await watch(thumbs[0]!);
    expect(FakeObserver.all.at(-1)!.options.root).toBeNull();
  });
});
