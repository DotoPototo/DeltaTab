import { describe, test, expect } from 'bun:test';
import { fetchSummary } from '@/widgets/github/api';
import { stubFetch } from '../../helpers';

describe('fetchSummary', () => {
  test('stops before the next request once consent is withdrawn mid-fetch', async () => {
    const sent: string[] = [];
    let allowed = true;
    stubFetch(async (url: string) => {
      sent.push(url);
      allowed = false; // the user withdraws GitHub sharing while this request is in flight
      return Response.json({
        data: { viewer: { login: 'me', pullRequests: { nodes: [] } }, reviews: { issueCount: 0, nodes: [] } },
      });
    });
    await expect(fetchSummary('token', () => allowed)).rejects.toThrow('GitHub sharing is off');
    expect(sent).toEqual(['https://api.github.com/graphql']);
  });

  test('keeps the pull requests when notifications fail', async () => {
    stubFetch(async (url: string) =>
      url.endsWith('/graphql')
        ? Response.json({ data: { viewer: { login: 'me', pullRequests: { nodes: [] } }, reviews: { issueCount: 3, nodes: [] } } })
        : new Response(null, { status: 503 })
    );
    expect(await fetchSummary('token', () => true)).toMatchObject({ login: 'me', reviewCount: 3, notifications: undefined });
  });

  test('skips pull requests hidden by SAML SSO', async () => {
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
    stubFetch(async (url: string) =>
      url.endsWith('/graphql')
        ? Response.json({ data: { viewer: { login: 'me', pullRequests: { nodes: [null, pr] } }, reviews: { issueCount: 2, nodes: [null, pr] } } })
        : Response.json([])
    );
    const summary = await fetchSummary('token', () => true);
    expect(summary.mine.map((p) => p.url)).toEqual([pr.url]);
    expect(summary.reviewRequests.map((p) => p.url)).toEqual([pr.url]);
  });

  test('reports a response without the viewer as an error', async () => {
    stubFetch(async () => Response.json({ data: { reviews: { issueCount: 0, nodes: [] } } }));
    await expect(fetchSummary('token', () => true)).rejects.toThrow('GitHub returned no data');
  });
});
