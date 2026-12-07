import { fakeBrowser } from 'wxt/testing/fake-browser';
import { SAMPLE_HISTORY, SAMPLE_TOP_SITES } from './fixtures';

// The extension APIs must be faked before the app is imported. `?reset` starts clean: no storage, boot cache or wallpapers.

const STORAGE_KEY = 'preview:storage';
if (new URLSearchParams(location.search).has('reset')) {
  localStorage.clear();
  const deleteDatabase = (name: string) =>
    new Promise((resolve) => Object.assign(indexedDB.deleteDatabase(name), { onsuccess: resolve, onerror: resolve, onblocked: resolve }));
  await Promise.all((await indexedDB.databases()).flatMap(({ name }) => (name ? [deleteDatabase(name)] : [])));
}

await fakeBrowser.storage.local.set(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}'));
fakeBrowser.storage.onChanged.addListener(async () => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(await fakeBrowser.storage.local.get(null)));
});

const noopEvent = () => ({ addListener() {}, removeListener() {} });

// Every request is granted, as if always allowed. Kept like storage, so Data & Privacy can list and revoke them.
interface Access {
  permissions?: string[];
  origins?: string[];
}
type AccessListener = (access: Access) => void;
const PERMISSIONS_KEY = 'preview:permissions';
const granted: Required<Access> = JSON.parse(localStorage.getItem(PERMISSIONS_KEY) ?? 'null') ?? { permissions: ['history', 'topSites'], origins: [] };
const listenerSet = () => {
  const listeners = new Set<AccessListener>();
  const event = { addListener: (l: AccessListener) => listeners.add(l), removeListener: (l: AccessListener) => listeners.delete(l) };
  return { event, fire: (access: Access) => listeners.forEach((l) => l(access)) };
};
const [added, removed] = [listenerSet(), listenerSet()];
const change = (access: Access, grant: boolean, listeners: typeof added) => {
  for (const key of ['permissions', 'origins'] as const) {
    const wanted = access[key] ?? [];
    granted[key] = [...granted[key].filter((value) => !wanted.includes(value)), ...(grant ? wanted : [])];
  }
  localStorage.setItem(PERMISSIONS_KEY, JSON.stringify(granted));
  listeners.fire(access);
  return true;
};

Object.assign(fakeBrowser.permissions, {
  contains: async ({ permissions = [], origins = [] }: Access) =>
    permissions.every((p) => granted.permissions.includes(p)) && origins.every((o) => granted.origins.includes(o)),
  getAll: async () => structuredClone(granted),
  request: async (access: Access) => change(access, true, added),
  remove: async (access: Access) => change(access, false, removed),
  onAdded: added.event,
  onRemoved: removed.event,
});
Object.assign(fakeBrowser.runtime, {
  getManifest: () => ({
    version: 'preview',
    optional_permissions: ['history', 'topSites'],
    host_permissions: ['https://www.bing.com/', 'https://www.reddit.com/'],
  }),
});
Object.assign(fakeBrowser, {
  history: { search: async () => SAMPLE_HISTORY, onVisited: noopEvent(), onVisitRemoved: noopEvent() },
  topSites: { get: async () => SAMPLE_TOP_SITES },
});
Object.assign(globalThis, { chrome: fakeBrowser, browser: fakeBrowser });

await import('@/entrypoints/newtab/main');
