import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DynamoDBDocumentClient, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { createFindPrevious } from '../src/aws/find-previous.ts';

/** Records the query and answers with the given rows. */
function fakeDb(items: unknown[]) {
  const commands: QueryCommand[] = [];
  const send = async (command: QueryCommand) => {
    commands.push(command);
    return { Items: items };
  };
  return { commands, db: { send } as unknown as Pick<DynamoDBDocumentClient, 'send'> };
}

test('8.1 asks for this site only, before this time', async () => {
  const { commands, db } = fakeDb([]);
  await createFindPrevious(db, 'checks')('orders', '2026-12-29T16:00:00Z');
  assert.equal(commands[0].input.TableName, 'checks');
  assert.deepEqual(commands[0].input.ExpressionAttributeValues, {
    ':site': 'orders',
    ':before': '2026-12-29T16:00:00Z',
  });
});

test('8.2 reads only the newest row', async () => {
  const { commands, db } = fakeDb([]);
  await createFindPrevious(db, 'checks')('orders', '2026-12-29T16:00:00Z');
  assert.equal(commands[0].input.ScanIndexForward, false);
  assert.equal(commands[0].input.Limit, 1);
});

test('8.3 returns the row, or undefined for a new site', async () => {
  const row = { siteId: 'orders', scheduledAt: '2026-12-29T15:55:00Z', up: false, statusCode: 500 };
  assert.deepEqual(await createFindPrevious(fakeDb([row]).db, 'checks')('orders', 'x'), row);
  assert.equal(await createFindPrevious(fakeDb([]).db, 'checks')('orders', 'x'), undefined);
});
