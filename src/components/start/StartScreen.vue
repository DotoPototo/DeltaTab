<template>
  <section
    class="start"
    :class="{ covered: open, frost: legibility.frost }"
    :style="{ '--shade': legibility.shade, '--glow': legibility.glow, '--wallpaper-average': current?.average }"
    :inert="open"
    @wheel.passive="onWheel"
  >
    <div class="start-panel" :class="`at-${placement}`">
      <StartClock
        v-if="settings.start.clock"
        :key="String(settings.clock.seconds)"
        :size="clockSize"
        :weight="settings.start.clockWeight"
        :show-date="settings.start.date"
        class="start-clock"
      />
      <div v-if="settings.start.glances" class="start-glances">
        <GlanceBar :align="GLANCE_ALIGN[placement]" />
      </div>
    </div>

    <footer class="start-footer">
      <AccentPicker v-if="current" class="start-accent" :wallpaper="current" />
      <WallpaperCredit v-if="current && settings.start.credit" class="start-credit" :wallpaper="current" />
      <span v-else-if="error" class="start-credit start-status">{{ error }}</span>
      <div class="start-actions">
        <IconButton v-if="canSkip" glass size="sm" icon="material-symbols:skip-next-rounded" label="Next wallpaper" @click="wallpaper.next()" />
        <IconButton v-if="canSave" glass size="sm" icon="material-symbols:bookmark-add-outline-rounded" label="Save to my wallpapers" @click="save" />
      </div>
    </footer>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import IconButton from '@/components/base/IconButton.vue';
import AccentPicker from '@/components/start/AccentPicker.vue';
import GlanceBar from '@/components/start/GlanceBar.vue';
import StartClock from '@/components/start/StartClock.vue';
import WallpaperCredit from '@/components/start/WallpaperCredit.vue';
import { useShell } from '@/composables/useShell';
import { useToast } from '@/composables/useToast';
import { luminance } from '@/libs/colour';
import { isDaily } from '@/libs/wallpaper/library';
import { legibilityFor } from '@/libs/wallpaper/tone';
import { useSettingsStore } from '@/stores/settings';
import { useWallpaperStore } from '@/stores/wallpaper';

const { settings } = storeToRefs(useSettingsStore());
const wallpaper = useWallpaperStore();
const { current, library, source, error } = storeToRefs(wallpaper);
const { open } = useShell();
const toast = useToast();

const GLANCE_ALIGN = { centre: 'center', 'top-left': 'start', 'top-right': 'end' } as const;
// A step smaller in a corner, where it reads alongside the photo rather than over it.
const CORNER_SIZE = { lg: 'md', md: 'sm', sm: 'xs' } as const;

const placement = computed(() => settings.value.start.clockPlacement);
const clockSize = computed(() => (placement.value === 'centre' ? settings.value.start.clockSize : CORNER_SIZE[settings.value.start.clockSize]));

const onWheel = (event: WheelEvent) => {
  if (event.deltaY > 30 && !event.ctrlKey && !event.metaKey) open.value = true;
};

const legibility = computed(() => {
  const shown = current.value;
  // Until the background worker measures an older image, its average colour stands in.
  const flat = shown ? luminance(shown.average) : 0;
  const { dim, blur } = settings.value.wallpaper;
  const tone = shown?.tones?.[placement.value] ?? { mean: flat, high: flat, texture: 0 };
  return legibilityFor(tone, { dim, blur, placement: placement.value }, settings.value.start.contrast);
});

const canSkip = computed(() => source.value === 'library' && library.value.length > 1);
const canSave = computed(() => {
  const shown = current.value;
  return !!shown && isDaily(shown) && !library.value.some((w) => w.origin === shown.origin && w.day === shown.day);
});

const save = toast.attempt('Couldn’t save the wallpaper', async () => {
  await wallpaper.saveCurrent();
  toast.success('Saved to your wallpapers');
});
</script>

<style scoped>
/* Faded piece by piece, never as a whole: opacity on an ancestor hides the wallpaper from backdrop-filter
   inside it, so blur would snap on as the fade ends. */
@property --start-shown {
  syntax: '<number>';
  inherits: true;
  initial-value: 1;
}

.start {
  position: fixed;
  inset: 0;
  z-index: 1;
  transition: --start-shown 0.6s var(--ease-out);
}

/* Behind an open dashboard the big clock would show through translucent cards. */
.start.covered {
  --start-shown: 0;
}

.start-clock > :deep(*),
.start-clock::before,
.start-glances :deep(.glance),
.start-accent {
  opacity: var(--start-shown);
}

/* Glances arriving late fade in the same way. */
.start-clock > :deep(*),
.start-clock::before,
.start-glances :deep(.glance) {
  animation: start-fade var(--entrance) var(--entrance-ease) backwards;
}

@keyframes start-fade {
  from {
    opacity: 0;
  }
}

.start-panel {
  --entrance: 1.4s;
  --entrance-ease: cubic-bezier(0.25, 0.5, 0.25, 1);
  position: fixed;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
  /* `translate`, not `transform`, which centres it. */
  animation: start-rise var(--entrance) var(--entrance-ease) backwards;
}

/* Spans the full width: centring from left: 50% leaves the clock half the window, so it wraps. */
.at-centre {
  top: 50%;
  inset-inline: 0;
  transform: translateY(-50%);
}

/* Reaches down to the footer, so glances that run out of room wrap into another column. */
.at-top-left,
.at-top-right {
  --corner: clamp(20px, 3vw, 48px);
  top: calc(var(--dashboard-handle) + var(--corner));
  bottom: calc(var(--corner) + 3rem);
  gap: 1rem;
}

.at-top-left .start-glances,
.at-top-right .start-glances {
  flex: 1;
  min-height: 0;
}

.at-top-left {
  left: var(--corner);
  align-items: flex-start;
  text-align: start;
}

.at-top-right {
  right: var(--corner);
  align-items: flex-end;
  text-align: end;
}

.at-top-left .start-clock,
.at-top-right .start-clock {
  text-align: inherit;
}

@keyframes start-rise {
  from {
    translate: 0 18px;
  }
}

/* Only as dark as the wallpaper needs: none on a dark or flat image. */
.start-clock {
  position: relative;
  isolation: isolate;
}

.start-clock::before {
  content: '';
  position: absolute;
  inset: -50% -35%;
  z-index: -1;
  background-color: rgb(0 0 0 / var(--shade));
  mask-image: radial-gradient(closest-side, black 35%, rgb(0 0 0 / 0.8) 55%, rgb(0 0 0 / 0.45) 75%, rgb(0 0 0 / 0.15) 90%, transparent);
  transition: background-color var(--duration-slow);
  pointer-events: none;
}

/* Hugs the text closer than the shade alone: frost wipes out whatever it covers. */
.frost .start-clock::before {
  inset: -30% -15%;
  backdrop-filter: blur(8px);
}

.frost {
  --glance-shade: 0.45;
}

.start-glances {
  display: flex;
  justify-content: center;
}

/* Hung below a centred clock rather than centred with it: glances arrive after first paint and would push it up. */
.at-centre .start-clock + .start-glances {
  position: absolute;
  top: calc(100% + 1.5rem);
  inset-inline: 0;
}

.start-footer {
  position: fixed;
  left: 20px;
  right: 20px;
  bottom: 20px;
  display: grid;
  /* Equal side columns keep the credit centred on the page, whatever sits either side of it. */
  grid-template-columns: 1fr minmax(0, auto) 1fr;
  align-items: end;
  gap: 1rem;
  pointer-events: none;
}

.start-footer > * {
  pointer-events: auto;
}

.start-accent {
  justify-self: start;
}

.start-credit {
  grid-column: 2;
}

.start-status {
  padding: 6px 8px;
  border-radius: var(--radius);
  background: rgb(0 0 0 / 0.33);
  color: var(--text);
  font-size: 0.72rem;
  opacity: calc(0.7 * var(--start-shown));
}

.start-actions {
  grid-column: 3;
  justify-self: end;
  display: flex;
  gap: 0.4rem;
  transition: --actions-lit 0.4s var(--ease-in-out);
}

.start-actions > * {
  opacity: calc(var(--actions-lit) * var(--start-shown));
}

.start-actions:hover,
.start-actions:focus-within {
  --actions-lit: 1;
}

@property --actions-lit {
  syntax: '<number>';
  inherits: true;
  initial-value: 0.5;
}
</style>
