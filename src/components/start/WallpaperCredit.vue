<template>
  <!-- Not an anchor: hovering one shows the browser's URL bubble, right over the credit. -->
  <button v-if="text && link" type="button" role="link" class="credit" @click="open">{{ text }}</button>
  <div v-else-if="text" class="credit">{{ text }}</div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { safeHref } from '@/libs/text';
import type { Wallpaper } from '@/libs/wallpaper/library';
import { useSettingsStore } from '@/stores/settings';

const props = defineProps<{ wallpaper: Wallpaper }>();

const { settings } = storeToRefs(useSettingsStore());
const link = computed(() => safeHref(props.wallpaper.link));
const open = () => window.open(link.value, settings.value.openLinksInNewTab ? '_blank' : '_self', 'noopener');

// Bing's caption already includes the photographer ("… (© Name/Agency)"); others get "title · credit".
const text = computed(() => {
  const { title, credit } = props.wallpaper;
  if (credit?.includes('©')) return credit;
  return [title, credit].filter(Boolean).join(' · ');
});
</script>

<style scoped>
.credit {
  padding: 6px 8px;
  border-radius: var(--radius);
  background: rgb(0 0 0 / 0.33);
  backdrop-filter: blur(8px);
  color: var(--text);
  font-size: 0.72rem;
  text-align: center;
  text-wrap: balance;
  text-shadow: 0 2px 4px rgb(0 0 0 / 0.5);
  opacity: calc(var(--credit-lit) * var(--start-shown, 1));
  transition: --credit-lit 0.4s var(--ease-in-out);
}

.credit:hover,
.credit:focus-visible {
  --credit-lit: 1;
}

/* Not transitioning opacity itself, which would trail the start screen's fade. */
@property --credit-lit {
  syntax: '<number>';
  inherits: false;
  initial-value: 0.5;
}
</style>
