// Instant tool search: every typed word must prefix a word in the tool's name (10 points), the products it
// replaces (8), its group (4) or its card and catalogue lines (2). Plurals are folded and stop words dropped.
// Tools coming soon are searched the same way. Competitor names match but are never shown.

const STOP = new Set(['a', 'an', 'and', 'the', 'for', 'of', 'to', 'in', 'on', 'my', 'our', 'we', 'i', 'use',
  'using', 'with', 'tool', 'tools', 'app', 'apps', 'software', 'something', 'need', 'want', 'today', 'what', 'do', 'you']);

const fold = (w) => (w.length > 3 && w.endsWith('ies') ? `${w.slice(0, -3)}y`
  : w.length > 3 && w.endsWith('es') && /(ss|sh|ch|x)es$/.test(w) ? w.slice(0, -2)
  : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const split = (s) => (s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
// Both forms are kept, so a tool stays on the page while its plural is still being typed ("compani" for "companies").
const words = (s) => [...new Set(split(s).flatMap((w) => [w, fold(w)]))];
// Said of every tool here, so it tells none apart: "open source help desk" is a search for a help desk.
const EVERY = /\b(?:free|best|open[ -]?source|self[ -]?host(?:ed|ing)?|cloudflare(?: workers?)?|(?:an? )?alternatives?(?: (?:to|for))?|replacements?(?: for)?)\b/gi;
const FILLER = [...STOP, 'free', 'best', 'open', 'source', 'self', 'hosted', 'cloudflare', 'workers', 'alternative', 'replacement'];

export function prepare(tools) {
  return tools.map((t) => ({
    tool: t,
    fields: [[words(t.name), 10], [words((t.replaces || []).join(' ')), 8], [words(t.category), 4],
      [words(`${t.oneLine} ${t.searchLine || ''} ${t.fn || ''}`), 2]],
  }));
}

export function match(query, prepared) {
  const q = split((query || '').replace(EVERY, ' ')).filter((w) => !STOP.has(w));
  if (!q.length) return null;                          // nothing typed: show everything, no message
  const found = find(q, prepared), last = q[q.length - 1];
  if (found.length || !FILLER.some((w) => w.startsWith(last))) return found;
  return q.length > 1 ? find(q.slice(0, -1), prepared) : null;   // "help desk sof": the last word may become "software"
}

function find(q, prepared) {
  const out = [];
  for (const p of prepared) {
    let score = 0, all = true;
    for (const w of q) {
      let best = 0;
      const one = fold(w);
      for (const [ws, pts] of p.fields) if (pts > best && ws.some((x) => x.startsWith(w) || x.startsWith(one))) best = pts;
      if (!best) { all = false; break; }
      score += best;
    }
    if (all) out.push({ tool: p.tool, score });
  }
  return out.sort((a, b) => b.score - a.score || a.tool.order - b.tool.order);
}
