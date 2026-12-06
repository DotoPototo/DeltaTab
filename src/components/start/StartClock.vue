<template>
  <div class="clock" :class="`clock-${size}`">
    <time class="clock-time" :datetime="iso">{{ time }}</time>
    <div v-if="showDate" class="clock-date">{{ date }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import { useNow } from '@/composables/useNow';
import { dateFormat } from '@/libs/time';
import { useSettingsStore } from '@/stores/settings';

withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg'; showDate?: boolean }>(), { size: 'lg', showDate: true });

const { settings, hour12 } = storeToRefs(useSettingsStore());
const now = useNow(settings.value.clock.seconds ? 'second' : 'minute');

const time = computed(() =>
  dateFormat({ hour: '2-digit', minute: '2-digit', second: settings.value.clock.seconds ? '2-digit' : undefined, hour12: hour12.value }).format(now.value)
);
const date = computed(() => dateFormat({ weekday: 'long', month: 'long', day: 'numeric' }).format(now.value));
const iso = computed(() => new Date(now.value).toISOString());
</script>

<style scoped>
.clock {
  /* A tight edge parts glyphs from equally bright patches of a busy photo. A custom property, so em
     resolves on each line rather than here. */
  --halo:
    0 0 max(1px, 0.012em) rgb(0 0 0 / 0.45), 0 max(1px, 0.01em) max(2px, 0.04em) rgb(0 0 0 / 0.35), 0 0.03em max(6px, 0.25em) rgb(0 0 0 / var(--glow, 0.3));
  text-align: center;
  color: white;
  user-select: none;
}

.clock-time,
.clock-date {
  text-shadow: var(--halo);
  transition: text-shadow var(--duration-slow);
}

.clock-time {
  display: block;
  white-space: nowrap;
  font-size: clamp(4rem, 17vw, 10rem);
  font-weight: 500;
  line-height: 1;
}

/* Solid, not faded: translucent text lets the photo through the letters. */
.clock-date {
  font-size: clamp(1.1rem, 3.4vw, 2rem);
}

.clock-md .clock-time {
  font-size: clamp(3.5rem, 12vw, 7rem);
}

.clock-md .clock-date {
  font-size: clamp(1rem, 2.6vw, 1.5rem);
}

.clock-sm .clock-time {
  font-size: clamp(3rem, 8vw, 4.5rem);
}

.clock-sm .clock-date {
  font-size: 1.15rem;
}
</style>
