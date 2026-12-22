import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AnalyticsBuffer } from './analytics';
import type { ClickBatch } from './repository';

const now = Date.parse('2026-12-22T10:00:00Z');

test('batches 1000 clicks into one database write', async () => {
  const writes: ClickBatch[][] = [];
  const buffer = new AnalyticsBuffer(async (batch) => { writes.push(batch); });

  for (let i = 0; i < 1000; i++) buffer.record('abc', now);
  await buffer.flush();

  assert.equal(writes.length, 1);
  assert.equal(writes[0][0].clicks, 1000);
});

test('keeps different links separate', async () => {
  const writes: ClickBatch[][] = [];
  const buffer = new AnalyticsBuffer(async (batch) => { writes.push(batch); });

  buffer.record('abc', now);
  buffer.record('xyz', now);
  await buffer.flush();

  assert.equal(writes[0].length, 2);
});

test('retries clicks after a failed database write', async () => {
  let fail = true;
  const writes: ClickBatch[][] = [];
  const buffer = new AnalyticsBuffer(async (batch) => {
    if (fail) throw new Error('Database unavailable');
    writes.push(batch);
  });

  buffer.record('abc', now);
  await assert.rejects(buffer.flush());
  fail = false;
  buffer.record('abc', now);
  await buffer.flush();

  assert.equal(writes[0][0].clicks, 2);
});