import { describe, test, expect } from 'bun:test';
import { fetchSummary, type GitHubSummary, type PullRequest } from '@/widgets/github/api';
import { glanceInfo } from '@/widgets/github/glance';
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

describe('glanceInfo', () => {
  const pr = (checks: PullRequest['checks']): PullRequest => ({
    title: 'Fix',
    url: 'https://github.com/a/b/pull/1',
    number: 1,
    repo: 'a/b',
    draft: false,
    updatedAt: 0,
    review: null,
    checks,
  });
  const summary: GitHubSummary = { login: 'me', reviewRequests: [], reviewCount: 2, mine: [pr('FAILURE')], mineMore: false };
  const all = { showMine: true, showReviews: true };

  test('failing CI comes first, then reviews', () => {
    expect(glanceInfo(summary, all)).toMatchObject({ label: 'CI failing', alert: true });
    expect(glanceInfo({ ...summary, mine: [pr('SUCCESS')] }, all)).toMatchObject({ label: '2 reviews', alert: false });
  });

  test('shows only what the widget is set to show', () => {
    expect(glanceInfo(summary, { ...all, showMine: false })).toMatchObject({ label: '2 reviews' });
    expect(glanceInfo({ ...summary, mine: [] }, { ...all, showReviews: false })).toBeUndefined();
    expect(glanceInfo(summary, { showMine: false, showReviews: false })).toBeUndefined();
  });
});
