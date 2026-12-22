import { createHash, randomBytes } from 'node:crypto';
import { HttpError, parseLink, validSlug } from './validation';
import { RedirectCache } from './cache';
import type { ShortLink } from './repository';

export class LinkService {
  constructor(
    private readonly insert: (link: ShortLink) => Promise<boolean>,
    private readonly find: (slug: string) => Promise<ShortLink | undefined>,
    private readonly cache = new RedirectCache(),
    private readonly now = Date.now,
  ) {}

  async create(body: unknown) {
    const input = parseLink(body, this.now());
    const managementToken = randomBytes(32).toString('base64url');
    const managementHash = createHash('sha256')
      .update(managementToken).digest('hex');

    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = input.slug ?? randomBytes(4).toString('hex');

      const created = await this.insert({
        slug,
        destination_url: input.destination,
        expires_at: input.expiresAt,
        management_hash: managementHash,
      });

      if (created) {
        return {
          slug,
          destinationUrl: input.destination,
          expiresAt: input.expiresAt?.toISOString() ?? null,
          managementToken,
        };
      }

      if (input.slug) throw new HttpError(409, 'That slug is already taken.');
    }

    throw new HttpError(503, 'Could not generate a unique slug. Try again.');
  }

  async resolve(slug: string) {
    if (!validSlug(slug)) return { status: 404 as const, cache: 'MISS' };

    const cached = this.cache.get(slug, this.now());
    const link = cached ?? await this.find(slug);
    const cache = cached ? 'HIT' : 'MISS';

    if (!link) return { status: 404 as const, cache };

    const now = this.now();
    if (link.expires_at && new Date(link.expires_at).getTime() <= now) {
      return { status: 410 as const, cache };
    }

    if (!cached) this.cache.set(link, now);

    return {
      status: 302 as const,
      cache,
      destination: link.destination_url,
    };
  }
}