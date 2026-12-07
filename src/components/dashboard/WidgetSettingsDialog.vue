<template>
  <AppDialog v-model:open="open" :title="definition ? `${definition.name} settings` : 'Settings'" :icon="definition?.icon">
    <template v-if="instance && definition">
      <SettingsGroup title="Card">
        <SettingsRow v-slot="{ label }" title="Title" description="Leave empty to use the default.">
          <input v-model="instance.title" class="input title-input" :placeholder="definition.name" :maxlength="MAX_TITLE" v-bind="label" />
        </SettingsRow>
        <SettingsRow
          v-if="definition.glance"
          title="Show on the home screen"
          description="A compact summary under the clock, only when there’s something worth knowing."
        >
          <ToggleSwitch v-model="instance.glance" />
        </SettingsRow>
      </SettingsGroup>
      <component :is="definition.settings.resolved ?? definition.settings" v-if="definition.settings" />
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppDialog from '@/components/base/AppDialog.vue';
import SettingsGroup from '@/components/base/SettingsGroup.vue';
import SettingsRow from '@/components/base/SettingsRow.vue';
import ToggleSwitch from '@/components/base/ToggleSwitch.vue';
import { MAX_TITLE, useDashboardStore } from '@/stores/dashboard';
import { widgetDefinition } from '@/widgets';
import { provideWidget } from '@/widgets/context';

const props = defineProps<{ instanceId?: string }>();
const open = defineModel<boolean>('open', { required: true });
const dashboard = useDashboardStore();

const instance = computed(() => (props.instanceId ? dashboard.find(props.instanceId) : undefined));
const definition = computed(() => (instance.value ? widgetDefinition(instance.value.type) : undefined));

provideWidget(
  () => instance.value!,
  () => definition.value!,
  () => {}
);
</script>

<style scoped>
.title-input {
  width: 14rem;
}
</style>
