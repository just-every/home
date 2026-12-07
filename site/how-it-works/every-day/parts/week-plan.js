// Week plan: the rooms of an example week drawn as a floor plan, lifted from powers-of-ten's "Every department,
// already at work" (depts-plan.js): each room washed in its colour over ruled floorboards, its name lettered on the
// floor (sentence case here, as the kit sets labels), its tools each at a desk seen from above with the tool's mark in
// the chair; hatched walls with a door into each room; a conveyor along each row of rooms with paper riding it.
// Returns the belts (for week.js to run paper along), each tool's desk position, and the drawing's size.

const NS = 'http://www.w3.org/2000/svg';
const INK = '#0b2660', SHEET = '#fffdf8';
const WO = 9, WI = 6, BH = 10;

function el(tag, attrs, parent){
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const tint = (h, k) => { const a = hex(h), b = hex('#f7f2e6'); return `rgb(${a.map((v, i) => Math.round(b[i] + (v - b[i]) * k)).join(',')})`; };

function hatch(defs, id, { angle = 0, pitch = 4, w = 0.75, op = 0.5, bg = null }){
  const p = el('pattern', { id, width: pitch, height: pitch, patternUnits: 'userSpaceOnUse', patternTransform: `rotate(${angle})` }, defs);
  if (bg) el('rect', { width: pitch, height: pitch, fill: bg }, p);
  el('line', { x1: 0, y1: pitch / 2, x2: pitch, y2: pitch / 2, stroke: INK, 'stroke-width': w, 'stroke-opacity': op }, p);
  return `url(#${id})`;
}

// rooms: [{ name, colour, tools: [{ slug, name }] }]
export function drawPlan(svg, rooms, { cols, RW, RH, marks }){
  svg.replaceChildren();
  const rows = Math.ceil(rooms.length / cols);
  const W = cols * RW, H = rows * RH;
  svg.setAttribute('viewBox', `${-WO} ${-WO} ${W + 2 * WO} ${H + 2 * WO}`);
  const defs = el('defs', {}, svg);
  const poche = hatch(defs, 'wk-poche', { angle: 45, pitch: 3.4, w: 0.8, op: 0.55, bg: '#e6dfcf' });
  const boards = hatch(defs, 'wk-boards', { angle: 0, pitch: 9, w: 0.7, op: 0.12 });
  const front = hatch(defs, 'wk-front', { angle: 90, pitch: 2.2, w: 1.1, op: 0.9, bg: '#2a3f70' });
  const rollers = hatch(defs, 'wk-rollers', { angle: 90, pitch: 5, w: 0.8, op: 0.45, bg: '#ece6d8' });

  const floors = el('g', {}, svg), furniture = el('g', {}, svg), beltG = el('g', {}, svg), walls = el('g', {}, svg);
  const sheetsG = el('g', {}, svg);
  const top = el('g', {}, svg);   // tags and the lifting sheet, drawn over everything (week.js)
  const beltY = (r) => r * RH + RH - 24;
  const desks = {};

  rooms.forEach((room, i) => {
    const r = Math.floor(i / cols), c = i % cols, x = c * RW, y = r * RH;
    el('rect', { x, y, width: RW, height: RH, fill: tint(room.colour, 0.42) }, floors);
    el('rect', { x, y, width: RW, height: RH, fill: boards }, floors);
    const nm = el('text', { x: x + 20, y: y + 32, fill: INK, 'font-size': 15, 'font-weight': 680, 'letter-spacing': '-0.01em', 'font-family': 'Inter, system-ui, sans-serif' }, floors);
    nm.textContent = room.name;
    el('path', { d: `M${x + 20},${y + 42}H${x + RW - 74}`, stroke: INK, 'stroke-width': 0.8, 'stroke-opacity': 0.35 }, floors);

    const n = room.tools.length, cw = (RW - 40) / n, w = Math.min(64, cw - 30);
    room.tools.forEach((t, k) => {
      const cx = x + 20 + cw * (k + 0.5), ty = y + 74;
      const g = el('g', {}, furniture);
      el('ellipse', { cx: cx + 3, cy: ty + 36, rx: w * 0.56, ry: 5, fill: INK, opacity: 0.1 }, g);
      el('rect', { x: cx - w / 2, y: ty + 24, width: w, height: 8, fill: front, stroke: INK, 'stroke-width': 1 }, g);
      el('rect', { x: cx - w / 2, y: ty, width: w, height: 24, fill: SHEET, stroke: INK, 'stroke-width': 1.2 }, g);
      el('rect', { x: cx - w * 0.22, y: ty + 3.5, width: w * 0.44, height: 4.5, rx: 1, fill: INK }, g);
      el('path', { d: `M${cx},${ty + 8}V${ty + 11}`, stroke: INK, 'stroke-width': 1.4 }, g);
      el('rect', { x: cx + w * 0.16, y: ty + 12, width: 9, height: 9, fill: '#fff', stroke: INK, 'stroke-width': 0.7, transform: `rotate(-8 ${cx + w * 0.16 + 4.5} ${ty + 16.5})` }, g);
      const cy = ty + 52, rr = 15;
      el('path', { d: `M${cx - rr - 4},${cy + 2}A${rr + 4},${rr + 4} 0 0 0 ${cx + rr + 4},${cy + 2}`, fill: 'none', stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
      el('circle', { cx, cy, r: rr, fill: SHEET, stroke: INK, 'stroke-width': 1.2 }, g);
      el('image', { href: `${marks}${t.slug}.svg`, x: cx - rr * 0.78, y: cy - rr * 0.78, width: rr * 1.56, height: rr * 1.56 }, g);
      const lb = el('text', { x: cx + rr + 9, y: cy + 4, fill: '#203c70', 'font-size': 11, 'font-weight': 600, 'font-family': 'Inter, system-ui, sans-serif' }, g);
      lb.textContent = t.name;
      desks[t.slug] = { x: cx, y: ty };
    });
  });

  // a conveyor along each row, chute to chute, through hatches in the walls
  const belts = [];
  for (let r = 0; r < rows; r++){
    const n = Math.min(cols, rooms.length - r * cols);
    const yb = beltY(r), xa = 24, xb = n * RW - 24;
    el('rect', { x: xa, y: yb - BH, width: xb - xa, height: 2 * BH, fill: rollers, stroke: INK, 'stroke-width': 1.2 }, beltG);
    for (const [cx, up] of [[xa, true], [xb, false]]){
      el('circle', { cx, cy: yb, r: BH + 5, fill: '#e6dfcf', stroke: INK, 'stroke-width': 1.4 }, beltG);
      el('circle', { cx, cy: yb, r: BH, fill: up ? '#3a4f7e' : INK }, beltG);
      el('path', { d: up ? `M${cx - 4},${yb + 2}L${cx},${yb - 3}L${cx + 4},${yb + 2}` : `M${cx - 4},${yb - 2}L${cx},${yb + 3}L${cx + 4},${yb - 2}`, fill: 'none', stroke: '#e6dfcf', 'stroke-width': 1.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, beltG);
    }
    belts.push({ y: yb, xa: xa + BH + 4, xb: xb - BH - 4, sheets: [] });
  }

  // walls with their thickness, a door into each room, hatches for the belt
  const wall = (x, y, w, h) => el('rect', { x, y, width: w, height: h, fill: poche, stroke: INK, 'stroke-width': 1.3 }, walls);
  const hWall = (y, x0, x1, t, gaps) => {
    let a = x0;
    gaps.forEach(([g0, g1]) => { if (g0 > a) wall(a, y - t / 2, g0 - a, t); a = g1; });
    if (x1 > a) wall(a, y - t / 2, x1 - a, t);
  };
  const vWall = (x, y0, y1, t, gaps) => {
    let a = y0;
    gaps.forEach(([g0, g1]) => { if (g0 > a) wall(x - t / 2, a, t, g0 - a); a = g1; });
    if (y1 > a) wall(x - t / 2, a, t, y1 - a);
  };
  for (let r = 0; r <= rows; r++){
    const n = Math.min(cols, rooms.length - Math.min(r, rows - 1) * cols);
    const gaps = [];
    if (r < rows) for (let c = 0; c < n; c++) gaps.push([c * RW + RW - 58, c * RW + RW - 30]);
    hWall(r * RH, -WO / 2, n * RW + WO / 2, r === 0 || r === rows ? WO : WI, gaps);
    if (r < rows) for (let c = 0; c < n; c++){
      const dx = c * RW + RW - 58, dy = r * RH + (r === 0 ? WO / 2 : WI / 2);
      el('path', { d: `M${dx},${dy}V${dy + 28}`, stroke: INK, 'stroke-width': 1.6 }, walls);
      el('path', { d: `M${dx},${dy + 28}A28,28 0 0 0 ${dx + 28},${dy}`, fill: 'none', stroke: INK, 'stroke-width': 0.8, 'stroke-dasharray': '3 2.5', 'stroke-opacity': 0.7 }, walls);
    }
  }
  for (let r = 0; r < rows; r++){
    const n = Math.min(cols, rooms.length - r * cols), yb = beltY(r);
    for (let c = 0; c <= n; c++){
      const outer = c === 0 || c === n;
      vWall(c * RW, r * RH - (r ? WI / 2 : WO / 2), (r + 1) * RH + (r + 1 === rows ? WO / 2 : WI / 2), outer ? WO : WI, outer ? [] : [[yb - BH - 3, yb + BH + 3]]);
      if (!outer) el('path', { d: `M${c * RW - WI / 2 - 1},${yb - BH - 3}H${c * RW + WI / 2 + 1}M${c * RW - WI / 2 - 1},${yb + BH + 3}H${c * RW + WI / 2 + 1}`, stroke: INK, 'stroke-width': 2.4 }, walls);
    }
  }

  // paper on the belts, each sheet with the tick it takes once it has passed a room's desks
  belts.forEach((b) => {
    const L = b.xb - b.xa, n = Math.max(2, Math.round(L / 100));
    for (let k = 0; k < n; k++){
      const g = el('g', {}, sheetsG);
      el('rect', { x: -7, y: -9, width: 14, height: 18, rx: 1, fill: '#fff', stroke: INK, 'stroke-width': 1 }, g);
      el('path', { d: 'M-4,-5H3M-4,-2H1.5', stroke: INK, 'stroke-width': 0.9 }, g);
      const tick = el('path', { d: 'M-3.5,3L-1,5.6L4,0.6', fill: 'none', stroke: INK, 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0 }, g);
      b.sheets.push({ g, tick, off: k / n });
    }
  });

  return { belts, desks, top, W, H, RW, el };
}
