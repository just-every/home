/**
 * The homepage A/B test through the Worker's public routes (GET /, POST
 * /api/events, POST /api/waitlist), against a real local D1 and rate limiter,
 * with the test's own arms (createWorker). Only the static asset server is
 * faked: it answers with the arm page's path in a <meta name="ab-arm">, so a
 * response shows which arm's page was served.
 *
 *   npm test
 */
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';

import { createWorker } from '../src/worker/index';

import { collectingContext, startPlatform, type Platform } from './platform';

const BROWSER =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const GOOGLEBOT =
  'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

/** Five arms; 'dropped' has weight 0. */
const worker = createWorker({
  weights: { control: 1, alpha: 1, beta: 2, gamma: 1, dropped: 0 },
  sections: {
    control: [],
    alpha: ['hero', 'close'],
    beta: [],
    gamma: [],
    dropped: [],
  },
});
const ASSIGNABLE = ['alpha', 'beta', 'control', 'gamma'];

let proxy: Platform;
let env: CloudflareEnv;
const { ctx, settled } = collectingContext();

const assets = {
  fetch: async (input: RequestInfo | URL) =>
    new Response(
      `<meta name="ab-arm" content="${new URL(String(input)).pathname}">`,
      {
        headers: {
          'content-type': 'text/html',
          etag: '"same-for-everyone"',
          'x-robots-tag': 'noindex',
        },
      }
    ),
} as unknown as Fetcher;

const call = (request: Request) => worker.fetch(request, env, ctx);

let address = 0;
/** A visit from its own address (the assignment count is rate limited per address). */
async function visit(path: string, headers: Record<string, string> = {}) {
  address += 1;
  const response = await call(
    new Request(`https://justevery.com${path}`, {
      headers: {
        'user-agent': BROWSER,
        'cf-connecting-ip': `198.18.${address >> 8}.${address & 255}`,
        ...headers,
      },
    })
  );
  const page = await response.text();
  const served = page.match(/content="([^"]*)"/)?.[1] ?? '';
  return {
    status: response.status,
    arm: served === '/' ? 'control' : served.replace(/^\/h\/|\/$/g, ''),
    stored:
      response.headers.get('set-cookie')?.match(/je_arm=([^;]+)/)?.[1] ?? null,
    headers: response.headers,
  };
}

async function counts() {
  await settled();
  const { results } = await proxy.env.DB.prepare(
    'SELECT arm, measure, n FROM ab_counts ORDER BY arm, measure'
  ).all<{ arm: string; measure: string; n: number }>();
  return results;
}

before(async () => {
  proxy = await startPlatform();
  env = { ...proxy.env, ASSETS: assets };
});

beforeEach(async () => {
  await settled();
  await proxy.env.DB.prepare('DELETE FROM ab_counts').run();
});

after(async () => {
  await proxy.dispose();
});

test('home: a browser holds a counted arm or none; ?v= is forced and counted apart; a stored arm sticks whatever its weight; crawlers are served alike and never stored', async () => {
  const seen = new Map<string, number>();
  for (let i = 0; i < 300; i += 1) {
    const first = await visit('/');
    assert.equal(first.status, 200);
    assert.equal(first.stored, first.arm, 'the arm is stored as served');
    assert.equal(first.headers.get('cache-control'), 'private, no-store');
    for (const name of ['etag', 'x-robots-tag', 'cf-cache-status']) {
      assert.equal(first.headers.get(name), null, name);
    }
    seen.set(first.arm, (seen.get(first.arm) ?? 0) + 1);
  }
  assert.deepEqual(
    [...seen.keys()].sort(),
    ASSIGNABLE,
    'weight 0 is never assigned'
  );
  assert.ok(seen.get('beta')! > seen.get('alpha')!, 'weight 2 beats weight 1');
  assert.deepEqual(
    Object.fromEntries((await counts()).map(row => [row.arm, row.n])),
    Object.fromEntries(seen)
  );
  await proxy.env.DB.prepare('DELETE FROM ab_counts').run();

  const kept = await visit('/', { cookie: 'je_arm=dropped' });
  assert.deepEqual([kept.arm, kept.stored], ['dropped', null]);

  // ?v= on a browser with no arm: forced from then on, never the experiment's.
  const forced = await visit('/?v=gamma');
  assert.deepEqual([forced.arm, forced.stored], ['gamma', 'f.gamma']);
  const back = await visit('/', { cookie: 'je_arm=f.gamma' });
  assert.deepEqual([back.arm, back.stored], ['gamma', null]);
  // ?v= on a browser in the experiment: shown, its own arm untouched.
  const peek = await visit('/?v=gamma', { cookie: 'je_arm=alpha' });
  assert.deepEqual([peek.arm, peek.stored], ['gamma', null]);
  const unknown = await visit('/?v=nope', { cookie: 'je_arm=alpha' });
  assert.deepEqual([unknown.arm, unknown.stored], ['alpha', null]);
  const malformed = await visit('/', { cookie: 'je_arm=f.nope' });
  assert.equal(malformed.stored, malformed.arm, 'a bad value is no cookie');

  const crawled = new Set<string>();
  for (let i = 0; i < 40; i += 1) {
    const crawler = await visit('/', { 'user-agent': GOOGLEBOT });
    assert.equal(crawler.stored, null);
    crawled.add(crawler.arm);
  }
  assert.ok(crawled.size > 1, 'crawlers get arms at random like anyone');

  const prefetch = await visit('/', { 'sec-purpose': 'prefetch' });
  assert.equal(prefetch.stored, prefetch.arm, 'a prefetch is a visit');
  const head = await call(
    new Request('https://justevery.com/', {
      method: 'HEAD',
      headers: { 'user-agent': BROWSER, 'cf-connecting-ip': '198.18.200.1' },
    })
  );
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('set-cookie'), null, 'a HEAD stores nothing');

  // Over the assignment limit (10 a minute per address): served, not stored.
  const crowd = [];
  for (let i = 0; i < 12; i += 1) {
    crowd.push(await visit('/', { 'cf-connecting-ip': '198.18.201.1' }));
  }
  assert.equal(crowd.filter(one => one.stored).length, 10);
  assert.ok(crowd.every(one => one.status === 200));

  const rows = await counts();
  const sum = (measure: string) =>
    rows
      .filter(row => row.measure === measure)
      .reduce((total, row) => total + row.n, 0);
  assert.deepEqual(
    rows.filter(row => row.measure === 'forced'),
    [{ arm: 'gamma', measure: 'forced', n: 1 }]
  );
  assert.equal(sum('assigned'), 1 + 1 + 10, 'one per plain cookie set');
});

test('home: when counting fails (the counts table is gone), / still answers with a page and a cookie, and a sign-up still saves', async () => {
  await proxy.env.DB.prepare(
    'ALTER TABLE ab_counts RENAME TO ab_counts_away'
  ).run();
  try {
    const first = await visit('/');
    assert.equal(first.status, 200);
    assert.ok(ASSIGNABLE.includes(first.arm));
    assert.equal(first.stored, first.arm);

    const joined = await call(
      new Request('https://justevery.com/api/waitlist', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'cf-connecting-ip': '198.51.100.62',
          cookie: `je_arm=${first.arm}`,
        },
        body: JSON.stringify({ email: 'cy@example.com', website: '' }),
      })
    );
    assert.equal(joined.status, 201);
    await settled();
    const row = await proxy.env.DB.prepare(
      "SELECT arm FROM waitlist WHERE email = 'cy@example.com'"
    ).first();
    assert.deepEqual(row, { arm: first.arm });
  } finally {
    await proxy.env.DB.prepare(
      'ALTER TABLE ab_counts_away RENAME TO ab_counts'
    ).run();
  }
});

test('events: a view counts its view, hero, cta and deepest section, only for the arm in its plain cookie and known sections; forced browsers and crawlers count nothing', async () => {
  const beacon = (body: object, cookie?: string, agent = BROWSER) =>
    call(
      new Request('https://justevery.com/api/events', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'cf-connecting-ip': '198.51.100.60',
          'user-agent': agent,
          ...(cookie ? { cookie: `je_arm=${cookie}` } : {}),
        },
        body: JSON.stringify({ kind: 'ab', ...body }),
      })
    );

  for (const metric of ['view', 'view', 'hero', 'cta']) {
    assert.equal((await beacon({ arm: 'alpha', metric }, 'alpha')).status, 201);
  }
  assert.equal(
    (await beacon({ arm: 'alpha', metric: 'depth', index: 1 }, 'alpha')).status,
    201
  );
  assert.equal(
    (await beacon({ arm: 'control', metric: 'view' }, 'control')).status,
    201
  );
  // Accepted, not counted: forced, no cookie, another arm's page, a crawler.
  for (const [cookie, agent] of [
    ['f.control', BROWSER],
    [undefined, BROWSER],
    ['alpha', BROWSER],
    ['control', GOOGLEBOT],
  ] as const) {
    const sent = await beacon(
      { arm: 'control', metric: 'view' },
      cookie,
      agent
    );
    assert.equal(sent.status, 201);
  }

  for (const refused of [
    { arm: 'nope', metric: 'view' },
    { arm: 'control', metric: 'scroll' },
    { arm: 'alpha', metric: 'depth', index: 2 },
    { arm: 'alpha', metric: 'depth', index: 'close' },
    { arm: 'beta', metric: 'depth', index: 0 },
  ]) {
    const sent = await beacon(refused, refused.arm);
    assert.equal(sent.status, 400, JSON.stringify(refused));
  }

  assert.deepEqual(await counts(), [
    { arm: 'alpha', measure: 'cta', n: 1 },
    { arm: 'alpha', measure: 'depth:01', n: 1 },
    { arm: 'alpha', measure: 'hero', n: 1 },
    { arm: 'alpha', measure: 'view', n: 2 },
    { arm: 'control', measure: 'view', n: 1 },
  ]);
});

test('waitlist: a sign-up carries its arm, forced flag and ad parameters, and counts once, apart when forced', async () => {
  const join = (body: object, cookie?: string) =>
    call(
      new Request('https://justevery.com/api/waitlist', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'cf-connecting-ip': '198.51.100.61',
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify({ website: '', page: '/', ...body }),
      })
    );
  const ad = { utm_source: 'google', utm_campaign: 'launch', gclid: 'Cj0K' };

  assert.equal(
    (await join({ email: 'ann@example.com', ...ad }, 'je_arm=beta')).status,
    201
  );
  // Joining again keeps the first arm and ad, and is not a second sign-up.
  assert.equal(
    (await join({ email: 'ann@example.com' }, 'je_arm=control')).status,
    200
  );
  // A browser that came by ?v= (f. cookie) is forced, whatever the tab sends.
  assert.equal(
    (await join({ email: 'fay@example.com' }, 'je_arm=f.gamma')).status,
    201
  );
  // A ?v= tab in a browser assigned beta: forced, on the arm it was shown.
  assert.equal(
    (
      await join(
        { email: 'gil@example.com', ab_forced: true, ab_arm: 'alpha' },
        'je_arm=beta'
      )
    ).status,
    201
  );
  // Ad fields never cost a sign-up: not text is dropped, too long is cut.
  assert.equal(
    (
      await join({
        email: 'bo@example.com',
        utm_source: 42,
        utm_medium: ['x'],
        gbraid: 'g'.repeat(500),
        wbraid: 'w1',
      })
    ).status,
    201
  );

  const { results } = await proxy.env.DB.prepare(
    `SELECT email, arm, ab_forced, utm_source, utm_medium, utm_campaign, gclid,
            length(gbraid) AS gbraid, wbraid
       FROM waitlist
      WHERE email IN ('ann@example.com', 'bo@example.com', 'fay@example.com', 'gil@example.com')
      ORDER BY email`
  ).all();
  const none = {
    utm_source: null,
    utm_medium: null,
    utm_campaign: null,
    gclid: null,
    gbraid: null,
    wbraid: null,
  };
  assert.deepEqual(results, [
    { email: 'ann@example.com', arm: 'beta', ab_forced: 0, ...none, ...ad },
    {
      email: 'bo@example.com',
      arm: null,
      ab_forced: 0,
      ...none,
      gbraid: 200,
      wbraid: 'w1',
    },
    { email: 'fay@example.com', arm: 'gamma', ab_forced: 1, ...none },
    { email: 'gil@example.com', arm: 'alpha', ab_forced: 1, ...none },
  ]);
  assert.deepEqual(await counts(), [
    { arm: 'alpha', measure: 'forced_signup', n: 1 },
    { arm: 'beta', measure: 'signup', n: 1 },
    { arm: 'gamma', measure: 'forced_signup', n: 1 },
  ]);
});
