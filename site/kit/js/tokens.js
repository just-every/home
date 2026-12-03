// The footer's "Made with care and N tokens. Counted to {date}." line.
// The build prints the last count it was given (build/pages.mjs TOKENS) with its date. Where the page's own origin
// serves GET /api/tokens ({ total, ratePerSecond, measuredAt }), a newer measurement replaces it: the measured total
// and its date, never a number counted on from a rate. Local servers have no such route, so nothing is fetched there.
const LOCAL = ['localhost', '127.0.0.1', '[::1]'];
const digits = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
const dateText = (ms) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

const valid = (j) => j && Number.isFinite(j.total) && j.total >= 0 && Number.isFinite(j.ratePerSecond) && j.ratePerSecond >= 0
  && typeof j.measuredAt === 'string' && !Number.isNaN(Date.parse(j.measuredAt));

let once = null;
// one read per page, shared by the footer and the About page's tally; null when it cannot be read
export function readTokens() {
  if (once) return once;
  const local = LOCAL.includes(location.hostname) || location.hostname.endsWith('.localhost') || location.protocol === 'file:';
  once = local ? Promise.resolve(null) : fetch('/api/tokens', { headers: { accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null)).then((j) => (valid(j) ? j : null)).catch(() => null);
  return once;
}

export async function initFootTokens(root = document) {
  const line = root.querySelector('[data-tokens-foot]');
  if (!line) return;
  const snap = await readTokens();
  if (!snap) return;
  const at = Date.parse(snap.measuredAt);
  if (at <= Date.parse(line.dataset.counted || 0)) return;   // the build's count is as new or newer
  line.querySelector('.tokens-n').textContent = digits.format(snap.total);
  line.querySelector('.tokens-date').textContent = dateText(at);
}
