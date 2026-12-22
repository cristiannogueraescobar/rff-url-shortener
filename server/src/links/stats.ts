import { createHash, timingSafeEqual } from 'node:crypto';
import { HttpError, validSlug } from './validation';
import type { ShortLink } from './repository';

type Stats = {
  total: number;
  daily: { day: string; clicks: number }[];
};

export class StatsService {
  constructor(
    private readonly find: (slug: string) => Promise<ShortLink | undefined>,
    private readonly read: (slug: string, since: string) => Promise<Stats>,
    private readonly now = Date.now,
  ) {}

  async get(slug: string, token: string) {
    const denied = () => new HttpError(404, 'Link or management key not found.');

    if (!validSlug(slug) || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
      throw denied();
    }

    const link = await this.find(slug);
    const storedHash = link?.management_hash;
    if (!storedHash || !/^[a-f0-9]{64}$/.test(storedHash)) {
      throw denied();
    }

    const suppliedHash = createHash('sha256').update(token).digest('hex');
    const matches = timingSafeEqual(
      Buffer.from(storedHash, 'hex'),
      Buffer.from(suppliedHash, 'hex'),
    );
    if (!matches) throw denied();

    const today = new Date(this.now());
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setUTCDate(date.getUTCDate() - (6 - index));
      return date.toISOString().slice(0, 10);
    });

    const result = await this.read(slug, days[0]);
    const counts = new Map(result.daily.map(row => [row.day, row.clicks]));

    return {
      slug,
      total: result.total,
      daily: days.map(day => ({ day, clicks: counts.get(day) ?? 0 })),
    };
  }
}