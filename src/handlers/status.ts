import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { createFindRecent } from '../aws/find-recent.ts';
import { requireEnv } from '../env.ts';
import { renderPage } from '../page.ts';
import { sites } from '../sites.ts';
import { summarizeSite } from '../status.ts';

const DAY_MS = 24 * 60 * 60 * 1000;

// Created once and reused while this Lambda instance is warm.
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const findRecent = createFindRecent(db, requireEnv('TABLE_NAME'));

/** Started by API Gateway when someone opens the status page. */
export async function handler(): Promise<APIGatewayProxyStructuredResultV2> {
  const now = new Date();
  const since = new Date(now.getTime() - DAY_MS).toISOString();
  const rows = await Promise.all(
    sites.map(async (site) => ({ site, status: summarizeSite(site.id, await findRecent(site.id, since)) })),
  );
  return {
    statusCode: 200,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=60',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      'strict-transport-security': 'max-age=31536000',
      'x-content-type-options': 'nosniff',
    },
    body: renderPage(rows, now),
  };
}
