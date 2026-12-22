import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RedirectCache } from './cache';

const now = Date.parse('2026-12-22T10:00:00Z');
const link = (slug: string, expiresAt: Date | null = null) => ({
  slug,
  destination_url: 'https://example.com/',
  expires_at: expiresAt,
});

test('returns a cached link', () => {
  const cache = new RedirectCache();
  cache.set(link('abc'), now);
  assert.equal(cache.get('abc', now)?.slug, 'abc');
});

test('returns nothing for an unknown slug', () => {
  const cache = new RedirectCache();
  assert.equal(cache.get('unknown', now), undefined);
});

test('removes entries after their cache TTL', () => {
  const cache = new RedirectCache(10, 1000);
  cache.set(link('abc'), now);
  assert.equal(cache.get('abc', now + 1000), undefined);
});

test('never caches links beyond their expiration', () => {
  const cache = new RedirectCache();
  cache.set(link('abc', new Date(now + 500)), now);
  assert.equal(cache.get('abc', now + 500), undefined);
});

test('evicts the least recently used entry', () => {
  const cache = new RedirectCache(2);
  cache.set(link('a'), now);
  cache.set(link('b'), now);
  cache.get('a', now);
  cache.set(link('c'), now);
  assert.equal(cache.get('b', now), undefined);
  assert.equal(cache.get('a', now)?.slug, 'a');
});