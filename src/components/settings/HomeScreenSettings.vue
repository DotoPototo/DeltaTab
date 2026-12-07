<template>
  <SettingsGroup title="Look" description="Changed live, on the home screen itself." plain>
    <div class="customise-cards">
      <CustomiseCard
        title="Clock and extras"
        description="Position, size, date, summaries and credit."
        action="Customise"
        :values="homeValues"
        @open="preview('home')"
      />
      <CustomiseCard title="Wallpaper" description="Dim, blur and slow drift." action="Adjust" :values="lookValues" @open="preview('look')" />
    </div>
  </SettingsGroup>

  <SettingsGroup title="Source">
    <WallpaperSources v-model="settings.wallpaper.source" />
  </SettingsGroup>

  <SettingsGroup v-if="settings.wallpaper.source === 'library'" title="Rotation" description="Your images are shuffled; every one is shown before any repeats.">
    <SettingsRow title="Change wallpaper">
      <SegmentedControl
        v-model="settings.wallpaper.rotate"
        size="sm"
        :options="[
          { value: 'tab', label: 'Every tab' },
          { value: 'hour', label: 'Hourly' },
          { value: 'day', label: 'Daily' },
        ]"
      />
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
      <RangeSlider v-model="qualityPercent" :min="50" :max="100" :step="5" :format="(v) => `${v}%`" />
    </SettingsRow>
  </SettingsGroup>

  <WallpaperLibrary />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import RangeSlider from '@/components/base/RangeSlider.vue';
import SegmentedControl from '@/components/base/SegmentedControl.vue';
import SettingsGroup from '@/components/base/SettingsGroup.vue';
import SettingsRow from '@/components/base/SettingsRow.vue';
import CustomiseCard, { type CurrentValue } from '@/components/settings/CustomiseCard.vue';
import WallpaperLibrary from '@/components/wallpaper/WallpaperLibrary.vue';
import WallpaperSources from '@/components/wallpaper/WallpaperSources.vue';
import { useShell } from '@/composables/useShell';
import { RESOLUTIONS, displayTarget } from '@/libs/wallpaper/image';
import { useSettingsStore } from '@/stores/settings';

const { settings } = storeToRefs(useSettingsStore());

const { preview } = useShell();
const PLACEMENT = { centre: 'Centre', 'top-left': 'Top left', 'top-right': 'Top right' } as const;
const SIZE = { sm: 'Small', md: 'Medium', lg: 'Large' } as const;
const WEIGHT = { bold: 'Bold', light: 'Light' } as const;
const toggle = (name: string, on: boolean): CurrentValue => ({ name, on, text: on ? 'On' : 'Off' });

const homeValues = computed<CurrentValue[]>(() => {
  const { start, clock } = settings.value;
  return [
    start.clock ? { name: 'Clock', on: true, text: `${SIZE[start.clockSize]} ${WEIGHT[start.clockWeight].toLowerCase()}` } : toggle('Clock', false),
    // Position places the summaries too, so it's shown while either is.
    ...(start.clock || start.glances ? [{ name: 'Position', on: true, text: PLACEMENT[start.clockPlacement] }] : []),
    ...(start.clock ? [toggle('Seconds', clock.seconds), toggle('Date', start.date)] : []),
    toggle('Summaries', start.glances),
    toggle('Credit', start.credit),
  ];
});

const lookValues = computed<CurrentValue[]>(() => {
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
.customise-cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
  gap: 0.75rem;
}
</style>
