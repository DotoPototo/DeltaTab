import { spyOn } from 'bun:test';

export const tick = (ms = 0) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// For work that hops through storage, locks and watchers several times.
export const settle = async (ticks = 5) => {
  for (let i = 0; i < ticks; i++) await tick();
};

// Restored after each test (tests/setup.ts).
export const stubFetch = (handler: (url: string, init: RequestInit) => Response | Promise<Response>) =>
  spyOn(globalThis, 'fetch').mockImplementation((async (input: RequestInfo | URL, init?: RequestInit) => handler(String(input), init ?? {})) as typeof fetch);
