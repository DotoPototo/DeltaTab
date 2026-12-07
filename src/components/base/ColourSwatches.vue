<template>
  <div class="swatches" role="radiogroup" v-bind="labelled" @keydown="onRadioKeydown">
    <button
      v-for="colour in colours"
      :key="colour"
      type="button"
      role="radio"
      class="swatch"
      :style="{ background: colour }"
      :aria-label="describeColour(colour)"
      :aria-checked="colour === model"
      :tabindex="colour === stop ? 0 : -1"
      @click="model = colour"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRowLabel } from '@/composables/useSettingsRow';
import { describeColour } from '@/libs/accent';
import { onRadioKeydown, tabStop } from '@/libs/radioGroup';

const props = defineProps<{ colours: string[]; label?: string }>();
const model = defineModel<string>({ required: true });
const labelled = useRowLabel(() => props.label);
const stop = computed(() => tabStop(model.value, props.colours));
</script>

<style scoped>
.swatches {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
}

.swatch {
  width: 1.75rem;
  height: 1.75rem;
  border-radius: 50%;
  border: 1px solid rgb(255 255 255 / 0.25);
  transition: transform var(--duration-fast) var(--ease-out);
}

.swatch:hover {
  transform: scale(1.1);
}

.swatch[aria-checked='true'] {
  box-shadow:
    0 0 0 2px var(--surface-solid),
    0 0 0 4px var(--text);
}

/* The colour is the content, so forced colours mustn't blank it; the chosen ring becomes an outline. */
@media (forced-colors: active) {
  .swatch {
    forced-color-adjust: none;
  }

  .swatch[aria-checked='true'] {
    outline: 2px solid Highlight;
    outline-offset: 3px;
  }
}

/* Not the accent: it would vanish around a swatch of the same colour. */
.swatch:focus-visible {
  outline: 2px solid var(--text);
  outline-offset: 3px;
}
</style>
