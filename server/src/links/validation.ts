export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export const validSlug = (slug: string) =>
  /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(slug);

export function parseLink(body: unknown, now = Date.now()) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Invalid request body.');
  }

  const { url, slug, expiresAt, utm } = body as Record<string, unknown>;

  let destination: URL;
  try {
    if (typeof url !== 'string' || url.length > 4000) throw new Error();
    destination = new URL(url.trim());
    if (!['http:', 'https:'].includes(destination.protocol) || destination.username || destination.password) {
      throw new Error();
    }
  } catch {
    throw new HttpError(400, 'Enter a valid HTTP or HTTPS URL.');
  }

  if (utm !== undefined) {
    if (!utm || typeof utm !== 'object' || Array.isArray(utm)) {
      throw new HttpError(400, 'UTM parameters must be an object.');
    }
    const values = utm as Record<string, unknown>;
    for (const key of ['source', 'medium', 'campaign', 'term', 'content']) {
      const value = values[key];
      if (value === undefined) continue;
      if (typeof value !== 'string' || value.trim().length > 120) {
        throw new HttpError(400, `Invalid UTM ${key}.`);
      }
      if (value.trim()) destination.searchParams.set(`utm_${key}`, value.trim());
    }
  }

  let customSlug: string | undefined;
  if (slug !== undefined && slug !== '') {
    if (typeof slug !== 'string' || !validSlug(slug)) {
      throw new HttpError(400, 'Invalid custom slug.');
    }
    customSlug = slug;
  }

  let expiry: Date | null = null;
  if (expiresAt !== undefined && expiresAt !== null && expiresAt !== '') {
    if (typeof expiresAt !== 'string') {
      throw new HttpError(400, 'Invalid expiration date.');
    }
    expiry = new Date(expiresAt);
    if (!Number.isFinite(expiry.getTime()) || expiry.getTime() <= now) {
      throw new HttpError(400, 'Expiration must be in the future.');
    }
  }

  return { slug: customSlug, destination: destination.href, expiresAt: expiry };
}