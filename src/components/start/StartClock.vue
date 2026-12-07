<template>
  <div class="clock" :class="[`clock-${size}`, `clock-${weight}`]">
    <time class="clock-time tabular" :datetime="iso">
      <template v-for="(segment, i) in time" :key="i">
        <span v-if="segment.period" class="clock-period">{{ segment.text }}</span>
        <template v-else>{{ segment.text }}</template>
      </template>
    </time>
    <div v-if="showDate" class="clock-date">{{ date }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useNow } from '@/composables/useNow';
import type { ClockSize, ClockWeight } from '@/libs/settings';
import { dateFormat, timeSegments } from '@/libs/time';
import { useSettingsStore } from '@/stores/settings';

withDefaults(defineProps<{ size?: ClockSize | 'xs'; weight?: ClockWeight; showDate?: boolean }>(), { size: 'lg', weight: 'bold', showDate: true });

const { settings, hour12 } = storeToRefs(useSettingsStore());
const now = useNow(() => (settings.value.clock.seconds ? 'second' : 'minute'));

const time = computed(() => timeSegments(now.value, hour12.value, { seconds: settings.value.clock.seconds }));
const date = computed(() => dateFormat({ weekday: 'long', month: 'long', day: 'numeric' }).format(now.value));
const iso = computed(() => new Date(now.value).toISOString());
</script>

<style scoped>
.clock {
  /* The wallpaper's own colour, deepened: on a pale sky a black glow reads as grey smoke, a deeper blue as sky. */
  --halo-tint: color-mix(in oklab, var(--wallpaper-average, black) 35%, black);
  /* A tight edge parts glyphs from equally bright patches of a busy photo. A custom property, so em
     resolves on each line rather than here. */
  --halo:
    0 0 max(1px, 0.012em) color-mix(in oklab, var(--halo-tint) 45%, transparent),
    0 max(1px, 0.01em) max(2px, 0.04em) color-mix(in oklab, var(--halo-tint) 35%, transparent),
    0 0.03em max(6px, 0.25em) color-mix(in oklab, var(--halo-tint) calc(var(--glow, 0.3) * 100%), transparent);
  text-align: center;
  color: white;
  user-select: none;
}

.clock-time,
.clock-date {
  text-shadow: var(--halo);
  transition: text-shadow var(--duration-slow);
}

/* Sized by height as well as width: on a short or zoomed window, glances hung below keep clear of the footer. */
.clock-time {
  display: block;
  white-space: nowrap;
  font-size: clamp(4rem, min(17vw, 22dvh), 10rem);
  font-weight: 500;
  line-height: 1;
  letter-spacing: -0.02em;
}

.clock-period {
  font-size: 0.3em;
  font-weight: 600;
  letter-spacing: 0.02em;
}

/* Solid, not faded: translucent text lets the photo through the letters. */
.clock-date {
  font-size: clamp(1.1rem, min(3.4vw, 4.5dvh), 2rem);
  font-weight: 500;
}

.clock-light .clock-time {
  font-weight: 300;
}

.clock-light .clock-period,
.clock-light .clock-date {
  font-weight: 400;
}

.clock-md .clock-time {
  font-size: clamp(3.5rem, min(12vw, 16dvh), 7rem);
}

.clock-md .clock-date {
  font-size: clamp(1rem, min(2.6vw, 3.4dvh), 1.5rem);
}

.clock-sm .clock-time {
  font-size: clamp(3rem, min(8vw, 10dvh), 4.5rem);
}

.clock-sm .clock-date {
  font-size: 1.15rem;
}

.clock-xs .clock-time {
  font-size: clamp(2.25rem, min(5vw, 7dvh), 3rem);
}

.clock-xs .clock-date {
  font-size: 1rem;
}
</style>
