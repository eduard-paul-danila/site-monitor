import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { SQSEvent } from 'aws-lambda';

process.env.TABLE_NAME = 'checks';
const { handler } = await import('../src/handlers/worker.ts');

const body = JSON.stringify({ siteId: 'home', url: 'https://example.com', scheduledAt: '2026-12-28T16:00:00Z' });
const event = { Records: [{ messageId: 'msg-1', body }] } as unknown as SQSEvent;

afterEach(() => mock.restoreAll());

test('6.1 checks the site and saves the result', async () => {
  mock.method(globalThis, 'fetch', async () => new Response('hello', { status: 200 }));
  const send = mock.method(DynamoDBDocumentClient.prototype, 'send', async () => ({}));
  assert.deepEqual(await handler(event), { batchItemFailures: [] });
  assert.equal(send.mock.callCount(), 1);
  const command = send.mock.calls[0].arguments[0] as unknown as { input: { Item: unknown } };
  assert.deepEqual(command.input.Item, {
    siteId: 'home', scheduledAt: '2026-12-28T16:00:00Z', up: true, statusCode: 200,
  });
});

test('6.2 asks SQS to repeat the message when the database fails', async () => {
  mock.method(globalThis, 'fetch', async () => new Response('hello', { status: 200 }));
  mock.method(console, 'error', () => {});
  mock.method(DynamoDBDocumentClient.prototype, 'send', async () => {
    throw new Error('DynamoDB is unavailable');
  });
  assert.deepEqual(await handler(event), { batchItemFailures: [{ itemIdentifier: 'msg-1' }] });
});
