import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, type KeyObject } from 'node:crypto';
import { after, before, test } from 'node:test';

import worker from '@/worker/index';
import { deskUsage } from '@/worker/routes/desk';

import { collectingContext, startPlatform, type Platform } from './platform';

const ours = generateKeyPairSync('ed25519');
const theirs = generateKeyPairSync('ed25519');
const PUBLIC = ours.publicKey.export({ format: 'jwk' }).x as string;
const VIEW = '00000000-0000-4000-8000-00000000000';

let platform: Platform;
before(async () => {
  platform = await startPlatform();
  await platform.env.DB.batch([
    platform.env.DB.prepare(
      `INSERT INTO page_views (view_id, path, utm_source, device) VALUES
        ('${VIEW}1', '/plans/', 'HN', 'desktop'),
        ('${VIEW}2', '/plans/', NULL, 'mobile'),
        ('${VIEW}3', '/', NULL, 'bot')`
    ),
    platform.env.DB.prepare(
      `INSERT INTO events (view_id, name, detail) VALUES
        ('${VIEW}1', 'script_error', 'TypeError /js/ab.js:3:9'),
        ('${VIEW}2', 'script_error', 'TypeError /js/ab.js:3:9'),
        ('${VIEW}3', 'script_error', 'TypeError /js/bot.js:1:1')`
    ),
  ]);
});
after(() => platform.dispose());

function request(path: string, key: KeyObject | null, signedPath = path) {
  const headers = new Headers();
  if (key) {
    const signature = sign(null, Buffer.from(`GET\n${signedPath}`), key);
    headers.set('x-desk-signature', signature.toString('base64url'));
  }
  return new Request(`https://justevery.com${path}`, { headers });
}

async function usageCounts() {
  const response = await deskUsage(PUBLIC)(
    request(`/api/desk/usage?at=${Date.now()}`, ours.privateKey),
    platform.env
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const text = await response.text();
  assert.ok(!text.includes(VIEW));
  return JSON.parse(text);
}

test('desk: a signed read gets counts, bots left out, and no view id', async () => {
  const body = await usageCounts();
  assert.deepEqual(body.paths, [{ path: '/plans/', views: 2 }]);
  assert.deepEqual(body.sources, [{ source: 'hn', views: 1 }]);
  assert.equal(body.days.length, 2);
  assert.equal(body.events.length, 1);
  assert.equal(body.events[0].detail, 'TypeError /js/ab.js:3:9');
  assert.equal(body.events[0].count, 2);
  assert.equal(body.events[0].page, '/plans/');
  assert.equal(body.pages.length, 1);
  assert.match(body.pages[0].day, /^\d{4}-\d\d-\d\d$/);
  assert.equal(body.pages[0].path, '/plans/');
  assert.equal(body.pages[0].views, 2);
  assert.deepEqual(body.uptimePlacement, []);
});

test('desk: a tagged Uptime view and its first copy count on their own UTC days', async () => {
  const now = Date.now();
  const day = (ago: number) =>
    new Date(now - ago * 86_400_000).toISOString().slice(0, 10);
  const post = async (
    id: number,
    body: Record<string, string | null>,
    time: string,
    agent = 'Mozilla/5.0'
  ) => {
    const response = await worker.fetch(
      new Request('http://localhost/api/events', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'user-agent': agent },
        body: JSON.stringify({ view_id: VIEW + id, ...body }),
      }),
      platform.env,
      collectingContext().ctx
    );
    assert.equal(response.status, 201);
    // Replay each receipt on a finished UTC day in the local database.
    const table = body.kind === 'view' ? 'page_views' : 'events';
    await platform.env.DB.prepare(
      `UPDATE ${table} SET created_at = ? WHERE id = (SELECT MAX(id) FROM ${table})`
    )
      .bind(time)
      .run();
  };
  const view = {
    kind: 'view',
    path: '/uptime/#keep-h',
    utm_source: 'awesome-cloudflare-uptime',
  };
  const copy = { kind: 'event', name: 'command_copied', detail: 'uptime' };
  const late = day(1) + 'T12:00:00.000Z';
  await post(4, view, day(3) + 'T23:59:00.000Z');
  await post(4, view, day(3) + 'T23:59:01.000Z');
  await post(4, copy, day(2) + 'T00:01:00.000Z');
  await post(5, { ...view, path: '/uptime/' }, late);
  await post(6, view, late);
  await post(6, { ...view, utm_source: 'elsewhere' }, late);
  await post(7, view, late, 'Googlebot/2.1');
  await post(8, { ...view, utm_source: null }, late);
  for (const id of [4, 5, 6, 7, 8])
    await post(id, copy, day(1) + 'T12:01:00.000Z');

  assert.deepEqual((await usageCounts()).uptimePlacement, [
    { day: day(3), views: 1, copy_views: 0, latest_copy_landing_day: null },
    { day: day(2), views: 0, copy_views: 1, latest_copy_landing_day: day(3) },
    { day: day(1), views: 1, copy_views: 1, latest_copy_landing_day: day(1) },
  ]);
});

test('desk: refuses no signature, another key, an old time, no time and a changed address', async () => {
  const now = Date.now();
  const path = `/api/desk/usage?at=${now}`;
  const refused = {
    unsigned: request(path, null),
    'another key': request(path, theirs.privateKey),
    old: request(`/api/desk/usage?at=${now - 6 * 60 * 1000}`, ours.privateKey),
    'no time': request('/api/desk/usage', ours.privateKey),
    'changed query': request(`${path}&x=1`, ours.privateKey, path),
  };
  for (const [name, asked] of Object.entries(refused)) {
    const response = await deskUsage(PUBLIC)(asked, platform.env);
    assert.equal(response.status, 401, name);
    assert.ok(!(await response.text()).includes('plans'), name);
  }
});

test('desk: the live route refuses a key that is not the published one', async () => {
  const { ctx } = collectingContext();
  const response = await worker.fetch(
    request(`/api/desk/usage?at=${Date.now()}`, theirs.privateKey),
    platform.env,
    ctx
  );
  assert.equal(response.status, 401);
});
