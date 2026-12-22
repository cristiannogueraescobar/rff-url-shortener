import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseLink } from './validation';

test('accepts a valid HTTPS URL', () => {
  const result = parseLink({ url: 'https://example.com' });
  assert.equal(result.destination, 'https://example.com/');
});

test('rejects invalid URLs', () => {
  assert.throws(() => parseLink({ url: 'not-a-url' }), { status: 400 });
});

test('rejects unsafe protocols', () => {
  assert.throws(() => parseLink({ url: 'javascript:alert(1)' }), { status: 400 });
});

test('rejects invalid slugs', () => {
  assert.throws(() => parseLink({ url: 'https://example.com', slug: '../test' }), { status: 400 });
});

test('rejects expired links', () => {
  assert.throws(() => parseLink({ url: 'https://example.com', expiresAt: '2020-01-01T10:00:00Z' }), { status: 400 });
});

test('preserves existing parameters and adds UTM values', () => {
  const result = parseLink({
    url: 'https://example.com/?ref=demo',
    utm: { source: 'newsletter', campaign: 'launch' },
  });
  assert.equal(result.destination, 'https://example.com/?ref=demo&utm_source=newsletter&utm_campaign=launch');
});