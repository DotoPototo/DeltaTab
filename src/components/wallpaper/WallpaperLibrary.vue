<template>
  <SettingsGroup title="Your wallpapers" :description="libraryDescription">
    <template #aside>
      <AppButton v-if="library.length && !upload.busy" size="sm" variant="ghost" label="Remove all" @click="removeAll" />
    </template>
    <div class="library-body">
      <WallpaperDropzone />
      <TransitionGroup v-if="shownLibrary.length" tag="ul" :name="animateThumbs ? 'thumbs' : 'none'" class="library">
        <li v-for="(wallpaper, index) in shownLibrary.toReversed()" :key="wallpaper.id" class="library-item" :class="{ current: wallpaper.id === current?.id }">
          <button
            class="library-show"
            :aria-label="`Show ${nameOf(wallpaper, index)}`"
            :aria-current="wallpaper.id === current?.id || undefined"
            @click="showNow(wallpaper.id)"
          >
            <WallpaperThumb :wallpaper="wallpaper" />
          </button>
          <button class="library-remove" :aria-label="`Remove ${nameOf(wallpaper, index)}`" title="Remove" @click="remove(wallpaper)">
            <Icon icon="material-symbols:delete-outline-rounded" />
          </button>
        </li>
      </TransitionGroup>
    </div>
  </SettingsGroup>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { storeToRefs } from 'pinia';
import AppButton from '@/components/base/AppButton.vue';
import Icon from '@/components/base/AppIcon.vue';
import SettingsGroup from '@/components/base/SettingsGroup.vue';
import WallpaperDropzone from '@/components/wallpaper/WallpaperDropzone.vue';
import WallpaperThumb from '@/components/wallpaper/WallpaperThumb.vue';
import { useConfirm } from '@/composables/useConfirm';
import { useToast } from '@/composables/useToast';
import { useWallpaperUpload } from '@/composables/useWallpaperUpload';
import { formatBytes, plural } from '@/libs/text';
import { REMOVED_RETENTION, UNDO_WINDOW, removeFromLibrary, restoreToLibrary, sweepOrphans, type Wallpaper } from '@/libs/wallpaper/library';
import { useWallpaperStore } from '@/stores/wallpaper';

const wallpaperStore = useWallpaperStore();
const { library, current } = storeToRefs(wallpaperStore);
const { confirm } = useConfirm();
const toast = useToast();
const showNow = toast.attempt('Couldn’t show that wallpaper', (id: string) => wallpaperStore.showNow(id));

const totalBytes = computed(() => library.value.reduce((sum, w) => sum + w.bytes, 0));
const libraryDescription = computed(() =>
  library.value.length
    ? `${plural(library.value.length, 'image')} · ${formatBytes(totalBytes.value)}`
    : 'Processed once when added, so new tabs open instantly.'
);

// The grid holds still during an import rather than re-laying out for every saved batch.
const { state: upload } = useWallpaperUpload();
const beforeImport = ref<Set<string>>();
const animateThumbs = ref(true);
watch(
  () => upload.busy,
  async (busy) => {
    beforeImport.value = busy ? new Set(library.value.map((w) => w.id)) : undefined;
    if (busy) return;
    animateThumbs.value = false;
    await nextTick();
    animateThumbs.value = true;
  },
  { immediate: true }
);
const shownLibrary = computed(() => (beforeImport.value ? library.value.filter((w) => beforeImport.value!.has(w.id)) : library.value));

// Uploads have no title, and identical names would leave a screen reader with a list of "Show" buttons.
const nameOf = (wallpaper: Wallpaper, index: number) => wallpaper.title ?? `wallpaper ${index + 1} of ${shownLibrary.value.length}`;

// Free the space when retention ends rather than at the next browser start.
const scheduleSweep = () => setTimeout(sweepOrphans, REMOVED_RETENTION + 1000);
const undoRemove = (wallpapers: Wallpaper[]) => ({ label: 'Undo', run: toast.attempt('Couldn’t restore', () => restoreToLibrary(wallpapers)) });

const remove = toast.attempt('Couldn’t remove the wallpaper', async (wallpaper: Wallpaper) => {
  await removeFromLibrary([wallpaper.id]);
  toast.add({ summary: 'Wallpaper removed', action: undoRemove([wallpaper]), life: UNDO_WINDOW - 1000 });
  scheduleSweep();
});

const removeAll = toast.attempt('Couldn’t remove the wallpapers', async () => {
  const removed = [...library.value];
  const ok = await confirm({
    title: 'Remove all wallpapers?',
    message: `This deletes ${plural(removed.length, 'uploaded image')} from this device.`,
    confirmLabel: 'Remove all',
    danger: true,
  });
  if (!ok) return;
  await removeFromLibrary(removed.map((w) => w.id));
  toast.add({ summary: `Removed ${plural(removed.length, 'wallpaper')}`, action: undoRemove(removed), life: UNDO_WINDOW - 1000 });
  scheduleSweep();
});
</script>

<style scoped>
.library-body {
  padding: 1rem;
}

.library {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(104px, 1fr));
  gap: 0.5rem;
  margin-top: 0.75rem;
  list-style: none;
}

.library-item {
  position: relative;
  content-visibility: auto;
  contain-intrinsic-size: auto 104px auto 65px;
  aspect-ratio: 16 / 10;
  border-radius: var(--radius);
  overflow: hidden;
  background: var(--surface-sunken);
}

.library-item.current {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.library-show {
  display: block;
  width: 100%;
  height: 100%;
  cursor: pointer;
  transition: filter var(--duration-fast);
}

.library-show:hover {
  filter: brightness(1.1);
}

.library-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  display: grid;
  place-items: center;
  width: 1.6rem;
  height: 1.6rem;
  border-radius: var(--radius);
  font-size: 0.95rem;
  color: #fff;
  background: rgb(0 0 0 / 0.6);
  opacity: 0;
  transition:
    opacity var(--duration-fast),
    background var(--duration-fast);
}

.library-item:hover .library-remove,
.library-remove:focus-visible {
  opacity: 1;
}

@media (hover: none) {
  .library-remove {
    opacity: 1;
  }
}

.library-remove:hover {
  background: var(--danger-deep);
}

.thumbs-enter-active,
.thumbs-leave-active {
  transition:
    opacity var(--duration),
    transform var(--duration);
}

.thumbs-enter-from,
.thumbs-leave-to {
  opacity: 0;
  transform: scale(0.9);
}
</style>
