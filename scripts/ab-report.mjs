#!/usr/bin/env node
// The homepage A/B test's result (counts: migration 0007, src/server/ab/; numbers: ab-stats.mjs), over all days:
// per arm, the visitors assigned at random, page views, hero and call-to-action rates (per view), how many views
// reached the page's last marked section, sign-ups, the sign-up rate per visitor with its interval (at the test's
// corrected level), the verdict against control (none until every active arm has the planned visitors,
// src/ab/arms.json plan.visitorsPerArm), and apart from all of that the forced visitors (?v=) and their sign-ups.
// Crawlers are never counted. A rate whose page has no mark of that kind and no counts shows "no mark" (hero and
// cta marks: this clone's variations/<id>/ or site/index.html; sections: src/ab/sections.json).
//
//   npm run ab:report                      local D1 (.wrangler/state)
//   npm run ab:report -- --remote          the production D1
//   npm run ab:report -- --days 14         also each of the last 14 days' activity (all arms)
//   npm run ab:report -- --json            the same, as JSON

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { summarise } from './ab-stats.mjs';
import {
  CONTROL,
  ROOT,
  SITE,
  VARIATIONS,
  readAbConfig,
} from './site/paths.mjs';

const args = process.argv.slice(2);
const remote = args.includes('--remote');
const asJson = args.includes('--json');
const daysAt = args.indexOf('--days');
const days = daysAt >= 0 ? Number(args[daysAt + 1]) : null;
if (days !== null && (!Number.isInteger(days) || days < 1)) {
  console.error('--days takes a whole number');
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
      remote ? '--remote' : '--local',
      '--json',
      '--command',
      sql,
    ],
    { encoding: 'utf8', cwd: ROOT }
  );
  if (run.status !== 0) {
    console.error(run.stderr || run.stdout);
    process.exit(run.status ?? 1);
  }
  return JSON.parse(run.stdout)[0].results;
}

const rows = query(
  'SELECT day, arm, measure, SUM(n) AS n FROM ab_counts GROUP BY day, arm, measure'
);
const DAILY = [
  'assigned',
  'view',
  'hero',
  'cta',
  'signup',
  'forced',
  'forced_signup',
];
const daily = days
  ? query(
      `SELECT day, ${DAILY.map(m => `SUM(IIF(measure = '${m}', n, 0)) AS ${m}`).join(', ')}
         FROM ab_counts WHERE day >= strftime('%Y-%m-%d', 'now', '-${days - 1} days')
         GROUP BY day ORDER BY day`
    )
  : null;

const sections = JSON.parse(
  readFileSync(join(ROOT, 'src/ab/sections.json'), 'utf8')
);
const { arms, alpha, confidence, compared, plan, distinguishable } = summarise(
  rows,
  readAbConfig(),
  sections,
  CONTROL
);
const seen = rows.map(row => row.day).sort();
const window = { first: seen[0] ?? null, last: seen.at(-1) ?? null };

/** Which hero and call-to-action marks an arm's page in this clone carries. */
function marks(arm) {
  const file =
    arm === CONTROL
      ? join(SITE, 'index.html')
      : join(VARIATIONS, arm, 'index.html');
  const html = existsSync(file) ? readFileSync(file, 'utf8') : '';
  return {
    hero: html.includes('data-ab-hero'),
    cta: html.includes('data-ab-cta'),
  };
}

if (asJson) {
  console.log(
    JSON.stringify(
      {
        database: remote ? 'remote' : 'local',
        window,
        alpha,
        confidence,
        compared,
        plan,
        arms,
        distinguishable,
        daily,
      },
      null,
      2
    )
  );
  process.exit(0);
}

const pct = value =>
  value === null || value === undefined ? '-' : `${(100 * value).toFixed(1)}%`;
const table = (columns, items) => {
  const cells = items.map(item => columns.map(([, get]) => String(get(item))));
  const widths = columns.map(([title], i) =>
    Math.max(title.length, ...cells.map(row => row[i].length))
  );
  const line = row =>
    row
      .map((cell, i) =>
        i === 0 ? cell.padEnd(widths[i]) : cell.padStart(widths[i])
      )
      .join('  ');
  console.log(`  ${line(columns.map(([title]) => title))}`);
  for (const row of cells) console.log(`  ${line(row)}`);
};
const rate = (arm, kind) =>
  !marks(arm.arm)[kind] && !arm[kind] ? 'no mark' : pct(arm.rates[kind]);
const deepest = arm => {
  const last = arm.sections.at(-1);
  return last ? `${last.name} ${pct(last.reach)}` : 'no mark';
};

console.log(
  `Homepage A/B test, ${remote ? 'production' : 'local'} D1, all days` +
    (window.first
      ? ` (${window.first} to ${window.last}, UTC)`
      : ' (no counts yet)')
);
console.log(
  'Visitors were assigned at random; hero and cta are shares of views; last section: share of views that'
);
console.log(
  `reached the page's last marked section; sign-up rate: per visitor, with its ${(100 * confidence).toFixed(1)}% interval (the test's`
);
console.log(
  'corrected level, not 95%: do not compare intervals by eye). Forced (?v=) is apart, in no rate.\n'
);
table(
  [
    ['arm', arm => arm.arm],
    ['weight', arm => arm.weight ?? 'gone'],
    ['visitors', arm => arm.visitors],
    ['views', arm => arm.views],
    ['hero', arm => rate(arm, 'hero')],
    ['cta', arm => rate(arm, 'cta')],
    ['last section', deepest],
    ['sign-ups', arm => arm.signups],
    [
      `sign-up rate (${(100 * confidence).toFixed(1)}%)`,
      arm => {
        if (!arm.visitors) return '-';
        const interval = arm.rates.signupInterval;
        return interval
          ? `${pct(arm.rates.signup)} (${pct(interval[0])}-${pct(interval[1])})`
          : `${pct(arm.rates.signup)} (!)`;
      },
    ],
    [
      'vs control',
      arm => {
        const { verdict, p } = arm.versusControl;
        return p === undefined
          ? verdict
          : `${verdict} (p=${p < 0.001 ? '<0.001' : p.toFixed(3)})`;
      },
    ],
    ['forced', arm => arm.forced.visitors],
    ['forced sign-ups', arm => arm.forced.signups],
  ],
  arms
);

const reached = arms.filter(arm => arm.sections.length && arm.views);
if (reached.length) {
  console.log(
    '\nHow far down the views got (share of views reaching each section)'
  );
  for (const arm of reached) {
    console.log(
      `  ${arm.arm}: ${arm.sections.map(section => `${section.name} ${pct(section.reach)}`).join(', ')}`
    );
  }
}
console.log('');
const test = `two-sided, Bonferroni alpha ${alpha.toFixed(4)} over ${compared} arms`;
if (!plan.reachedOn) {
  console.log(
    `No verdicts yet: the plan is ${plan.visitorsPerArm} visitors in every active arm (src/ab/arms.json), and the fewest has ${plan.fewest}.`
  );
  console.log(
    'A lead before then is noise more often than not: with thirteen arms and a daily look, stopping early finds a false winner often.'
  );
} else {
  console.log(
    `Verdicts are judged once, on the counts up to ${plan.reachedOn}, when every active arm had ${plan.visitorsPerArm} visitors (${test}).`
  );
  console.log(
    distinguishable.length
      ? `Different from control: ${arms
          .filter(arm => distinguishable.includes(arm.arm))
          .map(arm => `${arm.arm} ${arm.versusControl.verdict}`)
          .join(', ')}.`
      : "No arm's sign-up rate is different from control's."
  );
}
console.log(
  "The best-looking arm's rate is biased upward (it was picked for looking best): re-test the winner against control"
);
console.log('before trusting the size of its lift.');
if (arms.some(arm => arm.incomplete)) {
  console.log(
    '(!) More sign-ups than visitors counted, which the cookie rules should make impossible: that arm judges nothing.'
  );
}

if (daily) {
  console.log(`\nActivity by day, all arms (last ${days} days, UTC)`);
  table(
    [
      ['day', row => row.day],
      ['assigned', row => row.assigned],
      ['views', row => row.view],
      ['hero', row => row.hero],
      ['cta', row => row.cta],
      ['sign-ups', row => row.signup],
      ['forced', row => row.forced],
      ['forced sign-ups', row => row.forced_signup],
    ],
    daily
  );
}
