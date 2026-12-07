// Test preload (bunfig.toml): browser globals that Bun doesn't provide.

const createLocalStorage = () => {
  const store = new Map<string, string>();
  return {
    getItem: (key: string): string | null => store.get(key) ?? null,
    setItem: (key: string, value: string): void => {
      store.set(key, value);
    },
    removeItem: (key: string): void => {
      store.delete(key);
    },
    clear: (): void => {
      store.clear();
    },
    get length(): number {
      return store.size;
    },
    key: (i: number): string | null => Array.from(store.keys())[i] ?? null,
  };
};

if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: createLocalStorage(),
    writable: true,
    configurable: true,
  });
}

// Must exist before wxt/browser is evaluated: it captures globalThis.chrome at import time.
const { fakeBrowser } = await import('wxt/testing/fake-browser');
Object.assign(globalThis, { chrome: fakeBrowser, browser: fakeBrowser });

const { Window } = await import('happy-dom');
const window = new Window();
Object.assign(globalThis, { DOMParser: window.DOMParser });
if (typeof document === 'undefined') Object.assign(globalThis, { document: window.document });

if (typeof navigator !== 'undefined' && !navigator.locks) {
  const tails = new Map<string, Promise<unknown>>();
  const held = new Set<string>();
  const request = (name: string, ...args: unknown[]) => {
    const run = args.at(-1) as (lock: { name: string } | null) => unknown;
    const options = (args.length > 1 ? args[0] : {}) as { ifAvailable?: boolean };
    if (options.ifAvailable && held.has(name)) return Promise.resolve(run(null));
    const result = (tails.get(name) ?? Promise.resolve()).then(async () => {
      held.add(name);
      try {
        return await run({ name });
      } finally {
        held.delete(name);
      }
    });
    tails.set(
      name,
      result.catch(() => undefined)
    );
    return result;
  };
  Object.defineProperty(navigator, 'locks', { value: { request }, configurable: true });
}

// Optional permissions: granted on request unless a test says otherwise; nothing granted at the start of each test.
const granted = { permissions: new Set<string>(), origins: new Set<string>() };
type Request = { permissions?: string[]; origins?: string[] };
const permissionEvents = { added: new Set<(p: Request) => void>(), removed: new Set<(p: Request) => void>() };
const event = (listeners: Set<(p: Request) => void>) => ({
  addListener: (fn: (p: Request) => void) => listeners.add(fn),
  removeListener: (fn: (p: Request) => void) => listeners.delete(fn),
  hasListener: (fn: (p: Request) => void) => listeners.has(fn),
});
const holds = ({ permissions = [], origins = [] }: Request) =>
  permissions.every((p) => granted.permissions.has(p)) && origins.every((o) => granted.origins.has(o));
const change = (request: Request, add: boolean) => {
  for (const kind of ['permissions', 'origins'] as const) for (const value of request[kind] ?? []) granted[kind][add ? 'add' : 'delete'](value);
  for (const fn of permissionEvents[add ? 'added' : 'removed']) fn(request);
};
Object.assign(fakeBrowser.permissions, {
  contains: async (request: Request) => holds(request),
  request: async (request: Request) => (change(request, true), true),
  remove: async (request: Request) => (change(request, false), true),
  getAll: async () => ({ permissions: [...granted.permissions], origins: [...granted.origins] }),
  onAdded: event(permissionEvents.added),
  onRemoved: event(permissionEvents.removed),
});

// Each test starts as a fresh page would: empty storage, and no stores loaded or registered.
const { afterEach, beforeEach, mock } = await import('bun:test');
const { createPinia, setActivePinia } = await import('pinia');
const { resetPersistence } = await import('@/libs/persist');
beforeEach(() => {
  fakeBrowser.reset();
  granted.permissions.clear();
  granted.origins.clear();
  resetPersistence();
  setActivePinia(createPinia());
});
afterEach(() => mock.restore());
