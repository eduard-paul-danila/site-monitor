import assert from 'node:assert/strict';
import { test } from 'node:test';
import { summarizeSite } from '../src/status.ts';

/** Makes checks from a list of results, newest first. */
const checks = (...results: boolean[]) =>
  results.map((up, i) => ({ siteId: 'home', scheduledAt: `2026-12-29T16:${59 - i}:00Z`, up }));

test('10.1 a site that always worked has 100% uptime', () => {
  assert.deepEqual(summarizeSite('home', checks(true, true)), {
    siteId: 'home', up: true, uptime: 100, checkedAt: '2026-12-29T16:59:00Z',
  });
});

test('10.2 the newest check decides if the site is up now', () => {
  assert.equal(summarizeSite('home', checks(false, true, true, true))?.up, false);
  assert.equal(summarizeSite('home', checks(true, false, true, true))?.up, true);
});

test('10.3 uptime counts the checks that worked', () => {
  assert.equal(summarizeSite('home', checks(true, false, true, true))?.uptime, 75);
  assert.equal(summarizeSite('home', checks(true, true, false))?.uptime, 66.6);
});

test('10.4 a new site without checks has no status yet', () => {
  assert.equal(summarizeSite('home', []), undefined);
});
