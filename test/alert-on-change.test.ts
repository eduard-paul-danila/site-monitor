import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alertOnChange } from '../src/alert.ts';
import type { CheckRecord } from '../src/types.ts';

const record: CheckRecord = { siteId: 'orders', scheduledAt: '2026-12-29T16:00:00Z', up: false, statusCode: 500 };

test('9.1 sends one alert when the site goes down', async () => {
  const sent: unknown[] = [];
  await alertOnChange(record, async () => ({ up: true, statusCode: 200 }), async (alert, r) => {
    sent.push([alert, r.siteId]);
  });
  assert.deepEqual(sent, [['down', 'orders']]);
});

test('9.2 sends nothing when the site was already down', async () => {
  let sent = 0;
  await alertOnChange(record, async () => ({ up: false, statusCode: 500 }), async () => {
    sent++;
  });
  assert.equal(sent, 0);
});

test('9.3 looks for the check before this one, for this site', async () => {
  let asked: unknown[] = [];
  await alertOnChange(record, async (...args) => {
    asked = args;
    return undefined;
  }, async () => {});
  assert.deepEqual(asked, ['orders', '2026-12-29T16:00:00Z']);
});
