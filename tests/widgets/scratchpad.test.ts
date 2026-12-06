import { describe, test, expect } from 'bun:test';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { flushAll } from '@/libs/persist';
import { WELCOME, usePads } from '@/widgets/scratchpad/pads';

describe('usePads', () => {
  test('each widget keeps its own selection; the shared one only seeds new widgets', async () => {
    const here = usePads();
    const elsewhere = usePads();
    await here.ready;
    const before = elsewhere.active.value!.id;
    const pad = here.add();
    expect(here.active.value!.id).toBe(pad.id);
    expect(elsewhere.active.value!.id).toBe(before);
    expect(usePads().active.value!.id).toBe(pad.id);
  });

  test('editing the welcome pad leaves the defaults untouched', async () => {
    const { state, ready, update } = usePads();
    await ready;
    update(state.value.pads.find((p) => p.content === WELCOME)!.id, 'my notes');
    await flushAll();
    await fakeBrowser.storage.local.remove('scratchpad');
    await new Promise((r) => setTimeout(r, 0));
    expect(state.value.pads.map((p) => p.content)).toEqual([WELCOME]);
  });
});
