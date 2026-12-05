// The homepage A/B test, in the page (assignment: src/worker/routes/home.ts; report: npm run ab:report). Added to
// every page by scripts/site/head.mjs; the pages themselves are not edited.
// - On every page: the ad parameters of the address a visitor lands on (utm_*, gclid, gbraid, wbraid) are kept for
//   this tab in sessionStorage, never a cookie, and added to a waitlist sign-up (POST /api/waitlist), so a sign-up
//   can be tied to the ad that brought it. A landing on /?v=<arm> marks the tab forced (sessionStorage too): its
//   sign-up is sent with ab_forced and the arm the page showed (ab_arm), and it sends no measures, so a browser in
//   the experiment that opens a ?v= link keeps its own arm and counts clean. (A browser that first came by ?v= holds
//   an f.<arm> cookie, and the Worker keeps all it does out of the experiment.) The kit's form posts a fixed body, so
//   this is added at fetch, for that one request.
// - On the homepage (an arm served at /, named by <meta name="ab-arm">), once the page is visible (not
//   prerendering): one view; the first use of the hero's main control ([data-ab-hero]: a click or tap on it, typing
//   or choosing in it, Enter or Space on it, or a mouse or pen drag of 12px that starts in it; never a touch scroll);
//   the first click on a way to the waitlist ([data-ab-cta]); and once per view, as late as the browser allows, the
//   deepest top-level section ([data-ab-section]) that came into view, by its place on the page. The Worker counts
//   them only for the arm in the browser's plain je_arm cookie (never for a forced f.<arm> one). Only the arm and what
//   happened are sent: no id of any kind. Missing marks count nothing.
// Measurement never gets in the visitor's way: every failure is dropped.
const AD_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid'];
const AD_STORE = 'je-ad';
const FORCED_STORE = 'je-ab-forced';
const DRAG = 12;
const HIDDEN_SEND_AFTER = 60_000;
const send = window.fetch.bind(window);
const arm = document.querySelector('meta[name="ab-arm"]')?.content;

function keepLanding() {
  const params = new URLSearchParams(location.search);
  const found = {};
  for (const key of AD_KEYS) {
    const value = params.get(key)?.trim();
    if (value) found[key] = value.slice(0, 200);
  }
  if (Object.keys(found).length) sessionStorage.setItem(AD_STORE, JSON.stringify(found));
  if (location.pathname === '/' && arm && params.get('v') === arm) sessionStorage.setItem(FORCED_STORE, arm);
}

function attribution() {
  const stored = JSON.parse(sessionStorage.getItem(AD_STORE) || '{}');
  const ad = stored && typeof stored === 'object' ? stored : {};
  const forced = sessionStorage.getItem(FORCED_STORE);
  return forced ? { ...ad, ab_forced: true, ab_arm: forced } : ad;
}

function attributeSignups() {
  window.fetch = function fetch(input, init) {
    try {
      const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
      if (url.origin === location.origin && url.pathname === '/api/waitlist' && init?.method === 'POST' && typeof init.body === 'string') {
        const extra = attribution();
        if (Object.keys(extra).length) init = { ...init, body: JSON.stringify({ ...JSON.parse(init.body), ...extra }) };
      }
    } catch {
      // sent as it was
    }
    return send(input, init);
  };
}

const beacon = (metric, extra) =>
  send('/api/events', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ kind: 'ab', arm, metric, ...extra }),
    keepalive: true,
    credentials: 'same-origin',
  }).catch(() => {});

/** The first use of the hero's main control, as a 'hero' beacon. */
function countHero() {
  let used = false;
  let press = null;
  const inHero = target => target?.closest?.('[data-ab-hero]');
  const use = () => {
    if (used) return;
    used = true;
    beacon('hero');
  };
  const on = (type, handler) => document.addEventListener(type, handler, { capture: true, passive: true });
  on('click', e => inHero(e.target) && use());
  on('input', e => inHero(e.target) && use());
  on('change', e => inHero(e.target) && use());
  on('keydown', e => (e.key === 'Enter' || e.key === ' ') && inHero(e.target) && use());
  on('pointerdown', e => {
    press = e.pointerType !== 'touch' && inHero(e.target) ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
  });
  on('pointermove', e => {
    if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) >= DRAG) use();
  });
  on('pointerup', () => (press = null));
  on('pointercancel', () => (press = null));
}

/**
 * The view's deepest section, sent once, as late as the browser allows. Where the browser keeps a request for the
 * page (fetchLater), the deepest so far is held there and replaced when the visitor goes deeper: it goes when the
 * page is left or closed, or after a minute hidden. Elsewhere it goes the first time the page is hidden or left.
 */
function countDepth() {
  const sections = [...document.querySelectorAll('[data-ab-section]')];
  if (!sections.length || !('IntersectionObserver' in window)) return;
  let deepest = -1;
  let held = null;
  let sent = false;
  const body = () => JSON.stringify({ kind: 'ab', arm, metric: 'depth', index: deepest });

  const hold = hidden => {
    if (sent || deepest < 0) return;
    if (held?.request.activated) {
      sent = true;
      return;
    }
    try {
      held?.abort.abort();
      const abort = new AbortController();
      const request = window.fetchLater('/api/events', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: body(),
        credentials: 'same-origin',
        signal: abort.signal,
        ...(hidden ? { activateAfter: HIDDEN_SEND_AFTER } : {}),
      });
      held = { abort, request };
    } catch {
      // not held: counts nothing
    }
  };
  const sendNow = () => {
    if (sent || deepest < 0) return;
    sent = true;
    // text/plain: Chrome refuses a beacon whose type is not CORS-safelisted; the Worker reads the body as JSON.
    navigator.sendBeacon('/api/events', new Blob([body()], { type: 'text/plain;charset=UTF-8' }));
  };
  const later = typeof window.fetchLater === 'function';

  // In view: its top has come up past the lower quarter of the screen (a tall, pinned stage counts too).
  const seen = new IntersectionObserver(
    entries => {
      const before = deepest;
      for (const entry of entries) {
        if (entry.isIntersecting) deepest = Math.max(deepest, sections.indexOf(entry.target));
      }
      if (later && deepest > before) hold(document.visibilityState === 'hidden');
    },
    { rootMargin: '0px 0px -25% 0px' }
  );
  for (const section of sections) seen.observe(section);
  if (later) {
    document.addEventListener('visibilitychange', () => hold(document.visibilityState === 'hidden'));
  } else {
    document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && sendNow());
    addEventListener('pagehide', sendNow);
  }
}

function count() {
  beacon('view');
  countHero();
  let ctaClicked = false;
  document.addEventListener(
    'click',
    e => {
      if (ctaClicked || !e.target?.closest?.('[data-ab-cta]')) return;
      ctaClicked = true;
      beacon('cta');
    },
    { capture: true, passive: true }
  );
  countDepth();
}

/** Runs `start` once the page is shown to someone: not while prerendering or in a background tab. */
function whenVisible(start) {
  const shown = () => document.visibilityState === 'visible' && !document.prerendering;
  if (shown()) return start();
  const check = () => {
    if (!shown()) return;
    document.removeEventListener('visibilitychange', check);
    document.removeEventListener('prerenderingchange', check);
    start();
  };
  document.addEventListener('visibilitychange', check);
  document.addEventListener('prerenderingchange', check);
}

for (const step of [
  keepLanding,
  attributeSignups,
  () => arm && location.pathname === '/' && !sessionStorage.getItem(FORCED_STORE) && whenVisible(count),
]) {
  try {
    step();
  } catch {
    // dropped
  }
}
