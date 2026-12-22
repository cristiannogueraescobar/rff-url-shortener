import type { ShortLink } from './repository';

export class RedirectCache {
  private entries = new Map<string, {
    link: ShortLink;
    until: number;
  }>();

  constructor(
    private readonly capacity = 1000,
    private readonly ttlMs = 60_000,
  ) {}

  get(slug: string, now = Date.now()): ShortLink | undefined {
    const entry = this.entries.get(slug);
    if (!entry) return undefined;

    this.entries.delete(slug);
    if (entry.until <= now) return undefined;

    this.entries.set(slug, entry);
    return entry.link;
  }

  set(link: ShortLink, now = Date.now()) {
    const expiry = link.expires_at
      ? new Date(link.expires_at).getTime()
      : Infinity;

    if (expiry <= now) return;

    this.entries.delete(link.slug);

    if (this.entries.size >= this.capacity) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }

    this.entries.set(link.slug, {
      link,
      until: Math.min(now + this.ttlMs, expiry),
    });
  }
}