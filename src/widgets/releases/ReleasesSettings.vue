<template>
  <SettingsGroup title="Repositories">
    <EditableList :items="config.repos" empty="No repositories yet." @remove="config.repos.splice($event, 1)" @submit="add">
      <template #item="{ item }">
        <MonogramIcon :text="ownerName(item)" :size="16" />
        {{ item }}
      </template>
      <template #add>
        <input v-model="repo" class="input" placeholder="owner/repo or a GitHub URL" aria-label="Repository" />
        <AppButton type="submit" icon="material-symbols:add-rounded" label="Add" :disabled="!parsed" />
      </template>
    </EditableList>
  </SettingsGroup>

  <SettingsGroup title="Options">
    <SettingsRow title="Show prereleases" description="Betas and release candidates newer than the latest stable release.">
      <ToggleSwitch v-model="config.showPrereleases" aria-label="Show prereleases" />
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup title="GitHub access" description="Optional. Without a token GitHub allows 60 requests an hour, plenty for a dozen repos.">
    <GitHubTokenField />
  </SettingsGroup>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import AppButton from '@/components/base/AppButton.vue';
import EditableList from '@/components/base/EditableList.vue';
import MonogramIcon from '@/components/base/MonogramIcon.vue';
import SettingsGroup from '@/components/base/SettingsGroup.vue';
import SettingsRow from '@/components/base/SettingsRow.vue';
import ToggleSwitch from '@/components/base/ToggleSwitch.vue';
import GitHubTokenField from '@/components/settings/GitHubTokenField.vue';
import { useWidgetConfig } from '@/widgets/context';
import { ownerName, parseRepo } from './api';
import type { ReleasesConfig } from './index';

const config = useWidgetConfig<ReleasesConfig>();
const repo = ref('');
const parsed = computed(() => parseRepo(repo.value));

const add = () => {
  if (parsed.value && !config.value.repos.includes(parsed.value)) config.value.repos.push(parsed.value);
  repo.value = '';
};
</script>
