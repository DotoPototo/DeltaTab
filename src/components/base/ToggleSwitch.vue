<template>
  <label class="toggle">
    <input :checked="model" type="checkbox" role="switch" class="toggle-input" v-bind="labelled" @change="onChange" />
    <span class="toggle-track" aria-hidden="true"><span class="toggle-thumb" /></span>
  </label>
</template>

<script setup lang="ts">
import { nextTick } from 'vue';
import { useRowLabel } from '@/composables/useSettingsRow';

const props = defineProps<{ label?: string }>();
const model = defineModel<boolean>({ required: true });
const labelled = useRowLabel(() => props.label);

// The parent may decline the change, which leaves the prop as it was and so never re-renders the box.
const onChange = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  model.value = input.checked;
  await nextTick();
  input.checked = model.value;
};
</script>

<style scoped>
.toggle {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.toggle-input {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}

.toggle-track {
  position: relative;
  flex-shrink: 0;
  width: 2.3rem;
  height: 1.3rem;
  border-radius: 999px;
  background: var(--surface-hover);
  border: 1px solid var(--border-strong);
  transition: background var(--duration-fast);
}

.toggle-thumb {
  position: absolute;
  top: 2px;
  left: 2px;
  width: calc(1.3rem - 6px);
  height: calc(1.3rem - 6px);
  border-radius: 50%;
  background: var(--text-muted);
  transition:
    transform var(--duration) var(--ease-out),
    background var(--duration-fast);
}

.toggle-input:checked + .toggle-track {
  background: var(--accent);
  border-color: transparent;
}

.toggle-input:checked + .toggle-track .toggle-thumb {
  transform: translateX(1rem);
  background: var(--accent-text);
}

@media (forced-colors: active) {
  .toggle-thumb {
    forced-color-adjust: none;
    background: CanvasText;
  }

  .toggle-input:checked + .toggle-track {
    background: Highlight;
  }

  .toggle-input:checked + .toggle-track .toggle-thumb {
    background: HighlightText;
  }
}

.toggle-input:focus-visible + .toggle-track {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
</style>
