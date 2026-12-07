import { computed, ref } from 'vue';
import { defineStore, storeToRefs } from 'pinia';
import { persistent } from '@/libs/persist';

export interface Pad {
  id: string;
  content: string;
  updatedAt: number;
}

export interface ScratchpadState {
  pads: Pad[];
  active: string;
}

export const WELCOME = `# Scratchpad
- [ ] Click a checkbox to tick it off
- [ ] Click any text to edit. Markdown works: **bold**, \`code\`, [links](https://example.com)
- Lists continue when you press Enter`;

export const createPad = (content = ''): Pad => ({ id: crypto.randomUUID(), content, updatedAt: Date.now() });

// Copied into each default (keeping its id): the state edits whatever object it's given.
const welcome = createPad(WELCOME);

const isPad = (value: unknown): value is Pad =>
  typeof value === 'object' && value !== null && 'id' in value && typeof value.id === 'string' && 'content' in value && typeof value.content === 'string';

const sanitiseScratchpad = (state: ScratchpadState): ScratchpadState => {
  const pads = state.pads.filter(isPad);
  return { pads: pads.length ? pads : [createPad()], active: state.active };
};

// A store, not module state, so the notes are only read once a scratchpad is shown.
export const usePadsStore = defineStore('scratchpad', () => {
  // A pad edited in two tabs at once keeps both texts: the one saved second becomes a copy.
  const { state, ready, status } = persistent<ScratchpadState>('local:scratchpad', () => ({ pads: [{ ...welcome }], active: welcome.id }), {
    debounce: 400,
    sanitise: sanitiseScratchpad,
    merge: { entityConflict: (merged, local, remote) => (local.content === remote.content ? [merged] : [merged, { ...remote, id: crypto.randomUUID() }]) },
  });
  return { state, ready, status };
});

export const usePads = () => {
  const store = usePadsStore();
  const { state, status } = storeToRefs(store);
  const { ready } = store;
  // Local to this widget: selecting a pad here must never switch the pad being edited elsewhere.
  const selected = ref(state.value.active);
  const active = computed(() => {
    const { pads } = state.value;
    return pads.find((p) => p.id === selected.value) ?? pads.find((p) => p.id === state.value.active) ?? pads[0];
  });

  const select = (id: string) => {
    selected.value = id;
    state.value.active = id;
  };

  const add = () => {
    const pad = createPad();
    state.value.pads.push(pad);
    select(pad.id);
    return pad;
  };

  // Removing the last pad leaves a fresh empty one in its place, until Undo if it's still empty.
  const remove = (id: string) => {
    const index = state.value.pads.findIndex((p) => p.id === id);
    const removed = state.value.pads[index];
    if (!removed) return undefined;
    state.value.pads.splice(index, 1);
    const placeholder = state.value.pads.length ? undefined : createPad();
    if (placeholder) state.value.pads.push(placeholder);
    if (selected.value === id) select(state.value.pads[Math.max(0, index - 1)]!.id);
    return () => {
      const { pads } = state.value;
      const empty = pads.findIndex((p) => p.id === placeholder?.id && !p.content);
      if (empty >= 0) pads.splice(empty, 1);
      pads.splice(index, 0, removed);
      select(removed.id);
    };
  };

  const update = (id: string, content: string) => {
    const pad = state.value.pads.find((p) => p.id === id);
    if (!pad || pad.content === content) return;
    pad.content = content;
    pad.updatedAt = Date.now();
  };

  return { state, ready, status, active, select, add, remove, update };
};
