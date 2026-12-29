import { QueryCommand, type DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { CheckRecord, FindRecent } from '../types.ts';

/** Reads the checks of one site since a given time. One day is 288 small rows, so one query is enough. */
export function createFindRecent(
  db: Pick<DynamoDBDocumentClient, 'send'>,
  tableName: string,
): FindRecent {
  return async (siteId, since) => {
    const result = await db.send(
        new QueryCommand({
          TableName: tableName,
          KeyConditionExpression: 'siteId = :site AND scheduledAt > :since',
          ExpressionAttributeValues: { ":site" : siteId, ":since": since },
          ScanIndexForward: false,
        }),
    );
    return (result.Items ?? []) as CheckRecord[];
  };
}
