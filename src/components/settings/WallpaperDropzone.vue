<template>
  <div ref="root">
    <!-- Progress isn't a live region: one announcement per image would drown a big import. The toast reports the end. -->
    <div v-if="upload.busy" class="progress">
      <div class="progress-head">
        <span :id="`${uid}-label`">{{ upload.cancelled ? 'Finishing up…' : `Adding ${upload.done} of ${upload.total}` }}</span>
        <AppButton ref="cancelButton" size="sm" variant="ghost" label="Cancel" :aria-disabled="upload.cancelled" @click="cancel" />
      </div>
      <progress class="progress-bar" :value="upload.done" :max="upload.total" :aria-labelledby="`${uid}-label`" />
    </div>
    <label v-else class="dropzone" :class="{ over: dragging }" @dragover="onDragOver" @dragleave="onDragLeave" @drop.prevent="onDrop">
      <input ref="fileInput" type="file" accept="image/*" multiple class="visually-hidden" @change="onPick" />
      <Icon icon="material-symbols:upload-rounded" class="dropzone-icon" />
      <span class="dropzone-text">
        <strong>Add images</strong>
        <span>Drop them here or click to choose. Hundreds at once is fine.</span>
      </span>
    </label>
    <p class="visually-hidden" role="status">{{ upload.busy ? `Adding ${plural(upload.total, 'image')}` : '' }}</p>
  </div>
</template>

<script setup lang="ts">
import { nextTick, ref, useId, useTemplateRef, watch } from 'vue';
import AppButton from '@/components/base/AppButton.vue';
import Icon from '@/components/base/AppIcon.vue';
import { useWallpaperUpload } from '@/composables/useWallpaperUpload';
import { plural } from '@/libs/text';

const { state: upload, upload: addFiles, cancel } = useWallpaperUpload();
const dragging = ref(false);
const uid = useId();
const root = useTemplateRef('root');
const cancelButton = useTemplateRef<{ $el: HTMLElement }>('cancelButton');
const fileInput = useTemplateRef('fileInput');

// The control holding focus is swapped out as an import starts and ends; focus moves to its replacement.
watch(
  () => upload.busy,
  async (busy) => {
    if (!root.value?.contains(document.activeElement)) return;
    await nextTick();
    (busy ? cancelButton.value?.$el : fileInput.value)?.focus();
  }
);

// Only files are ours: dragged text and links keep the browser's behaviour.
const onDragOver = (event: DragEvent) => {
  if (!event.dataTransfer?.types.includes('Files')) return;
  event.preventDefault();
  dragging.value = true;
};

// Leaving the dropzone for one of its own children isn't leaving it.
const onDragLeave = (event: DragEvent) => {
  if (!(event.currentTarget as Node).contains(event.relatedTarget as Node | null)) dragging.value = false;
};

const onDrop = (event: DragEvent) => {
  dragging.value = false;
  if (event.dataTransfer?.files.length) addFiles(event.dataTransfer.files);
};

const onPick = (event: Event) => {
  const input = event.target as HTMLInputElement;
  if (input.files?.length) addFiles([...input.files]);
  input.value = '';
};
</script>

<style scoped>
.dropzone {
  /* Anchors the hidden file input: placed against the dialog, focusing it would scroll the whole dialog. */
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 0.9rem 1rem;
  border-radius: var(--radius-lg);
  border: 1.5px dashed var(--border-strong);
  cursor: pointer;
  transition:
    border-color var(--duration-fast),
    background var(--duration-fast);
}

.dropzone:hover,
.dropzone.over {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.dropzone:has(input:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}

.progress {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding: 0.75rem 1rem;
  border-radius: var(--radius-lg);
  border: 1px solid var(--border);
}

.progress-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: var(--text-sm);
}

.progress-bar {
  width: 100%;
  height: 6px;
  appearance: none;
  border: none;
  border-radius: 999px;
  background: var(--border-strong);
  overflow: hidden;
}

.progress-bar::-webkit-progress-bar {
  background: transparent;
}

.progress-bar::-webkit-progress-value {
  border-radius: inherit;
  background: var(--accent);
  transition: width var(--duration) var(--ease-out);
}

.progress-bar::-moz-progress-bar {
  border-radius: inherit;
  background: var(--accent);
}

.dropzone-icon {
  flex-shrink: 0;
  font-size: 1.5rem;
  color: var(--accent);
}

.dropzone-text {
  display: flex;
  flex-direction: column;
  gap: 0.1rem;
  font-size: var(--text-xs);
  color: var(--text-muted);
}

.dropzone-text strong {
  font-size: var(--text-sm);
  color: var(--text);
}
</style>
