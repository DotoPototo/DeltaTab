import { describe, test, expect } from 'bun:test';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { hasConsent, ready, requestConsent, revokeConsent } from '@/libs/dataConsent';

// Browsers without built-in data consent, such as Chrome.
describe('data consent', () => {
  test('is per feature', async () => {
    await ready;
    expect(hasConsent('weather')).toBe(false);
    expect(hasConsent()).toBe(true); // a feature that sends nothing needs nothing
    expect(await requestConsent('weather')).toBe(true);
    expect(hasConsent('weather')).toBe(true);
    expect(hasConsent('calendar')).toBe(false);
    expect(hasConsent('github')).toBe(false);
    expect(await requestConsent('calendar')).toBe(true);
    await revokeConsent('weather');
    expect(hasConsent('weather')).toBe(false);
    expect(hasConsent('calendar')).toBe(true); // withdrawing one leaves the other alone
  });

  test('a grant racing a withdrawal never brings the withdrawn consent back', async () => {
    await ready;
    expect(await requestConsent('github')).toBe(true);
    await Promise.all([requestConsent('weather'), revokeConsent('github')]);
    expect(hasConsent('github')).toBe(false);
    expect(hasConsent('weather')).toBe(true);
    await revokeConsent('weather');
  });

  test('withdrawing GitHub sharing purges what was fetched with the token', async () => {
    await ready;
    await requestConsent('github');
    await fakeBrowser.storage.local.set({ 'cache:github:a': {}, 'cache:releases:b': {}, 'cache:weather:c': {} });
    await revokeConsent('github');
    const left = Object.keys(await fakeBrowser.storage.local.get(null));
    expect(left).toContain('cache:weather:c');
    expect(left.filter((key) => /^cache:(github|releases):/.test(key))).toEqual([]);
  });
});

describe('withdrawal', () => {
  test('withdrawing Reddit takes its site access and only its cached posts', async () => {
    await ready;
    await requestConsent('reddit', { permissions: [], origins: ['https://api.reddit.com/*'] });
    expect(await fakeBrowser.permissions.contains({ origins: ['https://api.reddit.com/*'] })).toBe(true);
    await fakeBrowser.storage.local.set({ 'cache:feeds:reddit:a': {}, 'cache:feeds:hn:b': {} });
    await revokeConsent('reddit');
    expect(await fakeBrowser.permissions.contains({ origins: ['https://api.reddit.com/*'] })).toBe(false);
    expect(Object.keys(await fakeBrowser.storage.local.get(null)).filter((k) => k.startsWith('cache:'))).toEqual(['cache:feeds:hn:b']);
  });
});
