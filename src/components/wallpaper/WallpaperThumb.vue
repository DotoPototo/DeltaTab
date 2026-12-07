<template>
  <span ref="el" class="thumb" :style="{ background: wallpaper.average }">
    <img v-if="url" :src="url" alt="" draggable="false" />
  </span>
</template>

<script setup lang="ts">
import { useTemplateRef } from 'vue';
import { useNearViewport } from '@/composables/useNearViewport';
import { useThumbnail } from '@/composables/useThumbnail';
import type { Wallpaper } from '@/libs/wallpaper/library';

const props = defineProps<{ wallpaper: Wallpaper }>();
const near = useNearViewport(useTemplateRef('el'));
const url = useThumbnail(() => (near.value ? props.wallpaper.id : undefined));
</script>

<style scoped>
.thumb {
  display: block;
  width: 100%;
  height: 100%;
}

img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
