<template>
  <div v-if="glances.length" class="glances">
    <WidgetGlance v-for="instance in glances" :key="instance.id" :instance="instance" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import WidgetGlance from '@/components/start/WidgetGlance.vue';
import { useDashboardStore } from '@/stores/dashboard';
import { widgetDefinition } from '@/widgets';

const { placed } = storeToRefs(useDashboardStore());
const glances = computed(() => placed.value.filter((w) => w.glance && widgetDefinition(w.type)?.glance));
</script>

<style scoped>
.glances {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
  max-width: min(90vw, 1000px);
}
</style>
