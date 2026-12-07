<template>
  <component :is="definition.glance" v-if="definition?.glance && !failed" />
</template>

<script setup lang="ts">
import { computed, onErrorCaptured, ref } from 'vue';
import { widgetDefinition } from '@/widgets';
import { provideWidget } from '@/widgets/context';
import type { WidgetInstance } from '@/widgets/types';
import { useShell } from '@/composables/useShell';

const props = defineProps<{ instance: WidgetInstance }>();
const definition = computed(() => widgetDefinition(props.instance.type));
const { open } = useShell();

provideWidget(
  () => props.instance,
  () => definition.value!,
  () => (open.value = true)
);

const failed = ref(false);
onErrorCaptured((error) => {
  console.error(`[glance:${props.instance.type}]`, error);
  failed.value = true;
  return false;
});
</script>
