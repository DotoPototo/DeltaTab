import { describeError } from '@/libs/text';
import { HOUR } from '@/libs/time';

interface HttpErrorDetails {
  // A 429, or a 403 with an exhausted quota header.
  rateLimited?: boolean;
  // When a rate limit lifts, if the response said.
  retryAt?: number;
  // Unread, for a caller that needs the error body.
  response?: Response;
}

export class HttpError extends Error {
  readonly status: number;
  readonly url: string;
  readonly rateLimited: boolean;
  readonly retryAt?: number;
  readonly response?: Response;

  constructor(status: number, url: string, { rateLimited = status === 429, retryAt, response }: HttpErrorDetails = {}) {
    super(`HTTP ${status} for ${new URL(url).host}`);
    this.name = 'HttpError';
    this.status = status;
    this.url = url;
    this.rateLimited = rateLimited;
    this.retryAt = retryAt;
    this.response = response;
  }
}

// Capped, so a bogus header can't lock a widget out.
const MAX_BACKOFF = HOUR;

// Retry-After is seconds or an HTTP date; x-ratelimit-reset is seconds from now (Reddit) or an epoch time in seconds (GitHub).
export const retryTime = (headers: Headers, now = Date.now()): number | undefined => {
  const value = (headers.get('retry-after') ?? headers.get('x-ratelimit-reset'))?.trim();
  if (!value) return undefined;
  const seconds = Number(value);
  let at = Date.parse(value);
  if (Number.isFinite(seconds)) at = seconds > 1e9 ? seconds * 1000 : now + seconds * 1000;
  return Number.isFinite(at) && at > now ? Math.min(at, now + MAX_BACKOFF) : undefined;
};

// fetch() itself failed: offline, DNS, or a blocked request.
export class NetworkError extends Error {
  constructor(options?: ErrorOptions) {
    super('Network error', options);
    this.name = 'NetworkError';
  }
}

const DEFAULT_TIMEOUT = 15_000;

export interface RequestOptions extends RequestInit {
  timeout?: number;
}

export const INSECURE = 'Only secure (https://) addresses are supported';

// HTTPS only, even for addresses from an imported backup; redirects are followed, but a response
// that ends on plain HTTP is never read. Cookies are sent only when a caller opts in.
export const request = async (url: string, { timeout = DEFAULT_TIMEOUT, ...init }: RequestOptions = {}): Promise<Response> => {
  if (!url.startsWith('https://')) throw new Error(INSECURE);
  const signal = init.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(timeout)]) : AbortSignal.timeout(timeout);
  const response = await fetch(url, { credentials: 'omit', ...init, signal }).catch((error: unknown) => {
    throw error instanceof TypeError ? new NetworkError({ cause: error }) : error;
  });
  if (response.url && !response.url.startsWith('https://')) throw new Error(INSECURE);
  const { status, headers } = response;
  if (!response.ok) {
    const rateLimited = status === 429 || (status === 403 && headers.get('x-ratelimit-remaining') === '0');
    throw new HttpError(status, url, { rateLimited, retryAt: rateLimited ? retryTime(headers) : undefined, response });
  }
  return response;
};

export const fetchJson = async <T>(url: string, options?: RequestOptions): Promise<T> => (await request(url, options)).json() as Promise<T>;

export const fetchText = async (url: string, options?: RequestOptions): Promise<string> => (await request(url, options)).text();

export const fetchBlob = async (url: string, options?: RequestOptions): Promise<Blob> => (await request(url, options)).blob();

// Fails outright when every request failed (offline, rate limited), so the caller retries soon.
export const settleAll = async <T>(requests: Promise<T>[]): Promise<PromiseSettledResult<T>[]> => {
  const results = await Promise.allSettled(requests);
  const failure = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
  if (failure && results.every((r) => r.status === 'rejected')) throw failure.reason;
  return results;
};

// Set by errors the UI acts on beyond showing their message.
export const errorCode = (error: unknown): string | undefined =>
  error instanceof Error && 'code' in error && typeof error.code === 'string' ? error.code : undefined;

export const errorMessage = (error: unknown): string => {
  if (error instanceof HttpError) {
    if (error.rateLimited) return 'Rate limited, will retry later';
    if (error.status === 401 || error.status === 403) return `Access denied by ${new URL(error.url).host}`;
    if (error.status === 404) return 'Not found';
    return error.message;
  }
  if (error instanceof DOMException && error.name === 'TimeoutError') return 'Request timed out';
  if (error instanceof NetworkError) return error.message;
  return describeError(error);
};
