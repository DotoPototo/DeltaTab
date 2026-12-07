<template>
  <SettingsGroup title="Public holidays" description="Holidays are marked on the calendar; hover a date for its name.">
    <SettingsRow v-slot="{ label }" title="Country">
      <select v-model="config.country" class="input select" v-bind="label">
        <option value="auto">Automatic{{ detected ? ` (${detected})` : '' }}</option>
        <option value="">None</option>
        <option v-if="unlisted" :value="config.country">{{ config.country }}</option>
        <option v-for="country in countries" :key="country.code" :value="country.code">{{ country.name }}</option>
      </select>
    </SettingsRow>
    <SettingsRow
      v-if="countriesResource.error && !countries.length"
      v-slot="{ context }"
      title="Couldn’t load the list of countries"
      :description="countriesResource.error"
    >
      <AppButton size="sm" label="Retry" v-bind="context" @click="countriesResource.refresh()" />
    </SettingsRow>
  </SettingsGroup>

  <SettingsGroup title="Week">
    <SettingsRow title="Starts on">
      <SegmentedControl
        v-model="config.weekStart"
        size="sm"
        :options="[{ value: 'auto', label: 'Auto' }, ...[1, 0, 6].map((d) => ({ value: d, label: weekdayName(d) }))]"
      />
    </SettingsRow>
    <SettingsRow v-slot="{ label }" title="Weekend days" :description="config.weekend === 'auto' ? 'Following your region.' : undefined" stacked>
      <div class="days" role="group" v-bind="label">
        <button v-for="day in WEEK" :key="day" class="day" :class="{ active: weekend.has(day) }" :aria-pressed="weekend.has(day)" @click="toggleWeekend(day)">
          {{ weekdayName(day) }}
        </button>
        <AppButton v-if="config.weekend !== 'auto'" size="sm" variant="ghost" label="Reset" @click="config.weekend = 'auto'" />
      </div>
    </SettingsRow>
    <SettingsRow title="Week numbers" description="ISO 8601 numbering.">
      <ToggleSwitch v-model="config.weekNumbers" />
    </SettingsRow>
  </SettingsGroup>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppButton from '@/components/base/AppButton.vue';
import SegmentedControl from '@/components/base/SegmentedControl.vue';
import SettingsGroup from '@/components/base/SettingsGroup.vue';
import SettingsRow from '@/components/base/SettingsRow.vue';
import ToggleSwitch from '@/components/base/ToggleSwitch.vue';
import { useResource } from '@/composables/useResource';
import { hasConsent } from '@/libs/dataConsent';
import { toggleIn } from '@/libs/list';
import { DAY } from '@/libs/time';
import { useWidgetConfig } from '@/widgets/context';
import { fetchCountries, localeCountry } from './holidays';
import type { CalendarConfig } from './index';
import { weekdayName, weekendDays } from './week';

const WEEK = [1, 2, 3, 4, 5, 6, 0];

const config = useWidgetConfig<CalendarConfig>();
const weekend = computed(() => weekendDays(config.value.weekend));
// Even the list waits for consent: the request alone reaches date.nager.at.
const countriesResource = useResource({ key: () => (hasConsent('calendar') ? 'holiday-countries' : null), fetcher: fetchCountries, ttl: 30 * DAY });
const countries = computed(() => countriesResource.data ?? []);
// Keeps the stored choice showing while the list is loading or unavailable.
const unlisted = computed(() => !['auto', ''].includes(config.value.country) && !countries.value.some((c) => c.code === config.value.country));
const detected = computed(() => countries.value.find((c) => c.code === localeCountry())?.name);

const toggleWeekend = (day: number) => {
  const days = [...weekend.value];
  toggleIn(days, day);
  config.value.weekend = days.sort();
};
</script>

<style scoped>
.select {
  width: auto;
  min-width: 12rem;
}

.days {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.day {
  min-width: 2.9rem;
  padding: 0.35rem 0.5rem;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  font-size: var(--text-xs);
  color: var(--text-muted);
  transition:
    background var(--duration-fast),
    border-color var(--duration-fast),
    color var(--duration-fast);
}

.day:hover {
  border-color: var(--accent);
}

.day.active {
  background: var(--accent);
  border-color: var(--accent);
  color: var(--accent-text);
  font-weight: 600;
}
</style>
