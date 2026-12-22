import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { db } from '../db/knex';
import { insertLink, findLink, addClicks, getClickStats } from './repository';
import { LinkService } from './service';
import { AnalyticsBuffer } from './analytics';
import { StatsService } from './stats';
import { createLinkRouter } from './routes';

test('creates, redirects, tracks and protects a link using PostgreSQL', async () => {
  const slug = 'test-' + randomBytes(6).toString('hex');
  const analytics = new AnalyticsBuffer(addClicks);
  const app = express();
  app.use(express.json());
  app.use(createLinkRouter(
    new LinkService(insertLink, findLink),
    analytics,
    new StatsService(findLink, getClickStats),
  ));

  const server = app.listen(0);
  try {
    await new Promise<void>(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const post = () => fetch(`${base}/api/links`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: 'https://example.com/?ref=demo',
        slug,
        utm: { source: 'newsletter' },
      }),
    });

    const created = await post();
    assert.equal(created.status, 201);
    const link = await created.json() as { managementToken: string };
    assert.equal((await post()).status, 409);

    for (let i = 0; i < 3; i++) {
      const response = await fetch(`${base}/r/${slug}`, { redirect: 'manual' });
      assert.equal(response.status, 302);
      assert.equal(response.headers.get('x-cache'), i === 0 ? 'MISS' : 'HIT');
      assert.equal(response.headers.get('location'), 'https://example.com/?ref=demo&utm_source=newsletter');
    }

    await fetch(`${base}/r/${slug}`, { method: 'HEAD', redirect: 'manual' });
    await analytics.flush();

    const endpoint = `${base}/api/links/${slug}/stats`;
    assert.equal((await fetch(endpoint)).status, 404);

    const authorized = await fetch(endpoint, {
      headers: { Authorization: `Bearer ${link.managementToken}` },
    });
    assert.equal(authorized.status, 200);
    const stats = await authorized.json() as { total: number };
    assert.equal(stats.total, 3);
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
    await db('short_links').where({ slug }).delete();
    await db.destroy();
  }
});