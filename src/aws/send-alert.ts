import { PublishCommand, type SNSClient } from '@aws-sdk/client-sns';
import type { SendAlert } from '../types.ts';

/** Publishes the alert to SNS, which sends the email. */
export function createSendAlert(sns: Pick<SNSClient, 'send'>, topicArn: string): SendAlert {
  return async (alert, record) => {
    const state = alert === 'down' ? 'is DOWN' : 'is back up';
    const reason = record.error ?? `HTTP ${record.statusCode}`;
    await sns.send(
      new PublishCommand({
        TopicArn: topicArn,
        Subject: `${record.siteId} ${state}`,
        Message: `${record.siteId} ${state}\nChecked at: ${record.scheduledAt}\nResult: ${reason}`,
      }),
    );
  };
}
