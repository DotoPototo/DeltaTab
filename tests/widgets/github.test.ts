import { describe, test, expect } from 'bun:test';
import { fetchSummary } from '@/widgets/github/api';

describe('fetchSummary', () => {
  test('stops before the next request once consent is withdrawn mid-fetch', async () => {
    const original = globalThis.fetch;
    const sent: string[] = [];
    let allowed = true;
    globalThis.fetch = (async (url: string) => {
      sent.push(url);
      allowed = false; // the user withdraws GitHub sharing while this request is in flight
      return Response.json({
        data: { viewer: { login: 'me', pullRequests: { nodes: [] } }, reviews: { issueCount: 0, nodes: [] } },
      });
    }) as unknown as typeof fetch;
    try {
      await expect(fetchSummary('token', () => allowed)).rejects.toThrow('GitHub sharing is off');
      expect(sent).toEqual(['https://api.github.com/graphql']);
    } finally {
      globalThis.fetch = original;
    }
  });

  test('keeps the pull requests when notifications fail', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async (url: string) =>
      url.endsWith('/graphql')
        ? Response.json({ data: { viewer: { login: 'me', pullRequests: { nodes: [] } }, reviews: { issueCount: 3, nodes: [] } } })
        : new Response(null, { status: 503 })) as unknown as typeof fetch;
    try {
      expect(await fetchSummary('token', () => true)).toMatchObject({ login: 'me', reviewCount: 3, notifications: undefined });
    } finally {
      globalThis.fetch = original;
    }
  });

  test('skips pull requests hidden by SAML SSO', async () => {
    const original = globalThis.fetch;
    const pr = {
      title: 'Fix it',
      url: 'https://github.com/a/b/pull/1',
      number: 1,
      isDraft: false,
      updatedAt: '2026-10-01T00:00:00Z',
      reviewDecision: null,
      repository: { nameWithOwner: 'a/b' },
      author: { login: 'me' },
      commits: { nodes: [] },
    };
    globalThis.fetch = (async (url: string) =>
      url.endsWith('/graphql')
        ? Response.json({ data: { viewer: { login: 'me', pullRequests: { nodes: [null, pr] } }, reviews: { issueCount: 2, nodes: [null, pr] } } })
        : Response.json([])) as unknown as typeof fetch;
    try {
      const summary = await fetchSummary('token', () => true);
      expect(summary.mine.map((p) => p.url)).toEqual([pr.url]);
      expect(summary.reviewRequests.map((p) => p.url)).toEqual([pr.url]);
    } finally {
      globalThis.fetch = original;
    }
  });

  test('reports a response without the viewer as an error', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () => Response.json({ data: { reviews: { issueCount: 0, nodes: [] } } })) as unknown as typeof fetch;
    try {
      await expect(fetchSummary('token', () => true)).rejects.toThrow('GitHub returned no data');
    } finally {
      globalThis.fetch = original;
    }
  });
});
