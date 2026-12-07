<template>
  <article class="card">
    <header class="card-header">
      <Icon :icon="widget.definition.icon" class="card-icon" />
      <h2 class="card-title" :title="cardTitle">{{ cardTitle }}</h2>
      <div class="card-actions">
        <slot name="actions" />
        <IconButton
          v-if="resource"
          class="card-refresh"
          :class="{ refreshing: resource.loading }"
          size="sm"
          icon="material-symbols:refresh-rounded"
          :label="refreshLabel"
          :spinning="resource.loading"
          @click="resource.refresh()"
        />
        <IconButton
          v-if="widget.definition.settings"
          class="card-settings"
          size="sm"
          icon="material-symbols:tune-rounded"
          :label="`${cardTitle} settings`"
          @pointerenter="widget.definition.settings.prefetch()"
          @focus="widget.definition.settings.prefetch()"
          @click="widget.openSettings()"
        />
      </div>
    </header>
    <div class="card-body" :aria-busy="loading">
      <div v-if="loading" class="skeleton" role="status" aria-label="Loading">
        <div v-for="n in 5" :key="n" class="skeleton-row">
          <span class="skeleton-line" :style="{ width: `${88 - ((n * 23) % 36)}%` }" />
          <span class="skeleton-line skeleton-meta" :style="{ width: `${30 + ((n * 11) % 18)}%` }" />
        </div>
      </div>
      <EmptyState v-else-if="neverLoaded" compact icon="material-symbols:cloud-off-outline-rounded" title="Couldn’t load" :text="resource!.error">
        <AppButton size="sm" label="Try again" :loading="resource!.loading" @click="resource!.refresh()" />
      </EmptyState>
      <slot v-else />
    </div>
    <footer v-if="resource?.error && !neverLoaded" class="card-error" role="status">
      <Icon icon="material-symbols:warning-outline-rounded" />
      <span>{{ resource.error }}{{ resource.updatedAt ? ` · showing data from ${formatRelative(resource.updatedAt, now)}` : '' }}</span>
    </footer>
  </article>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppButton from '@/components/base/AppButton.vue';
import Icon from '@/components/base/AppIcon.vue';
import EmptyState from '@/components/base/EmptyState.vue';
import IconButton from '@/components/base/IconButton.vue';
import { useNow } from '@/composables/useNow';
import { formatRelative } from '@/libs/time';
import { useWidget } from '@/widgets/context';

interface CardResource {
  loading: boolean;
  pending?: boolean;
  error?: string;
  updatedAt?: number;
  refresh: () => unknown;
}

const props = defineProps<{
  title?: string;
  resource?: CardResource;
  /** For a widget whose content isn't a resource but still arrives a moment later. */
  pending?: boolean;
}>();

// Read through the context each time: a remote update replaces the instance object.
const widget = useWidget();
const now = useNow();

const cardTitle = computed(() => widget.instance.title?.trim() || props.title || widget.definition.name);
const loading = computed(() => !!(props.pending || props.resource?.pending));
const neverLoaded = computed(() => !!props.resource?.error && !props.resource.updatedAt);
const refreshLabel = computed(() => {
  const label = `Refresh ${cardTitle.value}`;
  return props.resource?.updatedAt ? `${label} · updated ${formatRelative(props.resource.updatedAt, now.value)}` : label;
});
</script>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  padding: 1rem;
  background: var(--surface);
  border-radius: var(--radius);
  overflow: hidden;
}

.card-header {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
  min-height: 2rem;
  margin-bottom: 0.75rem;
  padding-bottom: 0.5rem;
  border-bottom: 1px solid var(--border);
}

.card-icon {
  flex-shrink: 0;
  color: var(--accent);
  font-size: 1.05rem;
}

.card-title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--text-lg);
  font-weight: 600;
  color: var(--text-muted);
}

.card-actions {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  min-width: 0;
  margin-left: auto;
}

.card-refresh,
.card-settings {
  opacity: 0;
  transition: opacity var(--duration-fast);
}

.card:hover :is(.card-refresh, .card-settings),
.card:focus-within :is(.card-refresh, .card-settings),
.card-refresh.refreshing {
  opacity: 1;
}

@media (hover: none) {
  .card-refresh,
  .card-settings {
    opacity: 1;
  }
}

.card-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  /* The scrollbar sits in the card's padding, so content keeps its full width without one. */
  margin-right: -0.5rem;
  padding-right: 0.5rem;
}

/* Content fades out at an edge it continues past, rather than being cut off flat. Without scroll timelines the fades
   would sit fixed, so those browsers keep the flat edge. */
@supports (animation-timeline: scroll()) {
  .card-body {
    --fade-size: 1.5rem;
    mask:
      linear-gradient(black, black) no-clip subtract,
      linear-gradient(to bottom, black, transparent) 0 0 / 100% var(--fade-start) no-repeat no-clip,
      linear-gradient(to bottom, transparent, black) 0 100% / 100% var(--fade-end) no-repeat no-clip;
    /* Longhands: the build expands the shorthand with a 0s duration, which makes a scroll-driven fade jump. */
    animation-name: reveal-fade-start, hide-fade-end;
    animation-duration: auto;
    animation-timing-function: linear;
    animation-fill-mode: both;
    animation-timeline: scroll(self block);
    animation-range:
      0 var(--fade-size),
      calc(100% - var(--fade-size)) 100%;
  }
}

@property --fade-start {
  syntax: '<length>';
  inherits: false;
  initial-value: 0px;
}

@property --fade-end {
  syntax: '<length>';
  inherits: false;
  initial-value: 0px;
}

@keyframes reveal-fade-start {
  to {
    --fade-start: var(--fade-size);
  }
}

@keyframes hide-fade-end {
  from {
    --fade-end: var(--fade-size);
  }
}

/* Whatever replaces the skeleton (or a state change after it) fades in rather than cutting. */
.card-body > :not(.skeleton) {
  animation: fade-in var(--duration) var(--ease-out);
}

.skeleton {
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  max-height: 100%;
  padding: 0.25rem 0;
  overflow: hidden;
}

.skeleton-row {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.skeleton-meta {
  height: 0.55rem;
}

.card-error {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-top: 0.5rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border);
  color: var(--warning);
  font-size: var(--text-xs);
}
</style>
