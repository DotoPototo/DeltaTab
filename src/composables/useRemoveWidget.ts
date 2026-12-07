import { useToast } from '@/composables/useToast';
import { useDashboardStore, type SlotRef } from '@/stores/dashboard';
import { widgetName } from '@/widgets';
import type { WidgetInstance } from '@/widgets/types';

export const useRemoveWidget = () => {
  const dashboard = useDashboardStore();
  const toast = useToast();
  return (slot: SlotRef, instance: WidgetInstance) =>
    toast.add({ summary: `${widgetName(instance)} removed`, action: { label: 'Undo', run: dashboard.clear(slot) } });
};
