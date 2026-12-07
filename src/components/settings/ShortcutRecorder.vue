<template>
  <button
    ref="button"
    type="button"
    class="input recorder"
    :class="{ recording }"
    :aria-label="recording ? undefined : `Change shortcut, now ${formatShortcut(model)}`"
    @click="recording ? stop() : start()"
    @keydown="record"
    @blur="stop"
  >
    <span v-if="recording" class="hint" aria-live="polite">{{ hint }}</span>
    <KeyCombo v-else :keys="shortcutKeys(model)" />
  </button>
  <AppButton v-if="!sameShortcut(model, defaultShortcut)" size="sm" variant="ghost" label="Reset" @click="reset" />
</template>

<script setup lang="ts">
import { ref, useTemplateRef } from 'vue';
import AppButton from '@/components/base/AppButton.vue';
import KeyCombo from '@/components/base/KeyCombo.vue';
import { formatShortcut, isModifier, modifierLabels, sameShortcut, shortcutFromKey, shortcutKeys, type Shortcut } from '@/libs/shortcut';

const props = defineProps<{ defaultShortcut: Readonly<Shortcut> }>();
const model = defineModel<Shortcut>({ required: true });
const button = useTemplateRef('button');

const PROMPT = 'Press the new keys';
const { ctrl, alt, meta } = modifierLabels();

const recording = ref(false);
const hint = ref(PROMPT);

const start = () => {
  hint.value = PROMPT;
  recording.value = true;
  // Firefox on macOS doesn't focus a clicked button, so its keys would go elsewhere.
  button.value?.focus();
};

const stop = () => (recording.value = false);

const record = (event: KeyboardEvent) => {
  // Tab still moves on (and blurring cancels).
  if (!recording.value || (event.key === 'Tab' && !event.ctrlKey && !event.altKey && !event.metaKey)) return;
  // Also keeps Escape from closing the dialog and Space or Enter from clicking the button.
  event.preventDefault();
  if (event.key === 'Escape') return stop();
  if (isModifier(event.code)) return;
  const shortcut = shortcutFromKey(event);
  if (!shortcut) {
    hint.value = `Hold ${ctrl}, ${alt} or ${meta} too`;
    return;
  }
  model.value = shortcut;
  stop();
};

const reset = () => {
  model.value = { ...props.defaultShortcut };
  button.value?.focus();
};
</script>

<style scoped>
.recorder {
  display: inline-flex;
  justify-content: center;
  width: auto;
  min-width: 9rem;
  padding: 0.35rem 0.6rem;
}

.hint {
  font-size: var(--text-xs);
  color: var(--text-muted);
}
</style>
