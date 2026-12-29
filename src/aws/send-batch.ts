import { SendMessageBatchCommand, type SQSClient } from '@aws-sdk/client-sqs';
import type { SendBatch } from '../types.ts';

/** Sends up to 10 messages to SQS in one call. */
export function createSendBatch(sqs: Pick<SQSClient, 'send'>, queueUrl: string): SendBatch {
  return async (entries) => {
    const result = await sqs.send(
      new SendMessageBatchCommand({ QueueUrl: queueUrl, Entries: entries }),
    );
    return {
      Failed: result.Failed?.map(({ Id, Code }) => ({ Id: Id ?? 'unknown', Code: Code ?? 'unknown' })),
    };
  };
}
