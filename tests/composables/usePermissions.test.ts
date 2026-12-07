import { describe, test, expect } from 'bun:test';
import { effectScope, nextTick, ref } from 'vue';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browserAccess, optionalGrants, originPattern, originsFor, requestPermissions, usePermissions } from '@/composables/usePermissions';
import { revokeConsent } from '@/libs/dataConsent';
import { tick } from '../helpers';

describe('originPattern', () => {
  test('builds a host match pattern', () => {
    expect(originPattern('https://example.com/feed.xml?x=1')).toBe('https://example.com/*');
  });

  test('drops the port, which match patterns cannot carry', () => {
    expect(originPattern('https://example.com:8443/feed')).toBe('https://example.com/*');
  });

  test('never asks for plain http access', () => {
    expect(originPattern('http://localhost:8080/a')).toBeNull();
  });

  test('rejects non-http urls and garbage', () => {
    expect(originPattern('webcal://example.com/cal.ics')).toBeNull();
    expect(originPattern('not a url')).toBeNull();
  });
});

describe('originsFor', () => {
  test('dedupes hosts', () => {
    expect(originsFor(['https://a.com/1', 'https://a.com/2', 'https://b.com'])).toEqual(['https://a.com/*', 'https://b.com/*']);
  });
});

describe('optionalGrants', () => {
  const chrome = {
    permissions: ['storage', 'alarms', 'favicon'],
    optional_permissions: ['history', 'topSites'],
    host_permissions: ['https://www.bing.com/', 'https://www.reddit.com/'],
  };
  const firefox = {
    permissions: ['storage', 'alarms', 'https://www.bing.com/', 'https://www.reddit.com/'],
    optional_permissions: ['history', 'topSites', 'https://*/*'],
  };

  test('lists optional permissions and sites asked for at runtime', () => {
    const granted = {
      permissions: ['storage', 'alarms', 'favicon', 'history'],
      origins: ['https://www.bing.com/*', 'https://www.reddit.com/*', 'https://lobste.rs/*'],
    };
    expect(optionalGrants(granted, chrome)).toEqual([
      { kind: 'permissions', value: 'history' },
      { kind: 'origins', value: 'https://lobste.rs/*' },
    ]);
  });

  test('leaves out what the Firefox manifest requires', () => {
    const granted = { permissions: ['storage', 'topSites'], origins: ['https://www.bing.com/', 'https://www.reddit.com/', 'https://example.com/*'] };
    expect(optionalGrants(granted, firefox)).toEqual([
      { kind: 'permissions', value: 'topSites' },
      { kind: 'origins', value: 'https://example.com/*' },
    ]);
  });

  test('copes with nothing granted', () => {
    expect(optionalGrants({}, chrome)).toEqual([]);
  });
});

const withContains = async (contains: () => Promise<boolean>, run: () => Promise<void>) => {
  const { contains: realContains, onAdded, onRemoved } = fakeBrowser.permissions;
  const listeners = { addListener: () => undefined, removeListener: () => undefined } as unknown as typeof onAdded;
  Object.assign(fakeBrowser.permissions, { contains, onAdded: listeners, onRemoved: listeners });
  try {
    await run();
  } finally {
    Object.assign(fakeBrowser.permissions, { contains: realContains, onAdded, onRemoved });
  }
};

describe('usePermissions', () => {
  test('a failed check reads as not granted instead of pending forever', () =>
    withContains(
      () => Promise.reject(new Error('invalid pattern')),
      async () => {
        const scope = effectScope();
        const { granted } = scope.run(() => usePermissions({ origins: ['https://a.com/*'] }))!;
        await tick();
        expect(granted.value).toBe(false);
        scope.stop();
      }
    ));

  test('an answer for an older spec arriving late never shows as the current one', () => {
    const resolvers: ((granted: boolean) => void)[] = [];
    return withContains(
      () => new Promise<boolean>((resolve) => resolvers.push(resolve)),
      async () => {
        const spec = ref({ origins: ['https://a.com/*'] });
        const scope = effectScope();
        const { granted } = scope.run(() => usePermissions(spec))!;
        spec.value = { origins: ['https://b.com/*'] };
        await nextTick();
        expect(granted.value).toBeNull(); // pending for B
        resolvers[1]!(false); // B: not granted
        resolvers[0]!(true); // A, late: granted
        await tick();
        expect(granted.value).toBe(false);
        scope.stop();
      }
    );
  });
});

describe('data features with sites of their own', () => {
  test('consent to Reddit asks for its API site too, and needs both', async () => {
    const scope = effectScope();
    const { granted } = scope.run(() => usePermissions({ consent: 'reddit' }))!;
    await tick();
    expect(granted.value).toBe(false);
    expect(browserAccess({ consent: 'reddit' }).origins).toEqual(['https://api.reddit.com/*']);
    expect(await requestPermissions({ consent: 'reddit' })).toBe(true);
    await tick();
    expect(granted.value).toBe(true);
    await fakeBrowser.permissions.remove({ origins: ['https://api.reddit.com/*'] });
    await tick();
    expect(granted.value).toBe(false); // site access revoked, consent alone isn't enough
    scope.stop();
    await revokeConsent('reddit');
  });
});
