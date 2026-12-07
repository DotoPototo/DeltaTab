import { isRecord } from '@/libs/guards';
import { HttpError, request } from '@/libs/http';
import type { FeedItem } from './sources';

// Reddit stopped serving signed-out readers in 2026, so it's read with the user's own reddit.com
// sign-in, sent only once they've allowed it.

export const REDDIT = 'https://www.reddit.com';
export const REDDIT_SIGN_IN = `${REDDIT}/login`;
// www.reddit.com refuses an extension's listing requests even signed in; its API host serves them to the same session.
export const REDDIT_API = 'https://api.reddit.com';

interface Listing {
  data: {
    children: {
      data: {
        id: string;
        title: string;
        permalink: string;
        url: string;
        is_self: boolean;
        stickied: boolean;
        score: number;
        num_comments: number;
        created_utc: number;
        subreddit_name_prefixed: string;
      };
    }[];
  };
}

export type RedditProblem = 'signedOut' | 'refused';

export class RedditError extends Error {
  readonly code: RedditProblem;

  constructor(code: RedditProblem, message: string) {
    super(message);
    this.name = 'RedditError';
    this.code = code;
  }
}

const SUBREDDIT = /^[A-Za-z0-9_]{2,21}$/;

const decode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

// "rust", "r/rust golang", "rust+golang" or a pasted reddit.com link. Names are case-insensitive, so lowercased.
export const parseSubreddits = (input: string): string[] => {
  const link = /^(?:https?:\/\/)?(?:[\w-]+\.)?reddit\.com\/r\/([^/?#]+)/i.exec(input.trim());
  const subs = (link ? decode(link[1]!) : input)
    .split(/[\s+,]+/)
    .map((sub) => sub.replace(/^\/?r\//i, '').toLowerCase())
    .filter(Boolean);
  const invalid = subs.find((sub) => !SUBREDDIT.test(sub));
  if (invalid) throw new Error(`“${invalid}” isn’t a subreddit name`);
  if (!subs.length) throw new Error('Enter a subreddit');
  return [...new Set(subs)];
};

// A stored source's value in its canonical form, or undefined if it can't be one.
export const normaliseSubreddits = (value: string) => {
  try {
    return parseSubreddits(value).join('+');
  } catch {
    return undefined;
  }
};

export const subredditUrl = (value: string) => `${REDDIT}/r/${value}`;

const signedIn = (path: string, signal?: AbortSignal) => request(`${REDDIT_API}${path}`, { credentials: 'include', signal });

// A sign-in page or Reddit's block page arrives as HTML, sometimes with a 200.
const isJson = (response: Response) =>
  !!response.headers.get('content-type')?.includes('json') && !new URL(response.url || REDDIT_API).pathname.startsWith('/login');

type Identity = 'signedIn' | 'signedOut' | 'unknown';

// Only an answer Reddit actually gave counts as signed out: a refused check says nothing either way.
const checkIdentity = async (): Promise<Identity> => {
  try {
    const response = await signedIn('/api/me.json');
    const body: unknown = isJson(response) ? await response.json() : undefined;
    if (!isRecord(body)) return 'unknown';
    return isRecord(body.data) && typeof body.data.name === 'string' ? 'signedIn' : 'signedOut';
  } catch {
    return 'unknown';
  }
};

// Several Reddit sources failing together share one check.
let identity: Promise<Identity> | undefined;
const whoAmI = () => (identity ??= checkIdentity().finally(() => (identity = undefined)));

const refusal = async (signal?: AbortSignal) => {
  // Withdrawn while the listing failed: no sign-in check either.
  signal?.throwIfAborted();
  const who = await whoAmI();
  if (who === 'signedOut') return new RedditError('signedOut', 'Sign in to reddit.com in this browser to see these posts');
  return new RedditError(
    'refused',
    who === 'signedIn' ? 'Reddit refused the request, though you’re signed in' : 'Reddit refused the request. Are you signed in to reddit.com in this browser?'
  );
};

// A subreddit Reddit says can't be read is the source's problem, not the sign-in's.
const subredditProblem = async (error: HttpError, subs: string[]) => {
  const body: unknown = await error.response?.json().catch(() => undefined);
  const reason = isRecord(body) && typeof body.reason === 'string' ? body.reason.replace(/_/g, ' ') : undefined;
  if (!reason) return undefined;
  return new Error(subs.length === 1 ? `r/${subs[0]} is ${reason}` : `One of these subreddits is ${reason}`);
};

const readListing = async (subs: string[], limit: number, signal?: AbortSignal): Promise<Listing> => {
  let response: Response;
  try {
    // A few extra make up for the stickied posts that are dropped.
    response = await signedIn(`/r/${subs.map(encodeURIComponent).join('+')}/hot?limit=${limit + 5}&raw_json=1`, signal);
  } catch (error) {
    if (!(error instanceof HttpError) || error.rateLimited || (error.status !== 401 && error.status !== 403)) throw error;
    throw (await subredditProblem(error, subs)) ?? (await refusal(signal));
  }
  if (!isJson(response)) throw await refusal(signal);
  const listing: unknown = await response.json();
  if (!isRecord(listing) || !isRecord(listing.data) || !Array.isArray(listing.data.children)) throw new Error('Reddit sent something other than posts');
  return listing as unknown as Listing;
};

// Crossposts and galleries can carry a site-relative link.
const absolute = (url: string, fallback: string) => {
  try {
    return new URL(url, REDDIT).toString();
  } catch {
    return fallback;
  }
};

export const fetchReddit = async (value: string, limit: number, signal?: AbortSignal): Promise<Omit<FeedItem, 'source'>[]> => {
  const subs = value.split(/[\s+,]+/).filter(Boolean);
  if (!subs.length) throw new Error('No subreddits to read');
  const { data } = await readListing(subs, limit, signal);
  return data.children
    .map((c) => c.data)
    .filter((post) => !post.stickied)
    .map((post) => ({
      id: `reddit:${post.id}`,
      title: post.title,
      url: post.is_self ? `${REDDIT}${post.permalink}` : absolute(post.url, `${REDDIT}${post.permalink}`),
      discussionUrl: `${REDDIT}${post.permalink}`,
      score: post.score,
      comments: post.num_comments,
      time: post.created_utc * 1000,
      tag: post.subreddit_name_prefixed,
    }));
};
