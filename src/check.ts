import type { CheckResult, FetchSite } from './types.ts';

/** Visits a site and says whether it works. Never throws: a dead site is a result, not an error. */
export async function checkSite(url: string, fetchSite: FetchSite): Promise<CheckResult> {
  try {
    const response = await fetchSite(url);
    return {up:response.ok, statusCode:response.status};
  }
  catch (error) {
    return {up: false, error: (error as Error).message};
  }
}
