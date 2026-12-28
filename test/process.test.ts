import assert from 'node:assert/strict';
import { test } from 'node:test';
import { processCheck } from '../src/process.ts';
import type { CheckRecord } from '../src/types.ts';

const request = { siteId: 'home', url: 'https://example.com', scheduledAt: '2026-12-28T16:00:00Z' };
const fetchOk = async () => ({ status: 200, ok: true });

/** Stands in for the DynamoDB table. */
function fakeTable() {
  const rows = new Map<string, CheckRecord>();
  return {
    rows,
    save: async (record: CheckRecord) => {
      const key = `${record.siteId}#${record.scheduledAt}`;
      if (rows.has(key)) {
        const error = new Error('The conditional request failed');
        error.name = 'ConditionalCheckFailedException';
        throw error;
      }
      rows.set(key, record);
    },
  };
}

test('3.1 saves the result of the check', async () => {
  const table = fakeTable();
  assert.equal(await processCheck(request, fetchOk, table.save), 'saved');
  assert.deepEqual([...table.rows.values()], [
    { siteId: 'home', scheduledAt: request.scheduledAt, up: true, statusCode: 200 },
  ]);
});

test('3.2 ignores a duplicate message', async () => {
  const table = fakeTable();
  await processCheck(request, fetchOk, table.save);
  assert.equal(await processCheck(request, fetchOk, table.save), 'duplicate');
  assert.equal(table.rows.size, 1);
});

test('3.3 lets other database errors out, so that SQS retries', async () => {
  const save = async () => {
    throw new Error('DynamoDB is unavailable');
  };
  await assert.rejects(processCheck(request, fetchOk, save), /unavailable/);
});
