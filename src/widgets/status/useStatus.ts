import { computed } from 'vue';
import { useResources } from '@/composables/useResource';
import { MINUTE } from '@/libs/time';
import { useWidgetConfig } from '@/widgets/context';
import type { StatusConfig } from './index';
import { PRESETS, fetchStatus, pageKey, severity, type ServiceStatus } from './services';

export const useStatus = () => {
  const config = useWidgetConfig<StatusConfig>();
  const services = computed(() => [...PRESETS.filter((p) => config.value.services.includes(p.id)), ...config.value.custom]);

  // Cached per page, so adding a service fetches only that one.
  const resource = useResources(
    () => services.value.map((s) => pageKey(s.url)),
    (page) => ({ key: `status:${page}`, fetcher: () => fetchStatus(page), ttl: 3 * MINUTE })
  );

  // Joined onto today's config, as names and ids may have changed since caching.
  const statuses = computed(() => {
    const pages = new Map(resource.list.map(({ item, resource: r }) => [item, r]));
    return services.value
      .flatMap((service): ServiceStatus[] => {
        const page = pages.get(pageKey(service.url));
        if (!page?.updatedAt && !page?.error) return [];
        return [{ indicator: 'none', description: '', incidents: [], ...page.data, ...service, error: page.error, checkedAt: page.updatedAt }];
      })
      .sort((a, b) => severity(b.indicator) - severity(a.indicator) || a.name.localeCompare(b.name));
  });
  const degraded = computed(() => statuses.value.filter((s) => s.indicator !== 'none'));
  const unverified = computed(() => statuses.value.filter((s) => s.error));

  return { services, resource, statuses, degraded, unverified };
};
