// The thirty-five tools: order, names, marks and colours, read from the site's own data (read-only links).
import { MARKS, TOOL_NAMES } from '/home/district-data.js';

export async function loadTools() {
  const all = await fetch('/data/tools.json').then((r) => r.json());
  const by = new Map(all.map((t) => [t.slug, t]));
  return MARKS.map((slug, i) => {
    const t = by.get(slug);
    return { index: i, slug, name: TOOL_NAMES[slug] || t.name, pastel: t.colors.pastel, accent: t.colors.accent, line: t.oneLine, fn: t.fn };
  });
}

export function loadMark(slug) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('mark failed: ' + slug));
    img.src = `/marks/${slug}.svg`;
  });
}
