<template>
  <SettingsGroup title="New tabs">
    <SettingsRow title="Open the dashboard straight away" description="Skip the home screen and land on your widgets.">
      <ToggleSwitch v-model="settings.openDashboard" aria-label="Open the dashboard straight away" />
    </SettingsRow>
    <SettingsRow title="Open links in a new tab" description="When off, links replace this page, the same as the browser’s own new tab.">
      <ToggleSwitch v-model="settings.openLinksInNewTab" aria-label="Open links in a new tab" />
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup title="Keyboard shortcuts">
    <SettingsRow title="Open or close the dashboard" description="Click, then press the new keys. Avoid ones your system already uses.">
      <ShortcutRecorder v-model="settings.dashboardShortcut" :default-shortcut="DEFAULT_DASHBOARD_SHORTCUT" />
    </SettingsRow>
    <SettingsRow title="Close the dashboard or a window">
      <KeyCombo :keys="['Esc']" />
    </SettingsRow>
  </SettingsGroup>
</template>

<script setup lang="ts">
import { storeToRefs } from 'pinia';
import KeyCombo from '@/components/base/KeyCombo.vue';
import ToggleSwitch from '@/components/base/ToggleSwitch.vue';
import SettingsGroup from '@/components/settings/SettingsGroup.vue';
import SettingsRow from '@/components/settings/SettingsRow.vue';
import ShortcutRecorder from '@/components/settings/ShortcutRecorder.vue';
import { DEFAULT_DASHBOARD_SHORTCUT } from '@/libs/shortcut';
import { useSettingsStore } from '@/stores/settings';

const { settings } = storeToRefs(useSettingsStore());
</script>
