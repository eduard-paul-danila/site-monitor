import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkSite } from '../src/check.ts';

const url = 'https://example.com';

test('2.1 a site that answers 200 is up', async () => {
  const result = await checkSite(url, async () => ({ status: 200, ok: true }));
  assert.deepEqual(result, { up: true, statusCode: 200 });
});

test('2.2 a site that answers 500 is down', async () => {
  const result = await checkSite(url, async () => ({ status: 500, ok: false }));
  assert.deepEqual(result, { up: false, statusCode: 500 });
});

test('2.3 a site that does not answer is down, without throwing', async () => {
  const result = await checkSite(url, async () => {
    throw new Error('timeout');
  });
  assert.deepEqual(result, { up: false, error: 'timeout' });
});
