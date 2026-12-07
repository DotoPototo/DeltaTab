<template>
  <SettingsGroup title="Home screen">
    <SettingsRow v-slot="{ context }" title="Clock and extras" description="Change them while seeing the home screen.">
      <ul class="value-chips" aria-label="Current home screen">
        <li v-for="value in summary" :key="value">{{ value }}</li>
      </ul>
      <AppButton size="sm" label="Customise" v-bind="context" @click="preview('home')" />
    </SettingsRow>
  </SettingsGroup>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import AppButton from '@/components/base/AppButton.vue';
import SettingsGroup from '@/components/base/SettingsGroup.vue';
import SettingsRow from '@/components/base/SettingsRow.vue';
import { useShell } from '@/composables/useShell';
import { useSettingsStore } from '@/stores/settings';

const { settings } = storeToRefs(useSettingsStore());
const { preview } = useShell();

const PLACEMENT = { centre: 'Centre', 'top-left': 'Top left', 'top-right': 'Top right' } as const;
const SIZE = { sm: 'Small', md: 'Medium', lg: 'Large' } as const;

const summary = computed(() => {
  const { start, clock } = settings.value;
  return [
    ...(start.clock ? [`${SIZE[start.clockSize]} ${start.clockWeight} clock`, PLACEMENT[start.clockPlacement]] : ['No clock']),
    ...(start.clock && clock.seconds ? ['Seconds'] : []),
    ...(start.clock && start.date ? ['Date'] : []),
    ...(start.glances ? ['Summaries'] : []),
    ...(start.credit ? ['Credit'] : []),
  ];
});
</script>
