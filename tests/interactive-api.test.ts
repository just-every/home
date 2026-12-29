/**
 * The site's endpoints through the Worker's fetch handler, against a
 * real local D1 and rate limiter (wrangler's platform proxy, in memory, with
 * migrations/ applied). Only the Anthropic API is faked, at fetch.
 *
 *   npm test
 */
import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';

import worker from '../src/worker/index';

import { collectingContext, startPlatform, type Platform } from './platform';

let proxy: Platform;
let env: CloudflareEnv;
const realFetch = globalThis.fetch;
let modelCalls: unknown[] = [];

/** The bindings the Worker runs with: the local ones, plus any overrides. */
function useEnv(overrides: Partial<CloudflareEnv>) {
  env = { ...proxy.env, ...overrides };
}

const call = (request: Request) =>
  worker.fetch(request, env, proxy.ctx as unknown as ExecutionContext);
const [contact, events, match, suggest, waitlist] = [
  call,
  call,
  call,
  call,
  call,
];

/** Claude's structured output for every request, as the Messages API sends it. */
function fakeClaude(output: object) {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.startsWith('https://api.anthropic.com/'))
      return realFetch(input, init);
    modelCalls.push(JSON.parse(String(init?.body)));
    return Response.json({
      id: 'msg_test',
      type: 'message',
      role: 'assistant',
      model: 'claude-sonnet-5-5',
      content: [{ type: 'text', text: JSON.stringify(output) }],
      stop_reason: 'end_turn',
      stop_sequence: null,
      usage: { input_tokens: 20, output_tokens: 40 },
    });
  }) as typeof fetch;
}

const post = (path: string, body: object, ip = '203.0.113.7') =>
  new Request(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
    body: JSON.stringify(body),
  });

before(async () => {
  proxy = await startPlatform();
});

after(async () => {
  globalThis.fetch = realFetch;
  await proxy.dispose();
});

beforeEach(() => {
  modelCalls = [];
});

test('match: Claude picks real products; a repeat comes from D1 with no model call', async () => {
  useEnv({ ANTHROPIC_API_KEY: 'sk-ant-test' });
  fakeClaude({
    matches: [
      { slug: 'dial', reason: 'Booking pages that check your live calendar.' },
    ],
  });

  const first = await match(
    post('/api/match', { query: 'We book client calls by email' })
  );
  assert.equal(first.status, 200);
  assert.deepEqual(await first.json(), {
    query: 'we book client calls by email',
    matches: [
      { slug: 'dial', reason: 'Booking pages that check your live calendar.' },
    ],
    cached: false,
  });
  const request = modelCalls[0] as { system: { cache_control?: object }[] };
  assert.ok(request.system[0]?.cache_control, 'the catalogue prompt is cached');

  const second = await match(
    post('/api/match', { query: '  we book client calls by email! ' })
  );
  assert.equal(((await second.json()) as { cached: boolean }).cached, true);
  assert.equal(modelCalls.length, 1);

  const { results } = await proxy.env.DB.prepare(
    'SELECT query, slugs, cache_hit FROM search_log ORDER BY id'
  ).all();
  assert.deepEqual(results, [
    { query: 'we book client calls by email', slugs: 'dial', cache_hit: 0 },
    { query: 'we book client calls by email', slugs: 'dial', cache_hit: 1 },
  ]);
});

test('match: without an Anthropic key a new query fails honestly', async () => {
  useEnv({ ANTHROPIC_API_KEY: undefined });
  const response = await match(
    post('/api/match', { query: 'payroll' }, '203.0.113.8')
  );
  assert.equal(response.status, 503);
  assert.equal(
    ((await response.json()) as { error: { code: string } }).error.code,
    'not_configured'
  );
  assert.equal(modelCalls.length, 0);
});

test('suggest: stores the row, refuses the honeypot, then rate limits', async () => {
  useEnv({});
  // Local rate-limit windows follow the wall clock; keep the burst inside one.
  const left = 60_000 - (Date.now() % 60_000);
  if (left < 8_000)
    await new Promise(resolve => setTimeout(resolve, left + 100));
  const ip = '198.51.100.4';
  const ok = await suggest(
    post(
      '/api/suggest',
      {
        product: 'Payroll',
        note: 'Twelve people',
        email: 'a@example.com',
        website: '',
      },
      ip
    )
  );
  assert.equal(ok.status, 201);

  const bot = await suggest(
    post('/api/suggest', { product: 'Spam', website: 'http://spam.test' }, ip)
  );
  assert.equal(bot.status, 400);

  const { results } = await proxy.env.DB.prepare(
    'SELECT product, note, email FROM suggestions'
  ).all();
  assert.deepEqual(results, [
    { product: 'Payroll', note: 'Twelve people', email: 'a@example.com' },
  ]);

  const statuses: number[] = [];
  for (let i = 0; i < 10; i += 1) {
    statuses.push(
      (await suggest(post('/api/suggest', { product: `Tool ${i}` }, ip))).status
    );
  }
  assert.deepEqual(statuses.slice(0, 9), Array(9).fill(201));
  assert.equal(statuses[9], 429);
});

test('contact: stores the message, refuses the honeypot and bad input, then rate limits', async () => {
  useEnv({});
  const left = 60_000 - (Date.now() % 60_000);
  if (left < 8_000)
    await new Promise(resolve => setTimeout(resolve, left + 100));
  const ip = '198.51.100.9';
  const send = (body: object) => contact(post('/api/contact', body, ip));
  const message = { email: 'a@example.com', message: 'Hello there' };

  assert.equal(
    (await send({ ...message, name: 'Ada', topic: 'maker', website: '' }))
      .status,
    201
  );
  assert.equal(
    (await send({ ...message, website: 'http://spam.test' })).status,
    400
  );
  assert.equal((await send({ message: 'No email' })).status, 400);
  assert.equal((await send({ email: 'a@example.com' })).status, 400);

  const { results } = await proxy.env.DB.prepare(
    'SELECT topic, name, email, message FROM contact_messages'
  ).all();
  assert.deepEqual(results, [
    {
      topic: 'maker',
      name: 'Ada',
      email: 'a@example.com',
      message: 'Hello there',
    },
  ]);

  const statuses: number[] = [];
  for (let i = 0; i < 10; i += 1) statuses.push((await send(message)).status);
  assert.deepEqual(statuses.slice(0, 9), Array(9).fill(201));
  assert.equal(statuses[9], 429);
});

test('contact: a project message gets the full 5,000 characters, and its topic line alone is not a message', async () => {
  useEnv({});
  const email = 'project@example.com';
  const line = 'Topic: Bring your project\n\n';
  const send = async (message: string) =>
    (await contact(post('/api/contact', { email, message }, '198.51.100.10')))
      .status;

  assert.equal(await send(line + 'x'.repeat(5000)), 201);
  assert.equal(await send(line + 'x'.repeat(5001)), 400);
  assert.equal(await send('x'.repeat(5001)), 400);
  assert.equal(await send(`${line}   `), 400);

  const { results } = await proxy.env.DB.prepare(
    'SELECT message FROM contact_messages WHERE email = ?1'
  )
    .bind(email)
    .all();
  assert.deepEqual(results, [{ message: line + 'x'.repeat(5000) }]);
});

test('waitlist: joins, a valid code moves an address to the front, joining again updates its row', async () => {
  useEnv({ WAITLIST_INVITE_CODES: 'SYDNEY26, other-code' });
  const join = async (body: object) => {
    const response = await waitlist(
      post('/api/waitlist', { website: '', ...body }, '198.51.100.30')
    );
    return { status: response.status, body: await response.json() };
  };

  assert.deepEqual(
    await join({ email: 'Ada@Example.com', company: 'Ada Ltd', page: '/' }),
    {
      status: 201,
      body: { ok: true, priority: false, invite: 'none', returning: false },
    }
  );
  assert.deepEqual(
    await join({ email: 'grace@example.com', code: '  sydney26 ', page: '/' }),
    {
      status: 201,
      body: { ok: true, priority: true, invite: 'accepted', returning: false },
    }
  );
  assert.deepEqual(
    await join({ email: 'ada@example.com', code: 'SYDNEY25', page: '/plans/' }),
    {
      status: 200,
      body: { ok: true, priority: false, invite: 'unknown', returning: true },
    }
  );
  assert.deepEqual(
    await join({ email: ' ada@example.com', code: 'Sydney26' }),
    {
      status: 200,
      body: { ok: true, priority: true, invite: 'accepted', returning: true },
    }
  );
  assert.equal((await join({ email: 'not an email' })).status, 400);

  const { results } = await proxy.env.DB.prepare(
    'SELECT email, company, invite_code, priority, page, joins FROM waitlist ORDER BY priority DESC, created_at, id'
  ).all();
  assert.deepEqual(results, [
    {
      email: 'ada@example.com',
      company: 'Ada Ltd',
      invite_code: 'Sydney26',
      priority: 1,
      page: '/',
      joins: 3,
    },
    {
      email: 'grace@example.com',
      company: null,
      invite_code: '  sydney26 ',
      priority: 1,
      page: '/',
      joins: 1,
    },
  ]);

  // With no codes configured, a typed code is never treated as recognised.
  useEnv({ WAITLIST_INVITE_CODES: undefined });
  assert.deepEqual(
    (await join({ email: 'lin@example.com', code: 'sydney26' })).body,
    {
      ok: true,
      priority: false,
      invite: 'unknown',
      returning: false,
    }
  );
});

test('events: stores page views and events without an IP; refuses unknown beacons', async () => {
  useEnv({});
  const view = '0b1c2d3e-4f50-4a6b-8c7d-9e0f1a2b3c4d';
  const beacon = (body: object) =>
    events(
      new Request('http://localhost/api/events', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'cf-connecting-ip': '198.51.100.20',
          'user-agent':
            'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148',
        },
        body: JSON.stringify(body),
      })
    );

  const pageView = {
    kind: 'view',
    view_id: view,
    path: '/#vol-uptime',
    utm_source: 'x',
  };
  assert.equal((await beacon(pageView)).status, 201);
  const click = {
    kind: 'event',
    view_id: view,
    name: 'hero_cta',
    detail: 'uptime',
  };
  assert.equal((await beacon(click)).status, 201);

  assert.equal((await beacon({ ...click, view_id: 'nope' })).status, 400);
  assert.equal((await beacon({ ...click, name: 'scrolled' })).status, 400);
  // A page cannot claim that a form was sent.
  assert.equal((await beacon({ ...click, name: 'contact_sent' })).status, 400);
  assert.equal((await beacon({ ...pageView, path: undefined })).status, 400);
  assert.equal((await beacon({ ...click, kind: 'exposure' })).status, 400);

  const views = await proxy.env.DB.prepare(
    'SELECT view_id, path, utm_source, utm_campaign, device FROM page_views'
  ).all();
  assert.deepEqual(views.results, [
    {
      view_id: view,
      path: '/#vol-uptime',
      utm_source: 'x',
      utm_campaign: null,
      device: 'mobile',
    },
  ]);
  const stored = await proxy.env.DB.prepare(
    'SELECT view_id, name, detail FROM events WHERE view_id = ?1'
  )
    .bind(view)
    .all();
  assert.deepEqual(stored.results, [
    { view_id: view, name: 'hero_cta', detail: 'uptime' },
  ]);
});

test('forms: a saved form counts once, with nothing that was typed; a refused or repeated one does not', async () => {
  useEnv({});
  const { ctx, settled } = collectingContext();
  const send = async (path: string, body: object) => {
    const request = post(path, body, '198.51.100.40');
    const { status } = await worker.fetch(request, env, ctx);
    await settled();
    return status;
  };
  await proxy.env.DB.prepare('DELETE FROM events').run();

  const email = 'forms@example.com';
  assert.equal(await send('/api/contact', { email, message: 'Hello' }), 201);
  assert.equal(await send('/api/contact', { email }), 400);
  assert.equal(await send('/api/suggest', { product: 'Payroll' }), 201);
  assert.equal(await send('/api/waitlist', { email }), 201);
  assert.equal(await send('/api/waitlist', { email }), 200);

  const { results } = await proxy.env.DB.prepare(
    'SELECT name, detail FROM events ORDER BY name'
  ).all();
  assert.deepEqual(results, [
    { name: 'contact_sent', detail: null },
    { name: 'suggestion_sent', detail: null },
    { name: 'waitlist_joined', detail: null },
  ]);
});

test('forms: a failure is counted by form and code, kept to a daily limit, and never changes the answer', async () => {
  useEnv({});
  const { ctx, settled } = collectingContext();
  const send = async (
    path: string,
    body: object,
    use: CloudflareEnv = env,
    agent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148'
  ) => {
    const request = post(path, body, '198.51.100.41');
    request.headers.set('user-agent', agent);
    const { status } = await worker.fetch(request, use, ctx);
    await settled();
    return status;
  };
  const failures = async () => {
    const { results } = await proxy.env.DB.prepare(
      "SELECT detail, COUNT(*) AS n FROM events WHERE name = 'form_failed' GROUP BY detail ORDER BY detail"
    ).all<{ detail: string; n: number }>();
    return Object.fromEntries(results.map(({ detail, n }) => [detail, n]));
  };
  await proxy.env.DB.prepare('DELETE FROM events').run();

  const email = 'failed@example.com';
  const filled = { email, website: 'https://example.com' };
  assert.equal(await send('/api/waitlist', filled), 400);
  assert.equal(await send('/api/waitlist', { email: 'nope' }), 400);
  assert.equal(await send('/api/suggest', {}), 400);
  assert.equal(await send('/api/match', {}), 400);
  // A sign-up that breaks on our side.
  const broken = { ...env, WAITLIST_RATE_LIMITER: undefined };
  assert.equal(
    await send('/api/waitlist', { email }, broken as unknown as CloudflareEnv),
    503
  );
  // Known programs are answered and not counted.
  assert.equal(await send('/api/contact', {}, env, 'curl/8.7.1'), 400);
  assert.deepEqual(await failures(), {
    'ask invalid_request': 1,
    'suggest invalid_request': 1,
    'waitlist invalid_request': 1,
    'waitlist not_configured': 1,
    'waitlist rejected': 1,
  });

  // No database: the visitor still gets the answer, and nothing throws.
  const noDb = { ...env, DB: undefined } as unknown as CloudflareEnv;
  assert.equal(await send('/api/waitlist', { email }, noDb), 503);

  await proxy.env.DB.prepare(
    `WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 60)
     INSERT INTO events (view_id, name, detail)
     SELECT 'x', 'form_failed', 'waitlist rejected' FROM n`
  ).run();
  assert.equal(await send('/api/waitlist', filled), 400);
  assert.equal((await failures())['waitlist rejected'], 61);

  // A page cannot claim that a form failed.
  const claim = {
    kind: 'event',
    view_id: crypto.randomUUID(),
    name: 'form_failed',
  };
  assert.equal(await send('/api/events', claim), 400);
});
