<template>
  <SettingsGroup title="Source">
    <WallpaperSources v-model="settings.wallpaper.source" />
  </SettingsGroup>

  <SettingsGroup v-if="settings.wallpaper.source === 'library'" title="Rotation" description="Your images are shuffled; every one is shown before any repeats.">
    <SettingsRow title="Change wallpaper">
      <SegmentedControl
        v-model="settings.wallpaper.rotate"
        size="sm"
        label="Change wallpaper"
        :options="[
          { value: 'tab', label: 'Every tab' },
          { value: 'hour', label: 'Hourly' },
          { value: 'day', label: 'Daily' },
        ]"
      />
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup title="Look">
    <SettingsRow title="Dim, blur and drift" description="Adjust while seeing the whole wallpaper.">
      <ul class="look-values" aria-label="Current look">
        <li v-for="value in lookValues" :key="value.name" :class="{ off: !value.on }">
          {{ value.name }} <strong>{{ value.text }}</strong>
        </li>
      </ul>
      <AppButton size="sm" label="Adjust" @click="previewLook" />
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup
    title="Image quality"
    description="How wallpapers are stored: yours when you add them, daily images when they download. Smaller and lower quality open faster; changes apply to images stored from now on."
  >
    <SettingsRow title="Resolution" :description="resolutionDescription">
      <SegmentedControl
        v-model="settings.wallpaper.resolution"
        size="sm"
        label="Resolution"
        :options="[
          { value: 'auto', label: 'Auto' },
          { value: '720p', label: '720p' },
          { value: '1080p', label: '1080p' },
          { value: '1440p', label: '1440p' },
          { value: '4k', label: '4K' },
          { value: 'original', label: 'Original' },
        ]"
      />
    </SettingsRow>
    <SettingsRow title="Quality" :description="qualityDescription">
      <RangeSlider v-model="qualityPercent" aria-label="Quality" :min="50" :max="100" :step="5" :format="(v) => `${v}%`" />
    </SettingsRow>
  </SettingsGroup>

  <WallpaperLibrary />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import AppButton from '@/components/base/AppButton.vue';
import RangeSlider from '@/components/base/RangeSlider.vue';
import SegmentedControl from '@/components/base/SegmentedControl.vue';
import SettingsGroup from '@/components/base/SettingsGroup.vue';
import SettingsRow from '@/components/base/SettingsRow.vue';
import WallpaperLibrary from '@/components/wallpaper/WallpaperLibrary.vue';
import WallpaperSources from '@/components/wallpaper/WallpaperSources.vue';
import { useShell } from '@/composables/useShell';
import { useSettingsStore } from '@/stores/settings';
import { RESOLUTIONS } from '@/libs/wallpaper/image';
import { displayTarget } from '@/libs/wallpaper/imageWorker';

const { settings } = storeToRefs(useSettingsStore());

const { previewLook } = useShell();
const lookValues = computed(() => {
  const { dim, blur, motion } = settings.value.wallpaper;
  return [
    { name: 'Dim', on: dim > 0, text: dim ? `${Math.round(dim * 100)}%` : 'Off' },
    { name: 'Blur', on: blur > 0, text: blur ? `${blur}px` : 'Off' },
    { name: 'Drift', on: motion, text: motion ? 'On' : 'Off' },
  ];
});

const screenSize = displayTarget();
const resolutionDescription = computed(() => {
  const { resolution } = settings.value.wallpaper;
  if (resolution === 'original') return 'Kept exactly as added where possible (JPEG/PNG/WebP/AVIF/JPEG XL). Big photos make new tabs slower to open.';
  const { width, height } = resolution === 'auto' ? screenSize : RESOLUTIONS[resolution];
  const prefix = resolution === 'auto' ? `This screen, ${width}×${height} physical pixels` : `${width}×${height}`;
  return `${prefix}. Images are scaled to cover it, never up.`;
});

const qualityPercent = computed({
  get: () => Math.round(settings.value.wallpaper.quality * 100),
  set: (value: number) => (settings.value.wallpaper.quality = value / 100),
});
const qualityDescription = computed(() => {
  const q = settings.value.wallpaper.quality;
  if (q >= 0.95) return 'Near lossless. Largest files.';
  if (q >= 0.85) return 'Visually lossless for most photos.';
  if (q >= 0.7) return 'Smaller files; fine detail softens slightly.';
  return 'Smallest files and fastest tabs; visible artefacts.';
});
</script>

<style scoped>
.look-values {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  list-style: none;
}

.look-values li {
  padding: 0.2rem 0.55rem;
  border-radius: 999px;
  font-size: var(--text-xs);
  color: var(--text-muted);
  background: var(--surface-sunken);
  border: 1px solid var(--border);
}

.look-values strong {
  font-weight: 600;
  color: var(--text);
}

.look-values .off strong {
  color: var(--text-faint);
}
</style>
