// Engraved numerals: draws each .numeral-art's figure (the text of its .numeral-n) as concentric contour lines
// inside Inter's own glyphs, in the element's colour. The text stays in the page for screen readers.
const SVG = 'http://www.w3.org/2000/svg';
const SIZE = 1000;      // font size in drawing units
const BASE = 760;       // the baseline
const PERIOD = 15;      // one line and one gap, measured inward from the outline
const GAP = 6.5;        // the paper between lines
const DEPTH = 12;       // lines drawn inward; past them the glyph stays open
let serial = 0;

const el = (name, attrs, parent) => {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (parent) parent.append(node);
  return node;
};

function draw(art) {
  const figure = art.querySelector('.numeral-n')?.textContent.trim();
  if (!figure) return;
  const id = `numeral-${++serial}`;
  const svg = el('svg', { 'aria-hidden': 'true', focusable: 'false' });
  const defs = el('defs', {}, svg);
  const glyphs = el('text', {
    id: `${id}-g`, x: 0, y: BASE, 'font-size': SIZE, 'font-weight': 760, 'letter-spacing': SIZE * -0.04,
    'font-family': 'Inter, system-ui, sans-serif', style: 'font-variant-numeric: lining-nums',
  }, defs);
  glyphs.textContent = figure;
  const clip = el('clipPath', { id: `${id}-c` }, defs);
  el('use', { href: `#${id}-g` }, clip);
  const mask = el('mask', { id: `${id}-m`, maskUnits: 'userSpaceOnUse' }, defs);
  art.append(svg);
  // Width from the laid-out text; height from the figures themselves (cap height, and a comma's tail).
  const box = glyphs.getBBox();
  const top = BASE - SIZE * 0.75;
  const bottom = BASE + SIZE * (/[,.]/.test(figure) ? 0.15 : 0.02);
  const view = [box.x - 4, top, box.width + 8, bottom - top];
  svg.setAttribute('viewBox', view.join(' '));
  ['x', 'y', 'width', 'height'].forEach((key, i) => mask.setAttribute(key, view[i]));
  // From the deepest line outward: hide a band, then show a narrower one. What survives is a line every PERIOD.
  for (let k = DEPTH; k >= 1; k--) {
    for (const [colour, width] of [['black', 2 * k * PERIOD], ['white', 2 * (k * PERIOD - GAP)]]) {
      el('use', { href: `#${id}-g`, fill: 'none', stroke: colour, 'stroke-width': width, 'stroke-linejoin': 'round' }, mask);
    }
  }
  el('rect', { x: view[0], y: view[1], width: view[2], height: view[3], fill: 'currentColor', mask: `url(#${id}-m)`, 'clip-path': `url(#${id}-c)` }, svg);
  art.classList.add('is-drawn');
}

export async function initNumerals(root = document) {
  const arts = [...root.querySelectorAll('.numeral-art')];
  if (!arts.length) return;
  await document.fonts.load(`760 ${SIZE}px Inter`);
  arts.forEach(draw);
}
