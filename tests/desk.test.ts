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

test('desk: a signed read gets counts, bots left out, and no view id', async () => {
  const response = await deskUsage(PUBLIC)(
    request(`/api/desk/usage?at=${Date.now()}`, ours.privateKey),
    platform.env
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const text = await response.text();
  assert.ok(!text.includes(VIEW));
  const body = JSON.parse(text);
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
