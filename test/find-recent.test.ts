import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { createFindRecent } from '../src/aws/find-recent.ts';

/** Records the query and answers with the given rows, or with no Items at all. */
function fakeDb(items?: unknown[]) {
  const commands: QueryCommand[] = [];
  const send = async (command: QueryCommand) => {
    commands.push(command);
    return { Items: items };
  };
  return { commands, db: { send } as unknown as Pick<DynamoDBDocumentClient, 'send'> };
}

test('11.1 asks for one site, starting from the given time', async () => {
  const { commands, db } = fakeDb([]);
  await createFindRecent(db, 'checks')('orders', '2026-12-28T16:00:00Z');
  const { input } = commands[0];
  assert.equal(input.TableName, 'checks');
  assert.match(input.KeyConditionExpression ?? '', /^siteId = :site AND scheduledAt >=? :since$/);
  assert.deepEqual(input.ExpressionAttributeValues, { ':site': 'orders', ':since': '2026-12-28T16:00:00Z' });
});

test('11.2 reads all the rows, newest first', async () => {
  const { commands, db } = fakeDb([]);
  await createFindRecent(db, 'checks')('orders', '2026-12-28T16:00:00Z');
  assert.equal(commands[0].input.ScanIndexForward, false);
  assert.equal(commands[0].input.Limit, undefined);
});

test('11.3 returns the rows, or an empty list', async () => {
  const rows = [{ siteId: 'orders', scheduledAt: '2026-12-29T16:00:00Z', up: true, statusCode: 200 }];
  assert.deepEqual(await createFindRecent(fakeDb(rows).db, 'checks')('orders', 'x'), rows);
  assert.deepEqual(await createFindRecent(fakeDb().db, 'checks')('orders', 'x'), []);
});
