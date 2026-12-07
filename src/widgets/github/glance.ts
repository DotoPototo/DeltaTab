import { plural } from '@/libs/text';
import type { GitHubSummary } from './api';
import type { GitHubConfig } from './index';

export interface GlanceInfo {
  label: string;
  detail: string;
  href: string;
  alert: boolean;
}

// Only what the widget itself is set to show.
export const glanceInfo = (summary: GitHubSummary, { showMine, showReviews }: GitHubConfig): GlanceInfo | undefined => {
  const failing = showMine ? summary.mine.filter((pr) => pr.checks === 'FAILURE' || pr.checks === 'ERROR') : [];
  if (failing.length) {
    return { label: 'CI failing', detail: failing.length === 1 ? failing[0]!.title : `${failing.length} of your PRs`, href: failing[0]!.url, alert: true };
  }
  if (showReviews && summary.reviewCount) {
    return { label: plural(summary.reviewCount, 'review'), detail: 'waiting on you', href: 'https://github.com/pulls/review-requested', alert: false };
  }
  return undefined;
};
