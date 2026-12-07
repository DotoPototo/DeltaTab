import { describe, expect, mock, test } from 'bun:test';
import { effectScope, nextTick, ref } from 'vue';
import { tick } from '../helpers';

const pending = new Map<string, (blob: Blob) => void>();
mock.module('@/libs/wallpaper/idb', () => ({
  idbGet: (_store: string, key: string) => new Promise<Blob>((resolve) => pending.set(key, resolve)),
  idbKeys: async () => [],
  idbPut: async () => undefined,
  idbDelete: async () => undefined,
}));
const { useThumbnail } = await import('@/composables/useThumbnail');

describe('useThumbnail', () => {
  test('a slow earlier thumbnail never replaces the one asked for since', async () => {
    const id = ref('slow');
    const url = effectScope().run(() => useThumbnail(() => id.value))!;
    await nextTick();
    id.value = 'fast';
    await nextTick();

    pending.get('fast')!(new Blob(['fast']));
    await tick();
    const fast = url.value;
    expect(fast).toBeDefined();

    pending.get('slow')!(new Blob(['slow']));
    await tick();
    expect(url.value).toBe(fast);
  });
});
