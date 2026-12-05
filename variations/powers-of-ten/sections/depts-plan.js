// The departments drawn as a floor plan: the building's floors opened out flat. Each room is washed in its
// department's colour over ruled floorboards, its name lettered on the floor, its tools each sitting at a desk
// (the desk's top and dark front seen from above, a monitor and a sheet on it, the tool's mark in the chair). Walls
// are drawn with their thickness, hatched as a section is, with doors swung into the rooms; a conveyor runs along
// each row of rooms through hatches in the walls, from a chute where the work comes up to one where it goes down.
// Returns the belts (for depts.js to run paper along) and the call sheets.
import { svgEl } from './util.js';
import { INK, SHEET, VERM, inkDefs } from './ink.js';
import { TOOL_NAMES } from '../home/district-data.js';

// wall thickness (outer, inner), the conveyor's half width, a desk
const WO = 10, WI = 7, BH = 11;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const tint = (h, k) => { const a = hex(h), b = hex('#f7f2e6'); return `rgb(${a.map((v, i) => Math.round(b[i] + (v - b[i]) * k)).join(',')})`; };

export function drawPlan(svg, districts, { cols, RW, RH }){
  svg.replaceChildren();
  const rows = Math.ceil(districts.length / cols);
  const W = cols * RW, H = rows * RH;
  svg.setAttribute('viewBox', `${-WO} ${-WO} ${W + 2 * WO} ${H + 2 * WO}`);
  const { hatch } = inkDefs(svg, 'dp');
  const poche = hatch('poche', { angle: 45, pitch: 3.4, w: 0.8, op: 0.55, bg: '#e6dfcf' });
  const boards = hatch('boards', { angle: 0, pitch: 9, w: 0.7, op: 0.12 });
  const deskFront = hatch('front', { angle: 90, pitch: 2.2, w: 1.1, op: 0.9, bg: '#2a3f70' });
  const rollers = hatch('rollers', { angle: 90, pitch: 5, w: 0.8, op: 0.45, bg: '#ece6d8' });

  const floors = svgEl('g', {}, svg), furniture = svgEl('g', {}, svg), beltG = svgEl('g', {}, svg);
  const walls = svgEl('g', {}, svg), sheetsG = svgEl('g', {}, svg), calls = svgEl('g', {}, svg);
  const beltY = (r) => r * RH + RH - 40;
  const narrow = cols === 1;

  districts.forEach((d, i) => {
    const r = Math.floor(i / cols), c = i % cols, x = c * RW, y = r * RH;
    // the floor: wash, boards, the name lettered on it with the room's number
    svgEl('rect', { x, y, width: RW, height: RH, fill: tint(d.ink, 0.26) }, floors);
    svgEl('rect', { x, y, width: RW, height: RH, fill: boards }, floors);
    const nm = svgEl('text', { x: x + 50, y: y + 36, fill: '#06265c', 'font-size': narrow ? 15 : 16, 'font-weight': 700, 'letter-spacing': '0.14em', 'font-family': 'Inter, system-ui, sans-serif' }, floors);
    nm.textContent = d.name.toUpperCase();
    const no = svgEl('text', { x: x + 22, y: y + 36, fill: '#06265c', 'fill-opacity': 0.5, 'font-size': narrow ? 15 : 16, 'font-weight': 600, 'letter-spacing': '0.08em', 'font-family': 'Inter, system-ui, sans-serif' }, floors);
    no.textContent = String(i + 1).padStart(2, '0');
    svgEl('path', { d: `M${x + 22},${y + 45}H${x + RW - 80}`, stroke: INK, 'stroke-width': 0.8, 'stroke-opacity': 0.35 }, floors);

    // the desks, one per tool, each with its tool in the chair
    const n = d.tools.length, cw = (RW - 44) / Math.max(n, 3), w = Math.min(58, cw - 12);
    const x0 = x + 22 + (RW - 44 - cw * n) / 2;
    d.tools.forEach((t, k) => {
      const cx = x0 + cw * (k + 0.5), ty = y + 64;
      const g = svgEl('g', {}, furniture);
      svgEl('ellipse', { cx: cx + 3, cy: ty + 36, rx: w * 0.56, ry: 5, fill: INK, opacity: 0.1 }, g);
      svgEl('rect', { x: cx - w / 2, y: ty + 24, width: w, height: 8, fill: deskFront, stroke: INK, 'stroke-width': 1 }, g);
      svgEl('rect', { x: cx - w / 2, y: ty, width: w, height: 24, fill: SHEET, stroke: INK, 'stroke-width': 1.2 }, g);
      // a monitor at the back, a sheet to its side
      svgEl('rect', { x: cx - w * 0.22, y: ty + 3.5, width: w * 0.44, height: 4.5, rx: 1, fill: INK }, g);
      svgEl('path', { d: `M${cx},${ty + 8}V${ty + 11}`, stroke: INK, 'stroke-width': 1.4 }, g);
      svgEl('rect', { x: cx + w * 0.16, y: ty + 12, width: 9, height: 9, fill: '#fff', stroke: INK, 'stroke-width': 0.7, transform: `rotate(-8 ${cx + w * 0.16 + 4.5} ${ty + 16.5})` }, g);
      // the chair: its back an arc behind the tool that sits in it
      const cy = ty + 50, rr = narrow ? 13 : 14.5;
      svgEl('path', { d: `M${cx - rr - 4},${cy + 2}A${rr + 4},${rr + 4} 0 0 0 ${cx + rr + 4},${cy + 2}`, fill: 'none', stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
      // the tool in its chair (tools.js lifts it from here into the ring below)
      const seat = svgEl('g', { class: 'seat', 'data-tool': t }, g);
      svgEl('circle', { cx, cy, r: rr, fill: SHEET, stroke: INK, 'stroke-width': 1.2 }, seat);
      svgEl('image', { href: `/marks/${t}.svg`, x: cx - rr * 0.78, y: cy - rr * 0.78, width: rr * 1.56, height: rr * 1.56 }, seat);
      const lb = svgEl('text', { x: cx, y: cy + rr + 17, 'text-anchor': 'middle', fill: '#203c70', 'font-size': narrow ? 9.5 : 10, 'font-weight': 560, 'font-family': 'Inter, system-ui, sans-serif' }, g);
      lb.textContent = TOOL_NAMES[t];
    });
  });

  // the conveyors: one along each row, chute to chute, through hatches in the walls
  const belts = [];
  for (let r = 0; r < rows; r++){
    const n = Math.min(cols, districts.length - r * cols);
    const yb = beltY(r), xa = 26, xb = n * RW - 26;
    svgEl('rect', { x: xa, y: yb - BH, width: xb - xa, height: 2 * BH, fill: rollers, stroke: INK, 'stroke-width': 1.2 }, beltG);
    svgEl('path', { d: `M${xa},${yb - BH + 2.5}H${xb}M${xa},${yb + BH - 2.5}H${xb}`, stroke: INK, 'stroke-width': 0.6, 'stroke-opacity': 0.5 }, beltG);
    for (const [cx, up] of [[xa, true], [xb, false]]){
      svgEl('circle', { cx, cy: yb, r: BH + 5, fill: '#e6dfcf', stroke: INK, 'stroke-width': 1.4 }, beltG);
      svgEl('circle', { cx, cy: yb, r: BH, fill: up ? '#3a4f7e' : INK }, beltG);
      svgEl('path', { d: up ? `M${cx - 4},${yb + 2}L${cx},${yb - 3}L${cx + 4},${yb + 2}` : `M${cx - 4},${yb - 2}L${cx},${yb + 3}L${cx + 4},${yb - 2}`, fill: 'none', stroke: '#e6dfcf', 'stroke-width': 1.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, beltG);
    }
    belts.push({ r, y: yb, xa: xa + BH + 4, xb: xb - BH - 4, sheets: [] });
  }

  // walls with their thickness: the outer shell, the partitions; a door into each room, hatches for the belt
  const wallRect = (x, y, w, h) => svgEl('rect', { x, y, width: w, height: h, fill: poche, stroke: INK, 'stroke-width': 1.3 }, walls);
  const door = (x, y, dir) => {
    // an opening in a horizontal wall at x..x+30, the leaf swung into the room below (dir 1) or above (-1)
    svgEl('path', { d: `M${x},${y}V${y + 30 * dir}`, stroke: INK, 'stroke-width': 1.6 }, walls);
    svgEl('path', { d: `M${x},${y + 30 * dir}A30,30 0 0 ${dir > 0 ? 0 : 1} ${x + 30},${y}`, fill: 'none', stroke: INK, 'stroke-width': 0.8, 'stroke-dasharray': '3 2.5', 'stroke-opacity': 0.7 }, walls);
  };
  const hWall = (y, x0, x1, t, gaps) => {
    let a = x0;
    gaps.sort((p, q) => p[0] - q[0]).forEach(([g0, g1]) => { if (g0 > a) wallRect(a, y - t / 2, g0 - a, t); a = g1; });
    if (x1 > a) wallRect(a, y - t / 2, x1 - a, t);
  };
  const vWall = (x, y0, y1, t, gaps) => {
    let a = y0;
    gaps.sort((p, q) => p[0] - q[0]).forEach(([g0, g1]) => { if (g0 > a) wallRect(x - t / 2, a, t, g0 - a); a = g1; });
    if (y1 > a) wallRect(x - t / 2, a, t, y1 - a);
  };
  for (let r = 0; r <= rows; r++){
    const n = r < rows ? Math.min(cols, districts.length - r * cols) : Math.min(cols, districts.length - (rows - 1) * cols);
    const gaps = [];
    if (r < rows) for (let c = 0; c < n; c++) gaps.push([c * RW + RW - 64, c * RW + RW - 34]);
    hWall(r * RH, -WO / 2, n * RW + WO / 2, r === 0 || r === rows ? WO : WI, gaps);
    if (r < rows) for (let c = 0; c < n; c++) door(c * RW + RW - 64, r * RH + (r === 0 ? WO / 2 : WI / 2), 1);
  }
  for (let r = 0; r < rows; r++){
    const n = Math.min(cols, districts.length - r * cols);
    for (let c = 0; c <= n; c++){
      const outer = c === 0 || c === n, yb = beltY(r);
      vWall(c * RW, r * RH - (r ? WI / 2 : WO / 2), (r + 1) * RH + (r + 1 === rows ? WO / 2 : WI / 2), outer ? WO : WI, outer ? [] : [[yb - BH - 3, yb + BH + 3]]);
      if (!outer){
        // the hatch the belt passes through: a frame each side of the opening
        svgEl('path', { d: `M${c * RW - WI / 2 - 1},${yb - BH - 3}H${c * RW + WI / 2 + 1}M${c * RW - WI / 2 - 1},${yb + BH + 3}H${c * RW + WI / 2 + 1}`, stroke: INK, 'stroke-width': 2.4 }, walls);
      }
    }
  }

  // paper on the belts: sheets about a hundred units apart, each with two lines of text and the tick it gets
  // once a department has done its part
  belts.forEach((b) => {
    const L = b.xb - b.xa, n = Math.max(2, Math.round(L / (narrow ? 95 : 105)));
    for (let k = 0; k < n; k++){
      const g = svgEl('g', {}, sheetsG);
      svgEl('rect', { x: -7, y: -9, width: 14, height: 18, rx: 1, fill: '#fff', stroke: INK, 'stroke-width': 1 }, g);
      svgEl('path', { d: 'M-4,-5H3M-4,-2H1.5', stroke: INK, 'stroke-width': 0.9 }, g);
      const tick = svgEl('path', { d: 'M-3.5,3L-1,5.6L4,0.6', fill: 'none', stroke: INK, 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: 0 }, g);
      b.sheets.push({ g, tick, off: k / n });
    }
  });

  // in every room, one sheet now and then needs a person: it takes the vermilion tab and lifts away to your desk
  const callers = districts.map((d, i) => {
    const r = Math.floor(i / cols), c = i % cols;
    const g = svgEl('g', { opacity: 0 }, calls);
    svgEl('rect', { x: -9, y: -11.5, width: 18, height: 23, rx: 1, fill: '#fff', stroke: INK, 'stroke-width': 1.2 }, g);
    svgEl('path', { d: 'M-5,-6H4M-5,-2.5H2M-5,1H3.5', stroke: INK, 'stroke-width': 0.9 }, g);
    svgEl('rect', { x: 2.5, y: -14.5, width: 4.5, height: 7, fill: VERM, stroke: INK, 'stroke-width': 0.6 }, g);
    return { g, x: c * RW + RW * 0.5, y: beltY(r) };
  });

  return { belts, callers, W, H };
}
