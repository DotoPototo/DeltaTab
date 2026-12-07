<template>
  <section ref="panel" class="customise" :class="`at-${side}`" role="dialog" :aria-label="previewing === 'look' ? 'Wallpaper look' : 'Home screen'">
    <div class="customise-body">
      <WallpaperLookControls v-if="previewing === 'look'" />
      <HomeScreenControls v-else />
    </div>
    <footer class="customise-footer">
      <AppButton variant="primary" size="sm" label="Done" @click="endPreview" />
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, useTemplateRef } from 'vue';
import { storeToRefs } from 'pinia';
import AppButton from '@/components/base/AppButton.vue';
import HomeScreenControls from '@/components/settings/HomeScreenControls.vue';
import WallpaperLookControls from '@/components/settings/WallpaperLookControls.vue';
import { useEventListener } from '@/composables/useEventListener';
import { openModals } from '@/composables/useModals';
import { useShell } from '@/composables/useShell';
import { useSettingsStore } from '@/stores/settings';

const { settings } = storeToRefs(useSettingsStore());
const { previewing, endPreview } = useShell();

// Opposite the clock, so what's being changed stays in view.
const side = computed(() => (settings.value.start.clockPlacement === 'top-right' ? 'left' : 'right'));

const panel = useTemplateRef('panel');
onMounted(() => panel.value?.querySelector<HTMLElement>('input, button')?.focus());
// Left to a dialog open over the panel, or whatever already handled the key.
useEventListener(document, 'keydown', (event: KeyboardEvent) => {
  if (event.key === 'Escape' && !event.isComposing && !event.defaultPrevented && !openModals.value.length) endPreview();
});
</script>

<style scoped>
.customise {
  position: fixed;
  top: 20px;
  z-index: 10;
  display: flex;
  flex-direction: column;
  width: min(360px, calc(100vw - 40px));
  max-height: calc(100dvh - 40px);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-lg);
  background: var(--surface-solid);
  box-shadow: var(--shadow-overlay);
  overflow: hidden;
}

.at-right {
  right: 20px;
}

.at-left {
  left: 20px;
}

.customise-body {
  padding: 1rem;
  overflow-y: auto;
}

.customise-footer {
  display: flex;
  justify-content: flex-end;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--border);
}
</style>
