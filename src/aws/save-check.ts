import { PutCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { SaveCheck } from '../types.ts';

/** Saves to DynamoDB, but only when siteId + scheduledAt is new. */
export function createSaveCheck(
  db: Pick<DynamoDBDocumentClient, 'send'>,
  tableName: string,
): SaveCheck {
  return async (record) => {
    await db.send(
      new PutCommand({
        TableName: tableName,
        Item: record,
        ConditionExpression :
        'attribute_not_exists(siteId)'
      })
    );
  };
}
