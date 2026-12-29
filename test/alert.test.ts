import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decideAlert } from '../src/alert.ts';

const up = { up: true, statusCode: 200 };
const down = { up: false, statusCode: 500 };

test('7.1 a site that was up and is now down sends "down"', () => {
  assert.equal(decideAlert(up, down), 'down');
});

test('7.2 a site that was down and is now up sends "recovered"', () => {
  assert.equal(decideAlert(down, up), 'recovered');
});

test('7.3 nothing changed, so no email', () => {
  assert.equal(decideAlert(up, up), undefined);
  assert.equal(decideAlert(down, down), undefined);
});

test('7.4 the very first check has no previous one', () => {
  assert.equal(decideAlert(undefined, down), 'down');
  assert.equal(decideAlert(undefined, up), undefined);
});
