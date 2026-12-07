<template>
  <a v-if="link" :href="link" :target="settings.openLinksInNewTab ? '_blank' : undefined" rel="noopener noreferrer"><slot /></a>
  <span v-else><slot /></span>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { safeHref } from '@/libs/text';
import { useSettingsStore } from '@/stores/settings';

const props = defineProps<{ href?: string }>();
const { settings } = storeToRefs(useSettingsStore());
const link = computed(() => safeHref(props.href));
</script>
