import { hashKey } from '@/libs/cache';
import { fetchJson, fetchText, type RequestOptions } from '@/libs/http';
import { sourceKey, type FeedKind, type FeedSource } from './index';
import { parseFeed } from './parser';
import { fetchReddit } from './reddit';

export interface FeedItem {
  id: string;
  source: string;
  title: string;
  url: string;
  discussionUrl?: string;
  score?: number;
  comments?: number;
  time?: number;
  tag?: string;
}

interface HnResponse {
  hits: { objectID: string; title: string; url: string | null; points: number; num_comments: number; created_at_i: number }[];
}

type LobstersResponse = {
  short_id: string;
  title: string;
  url: string;
  comments_url: string;
  score: number;
  comment_count: number;
  created_at: string;
  tags: string[];
}[];

const withCookies = (send = false): RequestOptions => (send ? { credentials: 'include' } : {});

const hnItem = (id: string) => `https://news.ycombinator.com/item?id=${id}`;

type Fetcher = (source: FeedSource, limit: number, signal?: AbortSignal) => Promise<Omit<FeedItem, 'source'>[]>;

const FETCHERS: Record<FeedKind, Fetcher> = {
  async hn({ value }, limit, signal) {
    const { hits } = await fetchJson<HnResponse>(`https://hn.algolia.com/api/v1/search?tags=${encodeURIComponent(value)}&hitsPerPage=${limit}`, { signal });
    return hits.map((hit) => ({
      id: `hn:${hit.objectID}`,
      title: hit.title,
      url: hit.url || hnItem(hit.objectID),
      discussionUrl: hnItem(hit.objectID),
      score: hit.points,
      comments: hit.num_comments,
      time: hit.created_at_i * 1000,
    }));
  },

  reddit: ({ value }, limit, signal) => fetchReddit(value, limit, signal),

  async lobsters({ value }, _, signal) {
    const stories = await fetchJson<LobstersResponse>(`https://lobste.rs/${value === 'newest' ? 'newest' : 'hottest'}.json`, { signal });
    return stories.map((story) => ({
      id: `lobsters:${story.short_id}`,
      title: story.title,
      url: story.url || story.comments_url,
      discussionUrl: story.comments_url,
      score: story.score,
      comments: story.comment_count,
      time: Date.parse(story.created_at),
      tag: story.tags.slice(0, 2).join(' · '),
    }));
  },

  async rss({ value, sendCookies }, _, signal) {
    const feed = parseFeed(await fetchText(value, { ...withCookies(sendCookies), signal }), value);
    // GUIDs are only unique within a feed ("1", "2"…), so they're namespaced by it.
    const feedId = hashKey(value);
    return feed.items.map((item) => ({ id: `rss:${feedId}:${item.id}`, title: item.title, url: item.url, discussionUrl: item.commentsUrl, time: item.time }));
  },
};

export const fetchSource = async (source: FeedSource, limit: number, signal?: AbortSignal): Promise<FeedItem[]> =>
  (await FETCHERS[source.kind](source, limit, signal)).slice(0, limit).map((item) => ({ ...item, source: sourceKey(source) }));

export const feedTitle = async (url: string, sendCookies?: boolean) => parseFeed(await fetchText(url, withCookies(sendCookies)), url).title;
