import { QueryCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { CheckRecord, FindPrevious } from '../types.ts';

/** Reads one row: the newest check of the site that is older than "before". */
export function createFindPrevious(
  db: Pick<DynamoDBDocumentClient, 'send'>,
  tableName: string,
): FindPrevious {
  return async (siteId, before) => {
    const result = await db.send(
      new QueryCommand({
        TableName: tableName,
        KeyConditionExpression : 'siteId = :site AND scheduledAt < :before',
        ExpressionAttributeValues: { ':site': siteId, ':before' : before},
        ScanIndexForward: false,
        Limit: 1
      })
    );

    return result.Items?.[0] as CheckRecord | undefined;
  };
}
