import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue';

export interface RowLabel {
  'aria-labelledby': string;
  'aria-describedby'?: string;
}

const SETTINGS_ROW: InjectionKey<ComputedRef<RowLabel>> = Symbol('settings-row');

export const provideRowLabel = (label: ComputedRef<RowLabel>) => provide(SETTINGS_ROW, label);

// A control inside a settings row is named by the row's title and described by its description, unless it's given a label.
export const useRowLabel = (label: () => string | undefined) => {
  const row = inject(SETTINGS_ROW, undefined);
  return computed(() => {
    const own = label();
    return own || !row ? { 'aria-label': own } : row.value;
  });
};
