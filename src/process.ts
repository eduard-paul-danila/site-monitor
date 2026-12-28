import { checkSite } from './check.ts';
import type { CheckRequest, FetchSite, SaveCheck } from './types.ts';

/** Handles one message from the queue. A duplicate message changes nothing. */
export async function processCheck(
  request: CheckRequest,
  fetchSite: FetchSite,
  save: SaveCheck,
): Promise<'saved' | 'duplicate'> {
  const result = await checkSite(request.url,fetchSite);
  try{
    await save({
      siteId: request.siteId,
      scheduledAt: request.scheduledAt,
      ...result
    })
    return 'saved';
  }
  catch(error){
    if ((error as Error).name === 'ConditionalCheckFailedException') {
      return 'duplicate';
    }
    throw error;
  }
}
