import { describe, expect, test } from 'bun:test';
import { computed, createSSRApp, defineComponent, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { provideRowLabel, useRowLabel } from '@/composables/useSettingsRow';

const labelIn = async (row: boolean, own?: string) => {
  let attrs: ReturnType<typeof useRowLabel> | undefined;
  const Control = defineComponent(() => {
    attrs = useRowLabel(() => own);
    return () => null;
  });
  const Row = defineComponent(() => {
    if (row) provideRowLabel(computed(() => ({ 'aria-labelledby': 'title', 'aria-describedby': 'description' })));
    return () => h(Control);
  });
  await renderToString(createSSRApp(Row));
  return attrs!.value;
};

describe('useRowLabel', () => {
  test('names a control after its row', async () => {
    expect(await labelIn(true)).toEqual({ 'aria-labelledby': 'title', 'aria-describedby': 'description' });
  });

  test('a label of its own wins', async () => {
    expect(await labelIn(true, 'Custom')).toEqual({ 'aria-label': 'Custom' });
  });

  test('outside a row it has only its own label', async () => {
    expect(await labelIn(false)).toEqual({ 'aria-label': undefined });
  });
});
