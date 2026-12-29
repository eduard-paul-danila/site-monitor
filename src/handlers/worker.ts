import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { SQSEvent } from 'aws-lambda';
import { createSaveCheck } from '../aws/save-check.ts';
import { requireEnv } from '../env.ts';
import { fetchSite } from '../fetch-site.ts';
import { processCheck } from '../process.ts';
import type { BatchResponse } from '../types.ts';
import { handleBatch } from '../worker.ts';

// Created once and reused while this Lambda instance is warm.
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const save = createSaveCheck(db, requireEnv('TABLE_NAME'));

/** Started by SQS with a batch of messages in event.Records. */
export async function handler(event: SQSEvent): Promise<BatchResponse> {
 return handleBatch(event.Records, (request) => processCheck(request, fetchSite, save));
}