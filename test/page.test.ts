import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderPage } from '../src/page.ts';

const now = new Date('2026-12-29T16:02:00Z');
const row = (id: string, up: boolean, checkedAt = '2026-12-29T16:00:00Z') => ({
  site: { id, url: `https://${id}.example.com` },
  status: { siteId: id, up, uptime: up ? 100 : 75, checkedAt },
});

test('12.1 says that all sites are up', () => {
  const html = renderPage([row('a', true), row('b', true)], now);
  assert.match(html, /<h1>All sites are up<\/h1>/);
  assert.match(html, /Last check: 2026-12-29 16:00 UTC/);
});

test('12.2 says how many sites are down', () => {
  const html = renderPage([row('a', true), row('b', false)], now);
  assert.match(html, /<h1>1 of 2 sites is down<\/h1>/);
  assert.match(html, /75%/);
});

test('12.3 does not show an old result as "Up"', () => {
  const html = renderPage([row('a', true, '2026-12-29T15:00:00Z')], now);
  assert.match(html, /<h1>Some sites have no recent data<\/h1>/);
  assert.doesNotMatch(html, />Up</);
});

test('12.4 works for a site without any check', () => {
  const html = renderPage([{ site: { id: 'a', url: 'https://a.example.com' }, status: undefined }], now);
  assert.match(html, /No checks yet/);
  assert.match(html, />No recent data</);
});
