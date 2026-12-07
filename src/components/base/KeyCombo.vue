<template>
  <span class="combo">
    <kbd v-for="key in keys" :key="key">{{ key }}</kbd>
  </span>
</template>

<script setup lang="ts">
defineProps<{ keys: string[] }>();
</script>

<style scoped>
.combo {
  display: inline-flex;
  gap: 0.25rem;
}

kbd {
  min-width: 1.6rem;
  padding: 0.15rem 0.45rem;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border-strong);
  border-bottom-width: 2px;
  background: var(--surface-solid);
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: var(--text);
  text-align: center;
}
</style>
