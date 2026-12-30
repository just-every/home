// The tools directory: search filters the grid as you type; chips narrow it to a part of the business and to
// released or coming soon; Ask sends the query to the match service; the suggestion form posts to /api/suggest.
// Addresses: ?q=<words> prefills the search, ?c=<area> picks a part of the business, ?s=out|soon a status,
// ?tool=<slug> marks that tool's card and brings it into view (the homepage links here that way). The head's ring of
// marks shows what the search and chips leave, and choosing a mark finds its card the same way.
import { TOOLS } from '../data/tools.js';
import { prepare, match } from '../kit/js/tool-search.js';
import { wireRing } from './parts/ring.js';

const $ = (s) => document.querySelector(s);
const bySlug = new Map(TOOLS.map((t) => [t.slug, t]));
const prepared = prepare(TOOLS);
const cards = [...document.querySelectorAll('.tool-card')];
const groups = [...document.querySelectorAll('.tool-group')];
const areaChips = [...document.querySelectorAll('.chip[data-area]')];
const statusChips = [...document.querySelectorAll('.chip[data-status]')];
const input = $('#q'), status = $('#search-status');
const askForm = $('#tool-search');
const askButton = askForm.querySelector('button[type=submit]');
const params = new URLSearchParams(location.search);
const cardOf = (slug) => cards.find((card) => card.dataset.slug === slug);
const targetCard = cardOf(params.get('tool'));
const state = {
  q: params.get('q') || '',
  area: params.get('c') || '',
  status: params.get('s') || '',
  tool: targetCard?.dataset.slug || '',
};
let askRequest;
if (!areaChips.some((c) => c.dataset.area === state.area)) state.area = '';
if (!['out', 'soon'].includes(state.status)) state.status = '';

function keepAddress() {
  const url = new URL(location.href);
  for (const [key, value] of Object.entries({ q: state.q.trim(), c: state.area, s: state.status, tool: state.tool })) {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  }
  if (url.href !== location.href) history.replaceState(null, '', url);
}

function apply() {
  askRequest?.abort();
  askRequest = undefined;
  askButton.disabled = false;
  const hits = match(state.q, prepared);
  const ok = hits ? new Set(hits.map((h) => h.tool.slug)) : null;
  let shown = 0;
  for (const card of cards) {
    const t = bySlug.get(card.dataset.slug);
    const on = (!ok || ok.has(t.slug)) && (!state.area || t.area === state.area)
      && (!state.status || (state.status === 'out') === t.released);
    card.hidden = !on;
    if (on) shown++;
  }
  if (state.tool && cardOf(state.tool).hidden) state.tool = '';
  for (const card of cards) {
    const on = !card.hidden, target = card.dataset.slug === state.tool;
    card.classList.toggle('is-target', target);
    const mark = ringMarks.get(card.dataset.slug);
    mark.classList.toggle('is-off', !on);
    mark.classList.toggle('is-target', target);
  }
  groups.forEach((g) => { g.hidden = !g.querySelector('.tool-card:not([hidden])'); });
  areaChips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.area === state.area)));
  statusChips.forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.status === state.status)));
  $('#ask-answer').hidden = true;

  const nr = $('#no-result');
  if (hits && !hits.length) {
    status.textContent = '';
    nr.hidden = false;
    nr.querySelector('h2').textContent = `Nothing yet for "${state.q.trim()}".`;
    $('#suggest-it').onclick = () => { document.querySelector('#suggest-form [name=product]').value = state.q.trim(); };
  } else {
    nr.hidden = true;
    const filtered = hits || state.area || state.status;
    status.textContent = filtered ? (shown ? `Showing ${shown} of ${TOOLS.length} tools.` : 'No tools match these filters.') : '';
  }
  keepAddress();
}

// the head's ring: choosing a mark finds its card (clearing the search and chips if they hide it)
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ringMarks = wireRing($('[data-tool-ring]'), (slug) => {
  const card = cardOf(slug);
  if (card.hidden) {
    state.q = ''; input.value = ''; state.area = ''; state.status = '';
  }
  state.tool = slug;
  apply();
  card.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'auto' : 'smooth' });
  card.querySelector('.tool-card-name a').focus({ preventScroll: true });
});

input.value = state.q;
input.addEventListener('input', () => { state.q = input.value; apply(); });
areaChips.forEach((c) => c.addEventListener('click', () => { state.area = c.dataset.area; apply(); }));
statusChips.forEach((c) => c.addEventListener('click', () => { state.status = c.dataset.status; apply(); }));
apply();

// ?tool=<slug>: the card the visitor came for
if (state.tool && !location.hash) targetCard.scrollIntoView({ block: 'center' });

// the bar shows its rule once it is holding at the top
const bar = $('.dir-bar');
if (bar && 'IntersectionObserver' in window) {
  const sentinel = document.createElement('div');
  bar.before(sentinel);
  new IntersectionObserver(([e]) => bar.classList.toggle('is-stuck', !e.isIntersecting)).observe(sentinel);
}

// ---- Ask: up to three suggestions from the match service (POST /api/match) ----
askForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const query = input.value.trim();
  if (!query || askRequest) return;
  const request = new AbortController();
  askRequest = request;
  askButton.disabled = true;
  $('#ask-answer').hidden = true;
  status.textContent = 'Looking through the tools…';
  try {
    const res = await fetch('/api/match', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ query }),
      signal: request.signal,
    });
    if (request.signal.aborted) return;
    if (res.status === 429) { status.textContent = 'Too many searches at once. Try again in a minute.'; return; }
    if (!res.ok) throw new Error(`match ${res.status}`);
    const { matches } = await res.json();
    if (request.signal.aborted) return;
    const list = $('#ask-answer ol');
    list.replaceChildren(...matches.filter((m) => bySlug.has(m.slug)).map((m) => {
      const t = bySlug.get(m.slug), li = document.createElement('li');
      li.innerHTML = '<a></a><p class="line"></p><p class="why"></p>';
      li.querySelector('a').href = `../${t.slug}/`; li.querySelector('a').textContent = t.name;
      li.querySelector('.line').textContent = t.oneLine; li.querySelector('.why').textContent = m.reason;
      return li;
    }));
    $('#ask-answer').hidden = !list.children.length;
    status.textContent = list.children.length ? ''
      : match(query, prepared)?.length && cards.some((c) => !c.hidden)
        ? 'None of the tools out now is a clear fit. The ones below match your words.'
        : 'No suggestions for that search.';
  } catch {
    if (!request.signal.aborted) {
      status.textContent = 'Suggestions are not available right now. The instant results below still work.';
    }
  } finally {
    if (askRequest === request) {
      askRequest = undefined;
      askButton.disabled = false;
    }
  }
});

// ---- the suggestion form (POST /api/suggest) ----
const form = $('#suggest-form'), fstatus = $('#suggest-status');
const send = form.querySelector('button[type=submit]');
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (send.disabled) return;
  const body = Object.fromEntries(new FormData(form));
  send.disabled = true;
  fstatus.textContent = '';
  try {
    const res = await fetch('/api/suggest', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (res.status === 429) { fstatus.textContent = 'Too many messages at once. Try again in a minute.'; return; }
    if (!res.ok || (await res.json().catch(() => null))?.ok !== true) throw new Error(`suggest ${res.status}`);
    const current = new FormData(form);
    if (Object.entries(body).every(([name, value]) => current.get(name) === value)) form.reset();
    fstatus.textContent = 'Thanks. Your suggestion is in.';
  } catch {
    fstatus.textContent = 'That did not send. Try again in a minute.';
  } finally {
    send.disabled = false;
  }
});
