<template>
  <SettingsGroup title="Wallpaper">
    <SettingsRow title="Dim" stacked>
      <RangeSlider v-model="dimPercent" :max="70" :format="(v) => (v ? `${v}%` : 'Off')" />
    </SettingsRow>
    <SettingsRow title="Blur" stacked>
      <RangeSlider v-model="settings.wallpaper.blur" :max="30" :format="(v) => (v ? `${v}px` : 'Off')" />
    </SettingsRow>
    <SettingsRow title="Slow drift" description="Off automatically if you prefer reduced motion.">
      <ToggleSwitch v-model="settings.wallpaper.motion" />
    </SettingsRow>
  </SettingsGroup>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import RangeSlider from '@/components/base/RangeSlider.vue';
import SettingsGroup from '@/components/base/SettingsGroup.vue';
import SettingsRow from '@/components/base/SettingsRow.vue';
import ToggleSwitch from '@/components/base/ToggleSwitch.vue';
import { useSettingsStore } from '@/stores/settings';

const { settings } = storeToRefs(useSettingsStore());

const dimPercent = computed({
  get: () => Math.round(settings.value.wallpaper.dim * 100),
  set: (value: number) => (settings.value.wallpaper.dim = value / 100),
});
</script>
