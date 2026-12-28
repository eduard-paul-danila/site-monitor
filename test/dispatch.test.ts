import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dispatchChecks } from '../src/dispatch.ts';
import type { BatchEntry, BatchResult, Site } from '../src/types.ts';

const at = '2026-12-28T16:00:00Z';
const makeSites = (n: number): Site[] =>
  Array.from({ length: n }, (_, i) => ({ id: `site-${i}`, url: `https://${i}.example.com` }));

/** Stands in for SQS and records every batch. */
function fakeQueue(respond: (batch: number) => BatchResult = () => ({})) {
  const batches: BatchEntry[][] = [];
  return {
    batches,
    send: async (entries: BatchEntry[]) => {
      batches.push(entries);
      return respond(batches.length);
    },
  };
}

test('1. sends one message per site', async () => {
  const queue = fakeQueue();
  assert.equal(await dispatchChecks(makeSites(3), at, queue.send), 3);
  assert.equal(queue.batches.length, 1);
  assert.deepEqual(JSON.parse(queue.batches[0][1].MessageBody), {
    siteId: 'site-1',
    url: 'https://1.example.com',
    scheduledAt: at,
  });
});

test('2. never puts more than 10 messages in a batch', async () => {
  const queue = fakeQueue();
  assert.equal(await dispatchChecks(makeSites(23), at, queue.send), 23);
  assert.deepEqual(queue.batches.map((b) => b.length), [10, 10, 3]);
});

test('3. uses a unique Id inside each batch', async () => {
  const queue = fakeQueue();
  await dispatchChecks(makeSites(10), at, queue.send);
  assert.equal(new Set(queue.batches[0].map((e) => e.Id)).size, 10);
});

test('4. does not call SQS when there are no sites', async () => {
  const queue = fakeQueue();
  assert.equal(await dispatchChecks([], at, queue.send), 0);
  assert.equal(queue.batches.length, 0);
});

test('5. sends every batch, then throws if SQS refused a message', async () => {
  const queue = fakeQueue((batch) =>
    batch === 1 ? { Failed: [{ Id: queue.batches[0][2].Id, Code: 'InternalError' }] } : {},
  );
  await assert.rejects(dispatchChecks(makeSites(12), at, queue.send));
  assert.equal(queue.batches.length, 2);
});
