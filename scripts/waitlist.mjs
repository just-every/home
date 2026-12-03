#!/usr/bin/env node
// Prints the waitlist (migration 0006, POST /api/waitlist) in queue order:
// the front of the queue (a recognised invite code) first, then everyone
// else, each by when they first joined.
//
//   npm run waitlist                  local D1 (.wrangler/state)
//   npm run waitlist -- --remote      the production D1
//   npm run waitlist -- --limit 50    fewer rows (default 500)

import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const target = args.includes('--remote') ? '--remote' : '--local';
const limitAt = args.indexOf('--limit');
const limit = limitAt >= 0 ? Number(args[limitAt + 1]) : 500;
if (!Number.isInteger(limit) || limit < 1) {
  console.error('--limit takes a whole number');
  process.exit(1);
}

function query(sql) {
  const run = spawnSync(
    'npx',
    [
      'wrangler',
      'd1',
      'execute',
      'justevery',
      target,
      '--json',
      '--command',
      sql,
    ],
    { encoding: 'utf8' }
  );
  if (run.status !== 0) {
    console.error(run.stderr || run.stdout);
    process.exit(run.status ?? 1);
  }
  const [result] = JSON.parse(run.stdout);
  return result.results;
}

function table(title, rows, columns) {
  console.log(`\n${title}`);
  if (rows.length === 0) {
    console.log('  (none yet)');
    return;
  }
  const clip = value => {
    const text = String(value ?? '').replace(/\s+/g, ' ');
    return text.length > 60 ? `${text.slice(0, 59)}…` : text;
  };
  const widths = columns.map(column =>
    Math.max(column.length, ...rows.map(row => clip(row[column]).length))
  );
  const line = cells =>
    `  ${cells.map((cell, i) => cell.padEnd(widths[i])).join('  ')}`.trimEnd();
  console.log(line(columns));
  console.log(line(widths.map(width => '-'.repeat(width))));
  for (const row of rows) console.log(line(columns.map(c => clip(row[c]))));
}

console.log(`D1 "justevery" (${target.slice(2)})`);

const [counts] = query(
  'SELECT COUNT(*) AS total, COALESCE(SUM(priority), 0) AS front FROM waitlist'
);
console.log(
  `${counts.total} on the waitlist, ${counts.front} at the front of the queue`
);

table(
  `The queue (first ${limit})`,
  query(
    `SELECT ROW_NUMBER() OVER (ORDER BY priority DESC, created_at, id) AS place, IIF(priority = 1, 'front', '') AS queue, email, company, invite_code AS code, page, joins, created_at AS joined FROM waitlist ORDER BY priority DESC, created_at, id LIMIT ${limit}`
  ),
  ['place', 'queue', 'email', 'company', 'code', 'page', 'joins', 'joined']
);
