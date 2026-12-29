import type { CheckRecord, SiteStatus } from './types.ts';

/**
 * Turns the checks of one site (newest first) into one line of the status page.
 * Uptime is a percentage with one decimal, rounded down: 100 means that no check failed.
 */ 
export function summarizeSite(siteId: string, checks: CheckRecord[]): SiteStatus | undefined {
 const newest = checks[0];
 if (!newest) return undefined;

 const worked = checks.filter(item => item.up === true).length;
 const uptime = Math.floor((worked * 1000) / checks.length) / 10;

 return { siteId, up: newest.up, uptime, checkedAt: newest.scheduledAt };
}
