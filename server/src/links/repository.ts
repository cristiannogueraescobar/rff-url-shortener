import { db } from '../db/knex';

export type ShortLink = {
  slug: string;
  destination_url: string;
  expires_at: Date | string | null;
  management_hash?: string | null;
};

export type ClickBatch = {
  slug: string;
  day: string;
  clicks: number;
};

export async function insertLink(link: ShortLink): Promise<boolean> {
  const rows = await db('short_links')
    .insert(link)
    .onConflict('slug')
    .ignore()
    .returning('slug');
  return rows.length > 0;
}

export async function findLink(slug: string): Promise<ShortLink | undefined> {
  return db<ShortLink>('short_links')
    .select('slug', 'destination_url', 'expires_at', 'management_hash')
    .where({ slug })
    .first();
}

export async function addClicks(batch: ClickBatch[]): Promise<void> {
  if (!batch.length) return;

  await db('short_link_daily_clicks')
    .insert(batch)
    .onConflict(['slug', 'day'])
    .merge({
      clicks: db.raw('short_link_daily_clicks.clicks + excluded.clicks'),
    });
}

export async function getClickStats(slug: string, since: string) {
  const result = await db.raw(`
    SELECT COALESCE(SUM(clicks), 0) AS total,
      COALESCE(
        json_agg(json_build_object(
          'day', to_char(day, 'YYYY-MM-DD'),
          'clicks', clicks
        ) ORDER BY day) FILTER (WHERE day >= ?::date),
        '[]'::json
      ) AS daily
    FROM short_link_daily_clicks
    WHERE slug = ?
  `, [since, slug]);

  return {
    total: Number(result.rows[0].total),
    daily: result.rows[0].daily as { day: string; clicks: number }[],
  };
}