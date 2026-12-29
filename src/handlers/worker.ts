import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { SNSClient } from '@aws-sdk/client-sns';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';
import type { SQSEvent } from 'aws-lambda';
import { alertOnChange } from '../alert.ts';
import { createFindPrevious } from '../aws/find-previous.ts';
import { createSaveCheck } from '../aws/save-check.ts';
import { createSendAlert } from '../aws/send-alert.ts';
import { requireEnv } from '../env.ts';
import { fetchSite } from '../fetch-site.ts';
import { processCheck } from '../process.ts';
import type { BatchResponse, SaveCheck } from '../types.ts';
import { handleBatch } from '../worker.ts';

// Created once and reused while this Lambda instance is warm.
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const tableName = requireEnv('TABLE_NAME');
const findPrevious = createFindPrevious(db, tableName);
const saveCheck = createSaveCheck(db, tableName);
const sendAlert = createSendAlert(new SNSClient({}), requireEnv('TOPIC_ARN'));

/**
 * The alert goes first. If it fails, nothing is saved and SQS tries the message again,
 * so an alert can arrive twice in rare cases, but it is never lost.
 */
const alertAndSave: SaveCheck = async (record) => {
  await alertOnChange(record, findPrevious, sendAlert);
  await saveCheck(record);
};

/** Started by SQS with a batch of messages in event.Records. */
export async function handler(event: SQSEvent): Promise<BatchResponse> {
  return handleBatch(event.Records, (request) => processCheck(request, fetchSite, alertAndSave));
}
