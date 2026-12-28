import assert from 'node:assert/strict';
import { test } from 'node:test';
import { handleBatch } from '../src/worker.ts';
import type { CheckRequest } from '../src/types.ts';

const record = (id: string) => ({
  messageId: `msg-${id}`,
  body: JSON.stringify({ siteId: id, url: `https://${id}.example.com`, scheduledAt: '2026-12-28T16:00:00Z' }),
});

test('4.1 reports no failures when every message works', async () => {
  const seen: string[] = [];
  const response = await handleBatch([record('a'), record('b')], async (request: CheckRequest) => {
    seen.push(request.siteId);
  });
  assert.deepEqual(response, { batchItemFailures: [] });
  assert.deepEqual(seen.sort(), ['a', 'b']);
});

test('4.2 reports only the message that failed, and still handles the rest', async () => {
  const seen: string[] = [];
  const response = await handleBatch([record('a'), record('b'), record('c')], async (request: CheckRequest) => {
    if (request.siteId === 'b') throw new Error('DynamoDB is unavailable');
    seen.push(request.siteId);
  });
  assert.deepEqual(response, { batchItemFailures: [{ itemIdentifier: 'msg-b' }] });
  assert.deepEqual(seen.sort(), ['a', 'c']);
});

test('4.3 a message that is not valid JSON fails alone', async () => {
  const broken = { messageId: 'msg-broken', body: 'not json' };
  const response = await handleBatch([broken, record('a')], async () => {});
  assert.deepEqual(response, { batchItemFailures: [{ itemIdentifier: 'msg-broken' }] });
});
