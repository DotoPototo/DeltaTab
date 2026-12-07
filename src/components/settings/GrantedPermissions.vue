<template>
  <SettingsGroup
    v-if="grants"
    title="Permissions"
    :description="
      rows.length
        ? 'Access you’ve allowed beyond the basics. Revoking one turns off what uses it until you allow it again.'
        : 'You haven’t allowed any extra access.'
    "
  >
    <SettingsRow v-for="row in rows" :key="row.value" :title="row.title" :description="row.usedBy">
      <AppButton size="sm" label="Revoke" :aria-label="`Revoke ${row.title}`" @click="revoke(row)" />
    </SettingsRow>
  </SettingsGroup>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppButton from '@/components/base/AppButton.vue';
import SettingsGroup from '@/components/base/SettingsGroup.vue';
import SettingsRow from '@/components/base/SettingsRow.vue';
import { browserAccess, useGrantedPermissions, type Grant } from '@/composables/usePermissions';
import { useToast } from '@/composables/useToast';
import { joinList } from '@/libs/text';
import { useDashboardStore } from '@/stores/dashboard';
import { widgetDefinition, widgetName } from '@/widgets';

const PERMISSION_TITLES: Record<string, string> = { history: 'Browsing history', topSites: 'Most visited sites' };

const dashboard = useDashboardStore();
const toast = useToast();
const { grants, revoke: revokeGrant } = useGrantedPermissions();

const titleOf = ({ kind, value }: Grant) => (kind === 'permissions' ? (PERMISSION_TITLES[value] ?? value) : value.replace(/^https:\/\/|\/\*$/g, ''));

const usedBy = ({ kind, value }: Grant) => {
  const names = dashboard.placed.flatMap((instance) => {
    const definition = widgetDefinition(instance.type);
    const specs = [definition?.permissions, definition?.partialPermissions].flatMap((spec) => spec?.(instance.config) ?? []);
    return specs.some((spec) => browserAccess(spec)[kind].includes(value)) ? [widgetName(instance)] : [];
  });
  return names.length ? `Used by ${joinList(names)}` : 'Not used by any widget';
};

const rows = computed(() => (grants.value ?? []).map((grant) => ({ ...grant, title: titleOf(grant), usedBy: usedBy(grant) })));

const revoke = toast.attempt('Couldn’t revoke that', (grant: Grant) => revokeGrant(grant));
</script>
