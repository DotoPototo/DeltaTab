import { ref, watchEffect, type Ref } from 'vue';

const MARGIN = '400px';

interface Watcher {
  observer: IntersectionObserver;
  callbacks: Map<Element, () => void>;
}

// One observer per scroll container: thumbnails in the same grid share it.
const watchers = new WeakMap<Element | Document, Watcher>();

// The margin only reaches past the root's edges, so the root must be the box that clips the element.
const scrollContainer = (element: Element) => {
  for (let node = element.parentElement; node; node = node.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(node);
    if (/auto|scroll/.test(overflowX + overflowY)) return node;
  }
  return null;
};

const observe = (element: Element, onNear: () => void) => {
  const root = scrollContainer(element);
  const key = root ?? document;
  let watcher = watchers.get(key);
  if (!watcher) {
    const callbacks = new Map<Element, () => void>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          callbacks.get(entry.target)?.();
          callbacks.delete(entry.target);
          observer.unobserve(entry.target);
        }
      },
      { root, rootMargin: MARGIN }
    );
    watcher = { observer, callbacks };
    watchers.set(key, watcher);
  }
  const { observer, callbacks } = watcher;
  callbacks.set(element, onNear);
  observer.observe(element);
  return () => {
    callbacks.delete(element);
    observer.unobserve(element);
  };
};

// Turns true once the element is close to being scrolled into view, and stays true.
export const useNearViewport = (target: Readonly<Ref<Element | null>>) => {
  const near = ref(false);
  watchEffect(
    (onCleanup) => {
      const element = target.value;
      if (element && !near.value) onCleanup(observe(element, () => (near.value = true)));
    },
    { flush: 'post' }
  );
  return near;
};
