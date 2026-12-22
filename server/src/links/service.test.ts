import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LinkService } from './service';
import { RedirectCache } from './cache';
import type { ShortLink } from './repository';

function setup() {
  const links = new Map<string, ShortLink>();
  let now = Date.parse('2026-12-22T10:00:00Z');
  let reads = 0;

  const service = new LinkService(
    async (link) => {
      if (links.has(link.slug)) return false;
      links.set(link.slug, link);
      return true;
    },
    async (slug) => {
      reads++;
      return links.get(slug);
    },
    new RedirectCache(),
    () => now,
  );

  return { service, reads: () => reads, advance: (ms: number) => { now += ms; } };
}

test('generates an eight-character slug', async () => {
  const { service } = setup();
  const link = await service.create({ url: 'https://example.com' });
  assert.match(link.slug, /^[a-f0-9]{8}$/);
});

test('rejects duplicate custom slugs', async () => {
  const { service } = setup();
  const data = { url: 'https://example.com', slug: 'custom' };
  await service.create(data);
  await assert.rejects(service.create(data), { status: 409 });
});

test('returns 404 for a missing link', async () => {
  const { service } = setup();
  assert.equal((await service.resolve('missing')).status, 404);
});

test('returns 410 when a previously cached link expires', async () => {
  const { service, advance } = setup();
  const link = await service.create({
    url: 'https://example.com',
    expiresAt: '2026-12-22T10:00:01Z',
  });
  assert.equal((await service.resolve(link.slug)).status, 302);
  assert.equal((await service.resolve(link.slug)).cache, 'HIT');
  advance(1000);
  assert.equal((await service.resolve(link.slug)).status, 410);
});

test('1000 redirects only require one database lookup', async () => {
  const { service, reads } = setup();
  const link = await service.create({ url: 'https://example.com' });
  for (let i = 0; i < 1000; i++) {
    assert.equal((await service.resolve(link.slug)).status, 302);
  }
  assert.equal(reads(), 1);
});