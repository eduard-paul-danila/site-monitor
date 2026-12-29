import type { Site, SiteStatus } from './types.ts';

/** Checks run every 5 minutes. After 15 minutes without one, the monitor itself has a problem. */
const STALE_AFTER_MS = 15 * 60 * 1000;

export type PageRow = { site: Site; status: SiteStatus | undefined };

type State = 'up' | 'down' | 'unknown';

const labels: Record<State, string> = { up: 'Up', down: 'Down', unknown: 'No recent data' };

function stateOf(status: SiteStatus | undefined, now: Date): State {
  // An old "up" says nothing about the site now, so the page must not show it as good news.
  if (!status || now.getTime() - Date.parse(status.checkedAt) > STALE_AFTER_MS) return 'unknown';
  return status.up ? 'up' : 'down';
}

function headline(states: State[]): string {
  const down = states.filter((state) => state === 'down').length;
  if (down > 0) return `${down} of ${states.length} sites ${down === 1 ? 'is' : 'are'} down`;
  if (states.includes('unknown')) return 'Some sites have no recent data';
  return 'All sites are up';
}

const css = `
:root { --bg: #f5f7f6; --panel: #fff; --fg: #17211e; --muted: #56645f; --line: #cfd8d4; --accent: #0b6b57; --bad: #b3261e; color-scheme: light dark; }
@media (prefers-color-scheme: dark) {
  :root { --bg: #101715; --panel: #17201d; --fg: #e6ece9; --muted: #9aaaa4; --line: #2f3c37; --accent: #6fd0b6; --bad: #f2938c; }
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--fg); font: 1.0625rem/1.6 ui-sans-serif, system-ui, "Segoe UI", Roboto, sans-serif; }
main { max-width: 46rem; margin: 0 auto; padding: clamp(2rem, 7vw, 4.5rem) 1.25rem 2.5rem; }
h1 { margin: 0; font-size: clamp(1.875rem, 6vw, 2.75rem); line-height: 1.12; letter-spacing: -0.025em; text-wrap: balance; }
p { margin: .75rem 0 0; max-width: 65ch; color: var(--muted); }
a { color: var(--accent); text-underline-offset: .2em; text-decoration-thickness: 1px; }
a:hover { text-decoration-thickness: 2px; }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 3px; }
ul { list-style: none; margin: 2rem 0 0; padding: 0; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; }
li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .1rem 1.5rem; padding: .85rem 1.1rem; }
li + li { border-top: 1px solid var(--line); }
li a { overflow-wrap: anywhere; }
.result { display: flex; gap: 1.25rem; font-variant-numeric: tabular-nums; }
.uptime { color: var(--muted); }
.up { color: var(--accent); font-weight: 600; }
.down { color: var(--bad); font-weight: 600; }
.unknown { color: var(--muted); font-weight: 600; }
`;

function renderRow({ site, status }: PageRow, state: State): string {
  const uptime = status ? `<span class="uptime">${status.uptime}%</span>` : '';
  return `<li><a href="${site.url}">${new URL(site.url).host}</a><span class="result">${uptime}<span class="${state}">${labels[state]}</span></span></li>`;
}

/** Builds the whole page. The values come from our own list of sites and table, never from a visitor. */
export function renderPage(rows: PageRow[], now: Date): string {
  const states = rows.map((row) => stateOf(row.status, now));
  const lastCheck = rows.map((row) => row.status?.checkedAt ?? '').sort().at(-1);
  const checked = lastCheck ? `Last check: ${lastCheck.slice(0, 16).replace('T', ' ')} UTC.` : 'No checks yet.';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="Live status of the demo projects on eduarddanila.dev.">
<title>Status - eduarddanila.dev</title>
<style>${css}</style>
</head>
<body>
<main>
<h1>${headline(states)}</h1>
<p>${checked} Each site is checked every 5 minutes. The percentage is the share of checks that worked in the last 24 hours.</p>
<ul>
${rows.map((row, i) => renderRow(row, states[i])).join('\n')}
</ul>
<p>This page runs on AWS, apart from the server that it watches, so it stays online when that server is down. <a href="https://eduarddanila.dev">Back to eduarddanila.dev</a></p>
</main>
</body>
</html>
`;
}
