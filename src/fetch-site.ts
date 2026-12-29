import type { FetchSite } from './types.ts';

/** A site that needs more than 10 seconds counts as down. */
export const fetchSite: FetchSite = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  await response.body?.cancel();
  return { status: response.status, ok: response.ok };
};
