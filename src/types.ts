export type Site = { id: string; url: string };

/** Body of one SQS message: check this site, for this scheduled run. */
export type CheckRequest = { siteId: string; url: string; scheduledAt: string };

/** The parts of SQS SendMessageBatch that we use. */
export type BatchEntry = { Id: string; MessageBody: string };
export type BatchResult = { Failed?: { Id: string; Code: string }[] };
export type SendBatch = (entries: BatchEntry[]) => Promise<BatchResult>;

/** What we learned about a site in one check. */
export type CheckResult = { up: boolean; statusCode?: number; error?: string };

/** The part of fetch that we use. */
export type FetchSite = (url: string) => Promise<{ status: number; ok: boolean }>;

/** One row in DynamoDB. siteId + scheduledAt is the key. */
export type CheckRecord = CheckResult & { siteId: string; scheduledAt: string };

/**
 * Saves a row only if its key is new.
 * For a duplicate it throws an error named ConditionalCheckFailedException, as DynamoDB does.
 */
export type SaveCheck = (record: CheckRecord) => Promise<void>;

/** The parts of an SQS record that Lambda gives us and we use. */
export type QueueRecord = { messageId: string; body: string };

/** Tells SQS which messages to deliver again. An empty list means that all went well. */
export type BatchResponse = { batchItemFailures: { itemIdentifier: string }[] };

/** Finds the last check of a site before a given time, if there is one. */
export type FindPrevious = (siteId: string, before: string) => Promise<CheckResult | undefined>;

/** Sends one email about a site that went down or came back. */
export type SendAlert = (alert: 'down' | 'recovered', record: CheckRecord) => Promise<void>;

/** What the status page shows for one site. */
export type SiteStatus = { siteId: string; up: boolean; uptime: number; checkedAt: string };

/** Finds all checks of a site from a given time until now, newest first. */
export type FindRecent = (siteId: string, since: string) => Promise<CheckRecord[]>;
