// The one read of GET /api/tokens ({ total, ratePerSecond, measuredAt }) for the About page's tally.
// Local servers have no such route, so nothing is fetched there.
const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

const valid = (j) => j && Number.isFinite(j.total) && j.total >= 0 && Number.isFinite(j.ratePerSecond) && j.ratePerSecond >= 0
  && typeof j.measuredAt === 'string' && !Number.isNaN(Date.parse(j.measuredAt));

let once = null;
// one read per page; null when it cannot be read
export function readTokens() {
  if (once) return once;
  const local = LOCAL.includes(location.hostname) || location.hostname.endsWith('.localhost') || location.protocol === 'file:';
  once = local ? Promise.resolve(null) : fetch('/api/tokens', { headers: { accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : null)).then((j) => (valid(j) ? j : null)).catch(() => null);
  return once;
}
