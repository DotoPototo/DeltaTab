export const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const describeError = (error: unknown) => (error instanceof Error ? error.message : String(error));

export const joinList = (items: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(items);

export const plural = (count: number, word: string, pluralWord = `${word}s`) => `${count} ${count === 1 ? word : pluralWord}`;

export const hostname = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

export const safeHref = (url?: string) => {
  try {
    return url && ['http:', 'https:'].includes(new URL(url).protocol) ? url : undefined;
  } catch {
    return undefined;
  }
};

// A typed web address: "example.com" means https://, and http:// is upgraded unless `keepHttp`
// (sites that are only ever fetched securely). Throws on anything that isn't an http(s) address.
export const toHttpsUrl = (input: string, { keepHttp = false } = {}): URL => {
  const text = keepHttp ? input.trim() : input.trim().replace(/^http:\/\//i, 'https://');
  try {
    const url = new URL(/^[a-z][\w+.-]*:\/\//i.test(text) ? text : `https://${text}`);
    if (['http:', 'https:'].includes(url.protocol)) return url;
  } catch {
    // Reported below.
  }
  throw new Error('That isn’t a web address');
};

export const siteName = (url: string) => {
  const name = hostname(url).split('.')[0] || url;
  return name.charAt(0).toUpperCase() + name.slice(1);
};

export const formatBytes = (bytes: number) => (bytes < 1024 ** 2 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 ** 2).toFixed(1)} MB`);
