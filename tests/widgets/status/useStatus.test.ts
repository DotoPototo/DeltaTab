import { describe, test, expect } from 'bun:test';
import { reactive } from 'vue';
import { useStatus } from '@/widgets/status/useStatus';
import { inWidget, settle, stubFetch } from '../../helpers';

const summary = (impact?: string) =>
  Response.json({
    status: { indicator: 'none', description: 'All Systems Operational' },
    incidents: impact ? [{ name: 'Outage', impact, status: 'investigating' }] : [],
  });

describe('useStatus', () => {
  test('each page is checked on its own; the card errs only when every page failed', async () => {
    const down = new Set(['https://down.example.com']);
    stubFetch((url) => (down.has(new URL(url).origin) ? new Response('', { status: 503 }) : summary(url.includes('npm') ? 'major' : undefined)));
    const custom = (name: string) => ({ id: name, name, url: `https://${name}.example.com` });
    const config = reactive({ services: ['npm'], custom: [custom('down')] });
    const { result, stop } = inWidget(config, useStatus);
    await settle(10);

    expect(result.statuses.value.map((s) => [s.name, s.indicator, s.error])).toEqual([
      ['npm', 'major', undefined],
      ['down', 'none', 'HTTP 503 for down.example.com'],
    ]);
    expect(result.degraded.value.map((s) => s.name)).toEqual(['npm']);
    expect(result.unverified.value.map((s) => s.name)).toEqual(['down']);
    expect(result.resource.error).toBeUndefined();

    config.services = [];
    await settle(10);
    expect(result.resource.error).toBe('HTTP 503 for down.example.com');
    stop();
  });
});
