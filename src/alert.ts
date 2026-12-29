import type { CheckRecord, CheckResult, FindPrevious, SendAlert } from './types.ts';

export type Alert = 'down' | 'recovered';

/**
 * Decides if a check deserves an email. Only a change does:
 * a site that stays down must not send an email every 5 minutes.
 */
export function decideAlert(previous: CheckResult | undefined, current: CheckResult): Alert | undefined {
  const wasUp = previous?.up ?? true;
  const isUp = current?.up ?? false;
  if(wasUp && !isUp) return 'down';

  if(!wasUp && isUp) return 'recovered';

  return undefined;
}

/** Compares a new check with the previous one and sends an email if something changed. */
export async function alertOnChange(
  record: CheckRecord,
  findPrevious: FindPrevious,
  sendAlert: SendAlert,
): Promise<void> {
  const previous = await findPrevious(record.siteId, record.scheduledAt);

  const alert = decideAlert(previous,record);

  if(alert) await sendAlert(alert, record);
}
