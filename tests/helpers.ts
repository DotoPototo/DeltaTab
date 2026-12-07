import { spyOn } from 'bun:test';
import { createApp, effectScope } from 'vue';
import { WIDGET_CONTEXT } from '@/widgets/context';
import type { AnyWidgetDefinition } from '@/widgets/types';

export const tick = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// For work that hops through storage, locks and watchers several times.
export const settle = async (ticks = 5) => {
  for (let i = 0; i < ticks; i++) await tick();
};

// Restored after each test (tests/setup.ts).
export const stubFetch = (handler: (url: string, init: RequestInit) => Response | Promise<Response>) =>
  spyOn(globalThis, 'fetch').mockImplementation((async (input: RequestInfo | URL, init?: RequestInit) => handler(String(input), init ?? {})) as typeof fetch);

// Runs a widget composable as a widget frame would, with `config` as its instance's config.
export const inWidget = <T>(config: Record<string, unknown>, composable: () => T) => {
  const app = createApp({});
  app.provide(WIDGET_CONTEXT, { instance: { id: 'test', type: 'test', glance: false, config }, definition: {} as AnyWidgetDefinition, openSettings: () => {} });
  const scope = effectScope();
  const result = app.runWithContext(() => scope.run(composable)!);
  return { result, stop: () => scope.stop() };
};
