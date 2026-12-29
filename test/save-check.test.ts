import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { createSaveCheck } from '../src/aws/save-check.ts';

const record = { siteId: 'home', scheduledAt: '2026-12-28T16:00:00Z', up: true, statusCode: 200 };

/** Records the commands instead of calling AWS. */
function fakeDb() {
  const commands: PutCommand[] = [];
  const send = async (command: PutCommand) => {
    commands.push(command);
    return {};
  };
  return { commands, db: { send } as unknown as Pick<DynamoDBDocumentClient, 'send'> };
}

test('5.1 puts the record in the right table', async () => {
  const { commands, db } = fakeDb();
  await createSaveCheck(db, 'checks')(record);
  assert.equal(commands.length, 1);
  assert.equal(commands[0].input.TableName, 'checks');
  assert.deepEqual(commands[0].input.Item, record);
});

test('5.2 saves only when the key is new', async () => {
  const { commands, db } = fakeDb();
  await createSaveCheck(db, 'checks')(record);
  assert.match(commands[0].input.ConditionExpression ?? '', /^attribute_not_exists\((siteId|scheduledAt)\)$/);
});
