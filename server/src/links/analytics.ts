import type { ClickBatch } from './repository';

export class AnalyticsBuffer {
  private pending = new Map<string, ClickBatch>();
  private active?: Promise<void>;

  constructor(
    private readonly write: (batch: ClickBatch[]) => Promise<void>,
    private readonly maxEntries = 5000,
  ) {}

  record(slug: string, now = Date.now()) {
    const day = new Date(now).toISOString().slice(0, 10);
    const key = `${slug}:${day}`;
    const current = this.pending.get(key);

    if (current) {
      current.clicks++;
      return;
    }

    if (this.pending.size >= this.maxEntries) {
      console.warn('Analytics buffer full; click not recorded.');
      return;
    }

    this.pending.set(key, { slug, day, clicks: 1 });
  }

  flush(): Promise<void> {
    if (this.active) return this.active;
    if (!this.pending.size) return Promise.resolve();

    const snapshot = this.pending;
    this.pending = new Map();

    this.active = Promise.resolve()
      .then(() => this.write([...snapshot.values()]))
      .catch((error) => {
        for (const [key, count] of snapshot) {
          const current = this.pending.get(key);
          if (current) current.clicks += count.clicks;
          else if (this.pending.size < this.maxEntries) {
            this.pending.set(key, count);
          }
        }
        throw error;
      })
      .finally(() => {
        this.active = undefined;
      });

    return this.active;
  }
}