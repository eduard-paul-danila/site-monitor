import type { BatchResponse, CheckRequest, QueueRecord } from './types.ts';

/** Handles a batch from SQS. Only the messages that failed are delivered again. */
export async function handleBatch(
  records: QueueRecord[],
  processOne: (request: CheckRequest) => Promise<unknown>,
): Promise<BatchResponse> {
  const batchItemFailures: {itemIdentifier: string}[]=[];

  for (const record of records)
  {
    try{
      const request = JSON.parse(record.body);
      await processOne(request);
    }
    catch(error){
      console.error(`Failed`,record.messageId,error);
      batchItemFailures.push({itemIdentifier:record.messageId});
    }
  }

  return {batchItemFailures};
}
