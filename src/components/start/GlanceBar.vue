<template>
  <div v-if="glances.length" class="glances" :class="`align-${align}`">
    <WidgetGlance v-for="instance in glances" :key="instance.id" :instance="instance" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import WidgetGlance from '@/components/start/WidgetGlance.vue';
import { useDashboardStore } from '@/stores/dashboard';
import { widgetDefinition } from '@/widgets';

// Off centre, glances stack down the side, wrapping into columns once they fill its height.
withDefaults(defineProps<{ align?: 'center' | 'start' | 'end' }>(), { align: 'center' });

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

.align-start,
.align-end {
  flex-direction: column;
  justify-content: start;
}

.align-start {
  align-items: start;
}

/* Further columns grow inwards, away from the screen edge. */
.align-end {
  flex-wrap: wrap-reverse;
  align-items: end;
}
</style>
