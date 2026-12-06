<template>
  <SettingsGroup title="Clock">
    <SettingsRow title="Show the clock">
      <ToggleSwitch v-model="settings.start.clock" aria-label="Show the clock" />
    </SettingsRow>
    <SettingsRow title="Position" description="Where the clock and widget summaries sit.">
      <SegmentedControl
        v-model="settings.start.clockPlacement"
        size="sm"
        label="Clock position"
        :options="[
          { value: 'centre', label: 'Centre' },
          { value: 'top-left', label: 'Top left' },
          { value: 'top-right', label: 'Top right' },
        ]"
      />
    </SettingsRow>
    <template v-if="settings.start.clock">
      <SettingsRow title="Size">
        <SegmentedControl
          v-model="settings.start.clockSize"
          size="sm"
          label="Clock size"
          :options="[
            { value: 'sm', label: 'Small' },
            { value: 'md', label: 'Medium' },
            { value: 'lg', label: 'Large' },
          ]"
        />
      </SettingsRow>
      <SettingsRow title="Weight">
        <SegmentedControl
          v-model="settings.start.clockWeight"
          size="sm"
          label="Clock weight"
          :options="[
            { value: 'bold', label: 'Bold' },
            { value: 'light', label: 'Light' },
          ]"
        />
      </SettingsRow>
      <SettingsRow title="Show seconds">
        <ToggleSwitch v-model="settings.clock.seconds" aria-label="Show seconds" />
      </SettingsRow>
      <SettingsRow title="Show the date">
        <ToggleSwitch v-model="settings.start.date" aria-label="Show the date" />
      </SettingsRow>
      <SettingsRow title="Contrast" description="How far the clock stands out from the wallpaper. Auto shades only the images that need it.">
        <SegmentedControl
          v-model="settings.start.contrast"
          size="sm"
          label="Clock contrast"
          :options="[
            { value: 'subtle', label: 'Subtle' },
            { value: 'auto', label: 'Auto' },
            { value: 'strong', label: 'Strong' },
          ]"
        />
      </SettingsRow>
    </template>
  </SettingsGroup>

  <SettingsGroup title="Extras">
    <SettingsRow title="Widget summaries" description="Weather, status incidents and fresh releases under the clock. Choose which in each widget’s settings.">
      <ToggleSwitch v-model="settings.start.glances" aria-label="Widget summaries" />
    </SettingsRow>
    <SettingsRow title="Image credit" description="Title and photographer of daily images, along the bottom.">
      <ToggleSwitch v-model="settings.start.credit" aria-label="Image credit" />
    </SettingsRow>
  </SettingsGroup>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia';
import SegmentedControl from '@/components/base/SegmentedControl.vue';
import ToggleSwitch from '@/components/base/ToggleSwitch.vue';
import SettingsGroup from '@/components/settings/SettingsGroup.vue';
import SettingsRow from '@/components/settings/SettingsRow.vue';
import { useSettingsStore } from '@/stores/settings';

const { settings } = storeToRefs(useSettingsStore());
</script>
