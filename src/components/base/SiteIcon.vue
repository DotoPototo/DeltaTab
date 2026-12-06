<template>
  <img v-if="src && !failed" :src="src" :width="size" :height="size" alt="" class="site-icon" loading="lazy" @error="failed = true" />
  <MonogramIcon v-else :text="hostname(url) || url" :size="size" />
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import MonogramIcon from '@/components/base/MonogramIcon.vue';
import { hostname } from '@/libs/text';
import { browser } from 'wxt/browser';

// Chrome's _favicon API reads the browser's cache, so no request is made; Firefox gets a monogram.
const props = withDefaults(defineProps<{ url: string; size?: number }>(), { size: 32 });
const failed = ref(false);
// A recycled component showing another site gets another try.
watch(
  () => props.url,
  () => (failed.value = false)
);

const src = computed(() => {
  if (import.meta.env.FIREFOX) return undefined;
  // `_favicon` is a virtual path, so it isn't in WXT's typed public-path list.
  const icon = new URL(`chrome-extension://${browser.runtime.id}/_favicon/`);
  icon.searchParams.set('pageUrl', props.url);
  icon.searchParams.set('size', String(props.size * 2));
  return icon.toString();
});
</script>

<style scoped>
.site-icon {
  flex-shrink: 0;
  border-radius: 22%;
}
</style>
