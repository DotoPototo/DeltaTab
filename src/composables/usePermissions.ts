import { computed, onScopeDispose, ref, shallowRef, toValue, watch, type MaybeRefOrGetter } from 'vue';
import { browser } from 'wxt/browser';
import { DATA_FEATURES, hasConsent, requestConsent, type DataFeature } from '@/libs/dataConsent';

// Browsers only allow `request()` during a user gesture, so call it from a click.

export interface PermissionSpec {
  permissions?: string[];
  origins?: string[];
  consent?: DataFeature;
}

export const originPattern = (url: string): string | null => {
  try {
    const { protocol, hostname } = new URL(url);
    return protocol === 'https:' ? `${protocol}//${hostname}/*` : null;
  } catch {
    return null;
  }
};

export const originsFor = (urls: string[]): string[] => [...new Set(urls.map(originPattern).filter((o): o is string => !!o))];

type BrowserPermissions = Parameters<typeof browser.permissions.request>[0];

// What the browser must grant, including the sites a data feature sends to.
export const browserAccess = (spec: PermissionSpec) =>
  ({
    permissions: spec.permissions ?? [],
    origins: [...new Set([...(spec.origins ?? []), ...((spec.consent && DATA_FEATURES[spec.consent].origins) || [])])],
  }) as BrowserPermissions & { permissions: string[]; origins: string[] };

const needsBrowser = (spec: PermissionSpec) => {
  const { permissions, origins } = browserAccess(spec);
  return !!(permissions.length || origins.length);
};

export const asksAnything = (spec: PermissionSpec) => !!spec.consent || needsBrowser(spec);

const hasBrowserPermissions = async (spec: PermissionSpec): Promise<boolean> =>
  !needsBrowser(spec) || browser.permissions.contains(browserAccess(spec)).catch(() => false);

export const requestPermissions = (spec: PermissionSpec): Promise<boolean> => {
  if (spec.consent) return requestConsent(spec.consent, browserAccess(spec));
  return needsBrowser(spec) ? browser.permissions.request(browserAccess(spec)) : Promise.resolve(true);
};

// An async check that lands after a newer check or a request is discarded.
export const usePermissions = (spec: MaybeRefOrGetter<PermissionSpec>) => {
  const browserGranted = ref<boolean | null>(null);
  let generation = 0;
  const check = async () => {
    const mine = ++generation;
    const result = await hasBrowserPermissions(toValue(spec));
    if (mine === generation) browserGranted.value = result;
  };
  watch(
    () => JSON.stringify(toValue(spec)),
    () => {
      browserGranted.value = null; // pending until this spec's answer arrives
      check();
    },
    { immediate: true }
  );
  browser.permissions.onAdded.addListener(check);
  browser.permissions.onRemoved.addListener(check);
  onScopeDispose(() => {
    generation++; // any check still in flight lands nowhere
    browser.permissions.onAdded.removeListener(check);
    browser.permissions.onRemoved.removeListener(check);
  });

  const granted = computed(() => (browserGranted.value === null ? null : browserGranted.value && hasConsent(toValue(spec).consent)));

  return {
    granted,
    request: async () => {
      const mine = ++generation;
      const result = await requestPermissions(toValue(spec));
      const now = await hasBrowserPermissions(toValue(spec));
      if (mine === generation) browserGranted.value = now;
      return result;
    },
  };
};

export interface Grant {
  kind: 'permissions' | 'origins';
  value: string;
}

interface ManifestPermissions {
  permissions?: string[];
  optional_permissions?: string[];
  host_permissions?: string[];
}

const hostOf = (pattern: string) => /^[\w*-]+:\/\/([^/]*)/.exec(pattern)?.[1];

// Only what was asked for at runtime can be revoked: the manifest's required access stays.
export const optionalGrants = (granted: { permissions?: string[]; origins?: string[] }, manifest: ManifestPermissions): Grant[] => {
  const optional = new Set(manifest.optional_permissions);
  const requiredHosts = new Set([...(manifest.permissions ?? []), ...(manifest.host_permissions ?? [])].map(hostOf));
  return [
    ...(granted.permissions ?? []).filter((p) => optional.has(p)).map((value) => ({ kind: 'permissions' as const, value })),
    ...(granted.origins ?? []).filter((o) => !requiredHosts.has(hostOf(o))).map((value) => ({ kind: 'origins' as const, value })),
  ];
};

export const useGrantedPermissions = () => {
  const grants = shallowRef<Grant[]>();
  const load = async () => {
    try {
      grants.value = optionalGrants(await browser.permissions.getAll(), browser.runtime.getManifest() as ManifestPermissions);
    } catch {
      grants.value = undefined;
    }
  };
  load();
  browser.permissions.onAdded.addListener(load);
  browser.permissions.onRemoved.addListener(load);
  onScopeDispose(() => {
    browser.permissions.onAdded.removeListener(load);
    browser.permissions.onRemoved.removeListener(load);
  });

  const revoke = async (grant: Grant) => {
    await browser.permissions.remove(browserAccess({ [grant.kind]: [grant.value] }));
    await load();
  };

  return { grants, revoke };
};
