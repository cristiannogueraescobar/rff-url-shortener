import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { StatsService } from './stats';

const token = 'a'.repeat(43);
const hash = createHash('sha256').update(token).digest('hex');

function setup() {
  return new StatsService(
    async (slug) => slug === 'abc' ? {
      slug,
      destination_url: 'https://example.com',
      expires_at: null,
      management_hash: hash,
    } : undefined,
    async () => ({
      total: 10,
      daily: [{ day: '2026-12-22', clicks: 10 }],
    }),
    () => Date.parse('2026-12-22T10:00:00Z'),
  );
}

test('correct management key returns private stats', async () => {
  const result = await setup().get('abc', token);
  assert.equal(result.total, 10);
  assert.equal(result.daily.length, 7);
  assert.equal(result.daily[6].clicks, 10);
  assert.equal(result.daily[0].clicks, 0);
});

test('wrong management key cannot read stats', async () => {
  await assert.rejects(setup().get('abc', 'b'.repeat(43)), { status: 404 });
});

test('missing management key cannot read stats', async () => {
  await assert.rejects(setup().get('abc', ''), { status: 404 });
});

test('unknown links return the same error', async () => {
  await assert.rejects(setup().get('unknown', token), { status: 404 });
});