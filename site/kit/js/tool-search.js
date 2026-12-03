// Instant tool search: every typed word must prefix a word in the tool's name (10 points), the products it
// replaces (8), its group (4) or its card and catalogue lines (2). Plurals are folded and stop words dropped.
// Tools coming soon are searched the same way. Competitor names match but are never shown.

const STOP = new Set(['a', 'an', 'and', 'the', 'for', 'of', 'to', 'in', 'on', 'my', 'our', 'we', 'i', 'use',
  'using', 'with', 'tool', 'tools', 'app', 'apps', 'software', 'something', 'need', 'want', 'today', 'what', 'do', 'you']);

const fold = (w) => (w.length > 3 && w.endsWith('ies') ? `${w.slice(0, -3)}y`
  : w.length > 3 && w.endsWith('es') && /(ss|sh|ch|x)es$/.test(w) ? w.slice(0, -2)
  : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
const words = (s) => (s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map(fold);

export function prepare(tools) {
  return tools.map((t) => ({
    tool: t,
    fields: [[words(t.name), 10], [words((t.replaces || []).join(' ')), 8], [words(t.category), 4],
      [words(`${t.oneLine} ${t.searchLine || ''} ${t.fn || ''}`), 2]],
  }));
}

export function match(query, prepared) {
  const q = words(query).filter((w) => !STOP.has(w));
  if (!q.length) return null;                          // nothing typed: show everything, no message
  const out = [];
  for (const p of prepared) {
    let score = 0, all = true;
    for (const w of q) {
      let best = 0;
      for (const [ws, pts] of p.fields) if (pts > best && ws.some((x) => x.startsWith(w))) best = pts;
      if (!best) { all = false; break; }
      score += best;
    }
    if (all) out.push({ tool: p.tool, score });
  }
  return out.sort((a, b) => b.score - a.score || a.tool.order - b.tool.order);
}
