import { SQSClient } from '@aws-sdk/client-sqs';
import { createSendBatch } from '../aws/send-batch.ts';
import { dispatchChecks } from '../dispatch.ts';
import { requireEnv } from '../env.ts';
import { sites } from '../sites.ts';

// Created once and reused while this Lambda instance is warm.
const sendBatch = createSendBatch(new SQSClient({}), requireEnv('QUEUE_URL'));

/** Started by EventBridge Scheduler, which sends the planned time of the run. */
export async function handler(event: { scheduledAt: string }): Promise<void> {
  const count = await dispatchChecks(sites, event.scheduledAt, sendBatch);
  console.info(`Queued ${count} checks for ${event.scheduledAt}`);
}
