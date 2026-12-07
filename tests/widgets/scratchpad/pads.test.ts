import { describe, test, expect } from 'bun:test';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { flushAll } from '@/libs/persist';
import { WELCOME, usePads } from '@/widgets/scratchpad/pads';
import { tick } from '../../helpers';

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

  test('stored pads lose malformed entries and repeated ids', async () => {
    const pad = { id: 'a', content: 'first', updatedAt: 1 };
    await fakeBrowser.storage.local.set({ scratchpad: { pads: [pad, null, { id: 'b' }, { ...pad, content: 'second' }], active: 'a' } });
    const { state, ready } = usePads();
    await ready;
    expect(state.value.pads).toEqual([pad]);
  });

  test('editing the welcome pad leaves the defaults untouched', async () => {
    const { state, ready, update } = usePads();
    await ready;
    update(state.value.pads.find((p) => p.content === WELCOME)!.id, 'my notes');
    await flushAll();
    await fakeBrowser.storage.local.remove('scratchpad');
    await tick();
    expect(state.value.pads.map((p) => p.content)).toEqual([WELCOME]);
  });

  test("undoing the last pad's removal drops the empty placeholder, but not once it has text", async () => {
    const { state, ready, remove, update } = usePads();
    await ready;
    for (const pad of state.value.pads.slice(1)) remove(pad.id);
    const last = state.value.pads[0]!.id;

    remove(last)!();
    expect(state.value.pads.map((p) => p.id)).toEqual([last]);

    const undo = remove(last)!;
    const placeholder = state.value.pads[0]!.id;
    update(placeholder, 'typed');
    undo();
    expect(state.value.pads.map((p) => p.id)).toEqual([last, placeholder]);
  });
});
