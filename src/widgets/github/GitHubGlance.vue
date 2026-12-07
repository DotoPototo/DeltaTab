<template>
  <GlanceChip v-if="chip" icon="fa6-brands:github" :label="chip.label" :detail="chip.detail" :href="chip.href" :alert="chip.alert" />
</template>

<script setup lang="ts">
import { computed } from 'vue';
import GlanceChip from '@/components/start/GlanceChip.vue';
import { useWidgetConfig } from '@/widgets/context';
import { glanceInfo } from './glance';
import type { GitHubConfig } from './index';
import { useGitHub } from './useGitHub';

const config = useWidgetConfig<GitHubConfig>();
const { resource } = useGitHub();

const chip = computed(() => resource.data && glanceInfo(resource.data, config.value));
</script>
