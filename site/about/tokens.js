// "Made with care and N tokens." The count comes from GET /api/tokens: { total, ratePerSecond, measuredAt }.
// It counts on at the measured rate for at most seven days after the measurement, then holds at the measured total.
// The measurement date is always shown, so a held number is never read as live.
// Without a reading from the endpoint or the footer, the line is shown without a number.
import { readTokens } from '../kit/js/tokens.js';   // the one read of GET /api/tokens (skipped on local servers)

const MAX_MS = 7 * 24 * 60 * 60 * 1000;
const digits = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

export async function initTokens(root = document.querySelector('[data-tokens]')) {
  if (!root) return;
  const line = root.querySelector('[data-tokens-line]');
  const date = root.querySelector('[data-tokens-date]');
  // no newer measurement here: show the count the footer carries (the build's last reading), held at its date
  const foot = document.querySelector('[data-tokens-foot]');
  const fromFoot = foot && { total: Number(foot.querySelector('.tokens-n').textContent.replace(/,/g, '')), ratePerSecond: 0, measuredAt: foot.dataset.counted };
  const snap = (await readTokens()) || fromFoot;
  if (!snap) { root.dataset.state = 'unread'; return; }

  const at = Date.parse(snap.measuredAt);
  const when = new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const held = snap === fromFoot || Date.now() - at > MAX_MS;
  const nowCount = () => Math.floor(snap.total + (snap.ratePerSecond * Math.min(Math.max(0, Date.now() - at), MAX_MS)) / 1000);

  const n = document.createElement('span');
  n.className = 'num';
  line.replaceChildren('Made with care and ', n, ' tokens.');
  const draw = () => { n.textContent = digits.format(held ? snap.total : nowCount()); };
  draw();
  date.textContent = held
    ? `Counted to ${when}.`
    : `Counted to ${when}, then counting on at the measured rate.`;
  date.hidden = false;
  root.dataset.state = held ? 'held' : 'live';

  if (!held) {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let timer;
    const schedule = () => { clearInterval(timer); draw(); if (!document.hidden) timer = setInterval(draw, still.matches ? 30000 : 200); };
    schedule();
    document.addEventListener('visibilitychange', schedule);
  }
}
