<template>
  <article class="customise-card" :aria-labelledby="titleId">
    <header class="card-head">
      <div>
        <h4 :id="titleId" class="card-title">{{ title }}</h4>
        <p :id="descriptionId" class="card-description">{{ description }}</p>
      </div>
      <AppButton size="sm" icon="material-symbols:tune-rounded" :label="action" :aria-describedby="`${titleId} ${descriptionId}`" @click="emit('open')" />
    </header>
    <ul class="card-values" :aria-label="`Current ${title.toLowerCase()}`">
      <li v-for="value in values" :key="value.name" :class="{ off: !value.on }">
        {{ value.name }} <strong>{{ value.text }}</strong>
      </li>
    </ul>
  </article>
</template>

<script setup lang="ts">
import { useId } from 'vue';
import AppButton from '@/components/base/AppButton.vue';

export interface CurrentValue {
  name: string;
  text: string;
  on: boolean;
}

defineProps<{ title: string; description: string; action: string; values: CurrentValue[] }>();
const emit = defineEmits<{ open: [] }>();
const titleId = useId();
const descriptionId = useId();
</script>

<style scoped>
.customise-card {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  padding: 1rem 1.1rem 1.1rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface-raised);
}

.card-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.card-title {
  font-size: var(--text-sm);
  font-weight: 600;
  color: var(--text);
}

.card-description {
  margin-top: 0.2rem;
  font-size: var(--text-xs);
  color: var(--text-muted);
  line-height: 1.45;
}

.card-values {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  list-style: none;
}

.card-values li {
  padding: 0.2rem 0.6rem;
  border-radius: var(--radius-pill);
  background: color-mix(in oklab, var(--text) 7%, transparent);
  color: var(--text-muted);
  font-size: var(--text-xs);
}

.card-values strong {
  margin-left: 0.15rem;
  color: var(--text);
  font-weight: 600;
}

.card-values .off strong {
  color: var(--text-muted);
  font-weight: 400;
}

@media (forced-colors: active) {
  .card-values li {
    border: 1px solid CanvasText;
  }
}
</style>
