<template>
  <span class="monogram" :style="{ width: `${size}px`, height: `${size}px`, fontSize: `${size * 0.55}px`, '--hue': hue }" aria-hidden="true">{{ letter }}</span>
</template>

<script setup lang="ts">
import { computed } from 'vue';

// The first letter of `text`, on a colour that `text` always picks the same way.
const props = withDefaults(defineProps<{ text: string; size?: number }>(), { size: 32 });

const letter = computed(() => props.text.charAt(0).toUpperCase());
const hue = computed(() => [...props.text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7));
</script>

<style scoped>
.monogram {
  flex-shrink: 0;
  display: inline-grid;
  place-items: center;
  border-radius: 22%;
  /* Even lightness across hues, and chroma low enough to stay in sRGB for all of them: white text gets 5.7:1 or better. */
  background: oklch(50% 0.08 var(--hue));
  color: #fff;
  font-weight: 700;
}
</style>
