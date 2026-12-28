import type {BatchEntry, SendBatch, Site} from './types.ts';

/** SQS accepts at most 10 messages in one SendMessageBatch call. */
export const MAX_BATCH = 10;

/**
 * Queues one check per site.
 * Throws when SQS refused any message, so that Lambda retries the run.
 */
export async function dispatchChecks(
  sites: Site[],
  scheduledAt: string,
  sendBatch: SendBatch,
): Promise<number> {
    if(!sites.length)
    {
        return 0;
    }
  const entries = sites.map(site => ({
    Id: site.id,
        "MessageBody": JSON.stringify({
        "siteId" : site.id,
        "url" : site.url,
        "scheduledAt": scheduledAt
      })
  }))
    const failed : string[] = [];
    for (let i = 0; i < entries.length; i+=MAX_BATCH) {
        const batch = entries.slice(i, i+MAX_BATCH);
        const result = await sendBatch(batch);
        for ( const item of result.Failed ?? []) {
            failed.push(item.Id);
        }
    }
    if(failed.length)
    {
        throw new Error(`Failed ${failed.length} entries. Sites: ${failed.join( ',\n ')}`);
    }
  return entries.length;
}
