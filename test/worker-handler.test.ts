import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { SNSClient, type PublishCommand } from '@aws-sdk/client-sns';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import type { SQSEvent } from 'aws-lambda';

process.env.TABLE_NAME = 'checks';
process.env.TOPIC_ARN = 'arn:aws:sns:eu-central-1:123456789012:alerts';
const { handler } = await import('../src/handlers/worker.ts');

const body = JSON.stringify({ siteId: 'home', url: 'https://example.com', scheduledAt: '2026-12-28T16:00:00Z' });
const event = { Records: [{ messageId: 'msg-1', body }] } as unknown as SQSEvent;

/** Replaces the network, DynamoDB and SNS. The site was up at the previous check. */
function fakeWorld(options: { status: number; saveFails?: boolean; alertFails?: boolean }) {
  const saved: unknown[] = [];
  const emails: PublishCommand['input'][] = [];
  mock.method(console, 'error', () => {});
  mock.method(globalThis, 'fetch', async () => new Response('hello', { status: options.status }));
  mock.method(DynamoDBDocumentClient.prototype, 'send', async (command: unknown) => {
    if (command instanceof QueryCommand) return { Items: [{ up: true, statusCode: 200 }] };
    if (options.saveFails) throw new Error('DynamoDB is unavailable');
    if (command instanceof PutCommand) saved.push(command.input.Item);
    return {};
  });
  mock.method(SNSClient.prototype, 'send', async (command: PublishCommand) => {
    if (options.alertFails) throw new Error('SNS is unavailable');
    emails.push(command.input);
    return {};
  });
  return { saved, emails };
}

afterEach(() => mock.restoreAll());

test('6.1 checks the site and saves the result, without an email', async () => {
  const { saved, emails } = fakeWorld({ status: 200 });
  assert.deepEqual(await handler(event), { batchItemFailures: [] });
  assert.deepEqual(saved, [{ siteId: 'home', scheduledAt: '2026-12-28T16:00:00Z', up: true, statusCode: 200 }]);
  assert.equal(emails.length, 0);
});

test('6.2 asks SQS to repeat the message when the database fails', async () => {
  fakeWorld({ status: 200, saveFails: true });
  assert.deepEqual(await handler(event), { batchItemFailures: [{ itemIdentifier: 'msg-1' }] });
});

test('6.3 sends an email and saves the result when the site goes down', async () => {
  const { saved, emails } = fakeWorld({ status: 500 });
  assert.deepEqual(await handler(event), { batchItemFailures: [] });
  assert.equal(saved.length, 1);
  assert.equal(emails.length, 1);
  assert.equal(emails[0].Subject, 'home is DOWN');
  assert.match(emails[0].Message ?? '', /HTTP 500/);
});

test('6.4 saves nothing when the email fails, so the next try sends it', async () => {
  const { saved } = fakeWorld({ status: 500, alertFails: true });
  assert.deepEqual(await handler(event), { batchItemFailures: [{ itemIdentifier: 'msg-1' }] });
  assert.equal(saved.length, 0);
});
