import { describe, test, expect } from 'bun:test';
import type { GitHubSummary, PullRequest } from '@/widgets/github/api';
import { glanceInfo } from '@/widgets/github/glance';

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
