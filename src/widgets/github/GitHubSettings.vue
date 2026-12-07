<template>
  <SettingsGroup title="Account">
    <GitHubTokenField />
  </SettingsGroup>

  <SettingsGroup title="Show">
    <SettingsRow title="Review requests" description="Pull requests waiting on your review.">
      <ToggleSwitch v-model="config.showReviews" aria-label="Review requests" />
    </SettingsRow>
    <SettingsRow title="Your pull requests" description="Open PRs you authored, with CI status.">
      <ToggleSwitch v-model="config.showMine" aria-label="Your pull requests" />
    </SettingsRow>
  </SettingsGroup>
</template>

<script setup lang="ts">
import SettingsGroup from '@/components/base/SettingsGroup.vue';
import SettingsRow from '@/components/base/SettingsRow.vue';
import ToggleSwitch from '@/components/base/ToggleSwitch.vue';
import GitHubTokenField from '@/components/settings/GitHubTokenField.vue';
import { useWidgetConfig } from '@/widgets/context';
import type { GitHubConfig } from './index';

const config = useWidgetConfig<GitHubConfig>();
</script>
