// Your desk, drawn: the same desk as the hero's (a slab top over a recessed body, a writing pad framed by a double
// rule, the one sheet with Nectar's mark and the vermilion tab, and the ring a mug once left on the pad), with the
// departments laminated into the slab's edge. Laid out in the hero desk's own units (the top is 1.9 wide and 1.3
// deep), so the sheet, the pad and the ring sit exactly where they sit on the desk you start on.
// makeDesk() builds the elements once; set() places them for any size, so the tower can grow into it.
import { svgEl } from './util.js';
import { INK, SHEET, VERM, VERM_DEEP, pts, line } from './ink.js';

// hero desk units: x across (-0.95..0.95), z toward the front (-0.65..0.65)
const PAD = { x: -0.19, z: 0.15, hx: 0.37, hz: 0.41 };
const SHEET_AT = { x: -0.19, z: 0.18, w: 0.46, d: 0.58, yaw: -0.035 };
export const RING_AT = { x: -0.48, z: 0.4, r: 0.058 };
const BODY = { hx: 0.74, hz: 0.46 };

// the sheet's own layout, as the hero prints it (s across, t from the near edge to the far one)
const LINES = [0, 1, 2, 3, 4].map((i) => ({ t: 0.66 - i * 0.09, end: 0.84 - 0.22 * ((i * 0.618 + 0.3) % 1) }));

export function makeDesk(parent, { v, T, shadowFill, stripes, withSheet = true, withPill = true }){
  const g = svgEl('g', { class: 'desk-art' }, parent);
  const stroke = { stroke: INK, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' };
  const el = (tag, a, p = g) => svgEl(tag, { ...stroke, ...a }, p);

  // under it all: the soft contact shadow and the hatched one the light casts back and right
  const soft = svgEl('ellipse', { fill: shadowFill }, g);
  const cast = svgEl('polygon', { fill: T.castSoft }, g);

  // the body: its right side, its front with two pedestals of drawers and the kneehole between
  const body = svgEl('g', {}, g);
  const bSide = el('polygon', { fill: T.sideDark, 'stroke-width': 1.2 }, body);
  const bFront = el('polygon', { fill: '#efe8d8', 'stroke-width': 1.3 }, body);
  const knee = el('polygon', { fill: T.shade, 'stroke-width': 1.1 }, body);
  const kneeWall = el('polygon', { fill: T.side, 'stroke-width': 0.9 }, body);
  const plinth = el('path', { fill: T.sideDark, 'stroke-width': 1 }, body);
  const drawers = el('path', { fill: 'none', 'stroke-width': 1.05 }, body);
  const pulls = el('path', { fill: 'none', 'stroke-width': 2.2 }, body);
  const pullShade = el('path', { fill: 'none', 'stroke-width': 1, 'stroke-opacity': 0.35 }, body);
  const under = svgEl('polygon', { fill: T.cast }, body);          // the slab's shadow across the top of the body

  // the slab: the right side of the lid and of every stripe, the front of each, then the top
  const slab = svgEl('g', {}, g);
  const lidSide = el('polygon', { fill: T.side, 'stroke-width': 1.1 }, slab);
  const sides = stripes.map(() => el('polygon', { 'stroke-width': 0.8 }, slab));
  const sideInk = svgEl('polygon', { fill: T.side, opacity: 0.85 }, slab);
  const fronts = stripes.map(() => el('polygon', { 'stroke-width': 0.9 }, slab));
  const lidFront = el('polygon', { fill: '#f6f0e3', 'stroke-width': 1.2 }, slab);
  const lip = el('path', { fill: 'none', stroke: '#fffdf8', 'stroke-width': 1.2, 'stroke-opacity': 0.9 }, slab);
  const top = el('polygon', { fill: T.top, 'stroke-width': 1.4 }, slab);
  const outline = el('path', { fill: 'none', 'stroke-width': 1.6 }, slab);

  // what lies on the top, drawn flat and laid onto it
  const onTop = svgEl('g', {}, g);
  const pad = el('rect', { fill: INK, 'fill-opacity': 0.05, 'stroke-width': 1.25 }, onTop);
  const pad2 = el('rect', { fill: 'none', 'stroke-width': 0.8, 'stroke-opacity': 0.8 }, onTop);
  const ring = svgEl('g', { fill: 'none', stroke: INK }, onTop);
  // a mug's ring: heavier on the side it was set down, open where it lifted
  svgEl('circle', { r: 1, 'stroke-width': 0.075, 'stroke-opacity': 0.55, 'stroke-dasharray': '5.2 0.5 0.3 0.28' }, ring);
  svgEl('path', { d: 'M-0.86,0.42A0.95,0.95 0 0 1 0.2,-0.93', 'stroke-width': 0.17, 'stroke-opacity': 0.45, 'stroke-linecap': 'round' }, ring);
  svgEl('circle', { r: 0.8, 'stroke-width': 0.04, 'stroke-opacity': 0.25, 'stroke-dasharray': '3 0.6' }, ring);

  let sheet = null;
  if (withSheet){
    sheet = svgEl('g', { class: 'desk-sheet' }, g);
    sheet._flat = svgEl('g', {}, sheet);
    const f = sheet._flat;
    const s = { sheetShadow: svgEl('polygon', { fill: INK, 'fill-opacity': 0.16 }, f) };
    s.tab = el('rect', { fill: VERM, 'stroke-width': 0 }, f);
    s.paper = el('path', { fill: SHEET, 'stroke-width': 1.1 }, f);
    s.curl = el('path', { fill: '#ece5d6', 'stroke-width': 0.9 }, f);
    s.text = el('path', { fill: 'none', 'stroke-width': 1.5, 'stroke-opacity': 0.78 }, f);
    s.mark = svgEl('image', { href: '/marks/nectar.svg', preserveAspectRatio: 'xMidYMid meet' }, f);
    sheet._s = s;
  }
  let pill = null;
  if (withPill){
    pill = svgEl('g', { class: 'desk-pill' }, g);
    svgEl('rect', { x: -50, y: -13, width: 100, height: 32, rx: 16, fill: VERM_DEEP }, pill);
    svgEl('rect', { x: -50, y: -16, width: 100, height: 32, rx: 16, fill: VERM }, pill);
    svgEl('path', { d: 'M-38,-9.5H38', stroke: '#fff', 'stroke-width': 1.2, 'stroke-opacity': 0.28, 'stroke-linecap': 'round' }, pill);
    const t = svgEl('text', { x: 0, y: 5, 'text-anchor': 'middle', 'font-size': 15, 'font-weight': 620, fill: '#fff' }, pill);
    t.textContent = 'Approve';
  }

  // geometry for a desk whose top's front left corner stands over (x0, ground), w wide
  // depth: the top's depth (the desk's own, 1.3 units, unless the tower is still growing into it); inset: how far the
  // body stands in from the top's edges (1, the desk's; 0, flush, as the tower's ground floor)
  function set({ x0, ground, w, depth = null, inset = 1, bodyH = null, lid = 0.03, stripe = 0.026, detail = 1, sheetIn = 1, pillIn = 1, stripeFill = null }){
    const U = w / 1.9, D = depth ?? 1.3 * U, dk = D / (1.3 * U);
    const p = v.at(x0, ground);
    const X = (x) => (x + 0.95) * U;            // hero x -> drawing x
    const Z = (z) => (0.65 - z) * U * dk;       // hero z -> depth into the page
    const sH = stripes.length * stripe * U, lH = lid * U;
    const yb = bodyH ?? (0.78 * U - sH - lH);   // the slab's underside
    const yt = yb + sH + lH;                    // the top

    // shadows: right under the body, and cast back to the right
    const bx0 = X(-BODY.hx) * inset, bx1 = w + (X(BODY.hx) - w) * inset, bz0 = Z(BODY.hz) * inset, bz1 = D + (Z(-BODY.hz) - D) * inset;
    const c = p(0.5 * (bx0 + bx1) + 0.08 * U, 0, 0.5 * (bz0 + bz1));
    soft.setAttribute('cx', c[0].toFixed(1)); soft.setAttribute('cy', c[1].toFixed(1));
    soft.setAttribute('rx', (0.62 * w).toFixed(1)); soft.setAttribute('ry', (0.17 * w).toFixed(1));
    // the footprint's own dark, pushed a little back and right by the light
    const e = 0.05 * U;
    cast.setAttribute('points', pts([p(bx0 - e, 0, bz0 - e * 0.6), p(bx1 + 2.5 * e, 0, bz0 - e * 0.6), p(bx1 + 3 * e, 0, bz1 + 2 * e), p(bx0 + e, 0, bz1 + 2 * e)]));

    // body
    bSide.setAttribute('points', pts([p(bx1, 0, bz0), p(bx1, 0, bz1), p(bx1, yb, bz1), p(bx1, yb, bz0)]));
    bFront.setAttribute('points', pts([p(bx0, 0, bz0), p(bx1, 0, bz0), p(bx1, yb, bz0), p(bx0, yb, bz0)]));
    // the body's front stands back under the top's overhang, so the top hides its upper edge: lay the drawers out
    // on what shows (yv), so the top drawers are whole
    const bw = bx1 - bx0, pw = 0.3 * bw, kick = 0.045 * U, yv = yb - bz0 * v.ky;
    const k0 = bx0 + pw, k1 = bx1 - pw, kTop = yv - 0.16 * U, kd = 0.55 * (bz1 - bz0);
    knee.setAttribute('points', pts([p(k0, 0, bz0), p(k1, 0, bz0), p(k1, kTop, bz0), p(k0, kTop, bz0)]));
    // the left pedestal's inner side, seen inside the kneehole up to the knee drawer's lower edge, and the plinth
    kneeWall.setAttribute('points', pts([p(k0, 0, bz0), p(k0, 0, bz0 + kd), p(k0, kTop - kd * v.ky, bz0 + kd), p(k0, kTop, bz0)]));
    // (two kick plates, one under each pedestal: separate closed shapes)
    plinth.setAttribute('d', line([p(bx0, 0, bz0), p(k0, 0, bz0), p(k0, kick, bz0), p(bx0, kick, bz0)], true) +
      line([p(k1, 0, bz0), p(bx1, 0, bz0), p(bx1, kick, bz0), p(k1, kick, bz0)], true));
    let dr = '', pu = '', ps = '';
    const drawer = (xa, xb, ya, yb2) => {
      const g2 = 0.018 * U;
      dr += line([p(xa + g2, ya + g2, bz0), p(xb - g2, ya + g2, bz0), p(xb - g2, yb2 - g2, bz0), p(xa + g2, yb2 - g2, bz0)], true);
      const m = 0.5 * (xa + xb), py = yb2 - 0.07 * U, hw = 0.07 * U;
      pu += line([p(m - hw, py, bz0), p(m + hw, py, bz0)]);
      ps += line([p(m - hw, py - 0.016 * U, bz0), p(m + hw, py - 0.016 * U, bz0)]);
    };
    const span = yv - kick;
    [0, 1, 2].forEach((i) => drawer(bx0, k0, kick + (span * i) / 3, kick + (span * (i + 1)) / 3));
    drawer(k1, bx1, kick, kick + span * 0.62); drawer(k1, bx1, kick + span * 0.62, yv);
    drawer(k0, k1, kTop, yv);                    // the shallow drawer over the knees
    drawers.setAttribute('d', dr); pulls.setAttribute('d', pu); pullShade.setAttribute('d', ps);
    under.setAttribute('points', pts([p(bx0, yb, bz0), p(bx1, yb, bz0), p(bx1, yv - 0.05 * U, bz0), p(bx0 + 0.02 * U, yv - 0.08 * U, bz0)]));
    [drawers, pulls, pullShade, knee, kneeWall, plinth].forEach((e) => e.setAttribute('opacity', detail.toFixed(3)));

    // slab
    const xr = w;
    lidSide.setAttribute('points', pts([p(xr, yt - lH, 0), p(xr, yt - lH, D), p(xr, yt, D), p(xr, yt, 0)]));
    stripes.forEach((col, i) => {
      const y1 = yt - lH - i * stripe * U, y0 = y1 - stripe * U;
      const fill = stripeFill ? stripeFill[i] : col;
      fronts[i].setAttribute('points', pts([p(0, y0), p(xr, y0), p(xr, y1), p(0, y1)]));
      fronts[i].setAttribute('fill', fill);
      // thin bands keep their colour: their rules thin with them
      const sw = Math.min(0.9, 0.16 * stripe * U).toFixed(2);
      fronts[i].setAttribute('stroke-width', sw); sides[i].setAttribute('stroke-width', sw);
      sides[i].setAttribute('points', pts([p(xr, y0, 0), p(xr, y0, D), p(xr, y1, D), p(xr, y1, 0)]));
      sides[i].setAttribute('fill', fill);
    });
    sideInk.setAttribute('points', pts([p(xr, yb, 0), p(xr, yb, D), p(xr, yt - lH, D), p(xr, yt - lH, 0)]));
    lidFront.setAttribute('points', pts([p(0, yt - lH), p(xr, yt - lH), p(xr, yt), p(0, yt)]));
    lip.setAttribute('d', line([p(1.5, yt - 1.6), p(xr - 1, yt - 1.6)]));
    top.setAttribute('points', pts([p(0, yt, 0), p(xr, yt, 0), p(xr, yt, D), p(0, yt, D)]));
    outline.setAttribute('d', line([p(0, yb), p(xr, yb), p(xr, yb, D), p(xr, yt, D), p(0, yt, D), p(0, yt), p(0, yb)]) +
      line([p(xr, yb), p(xr, yt), p(0, yt)]) + line([p(xr, yt), p(xr, yt, D)]));

    // the top: pad, ring, sheet (flat drawing in top units, laid on with the plane's matrix)
    const o = p(0, yt, 0);
    onTop.setAttribute('transform', v.plane(o[0], o[1]));
    const px0 = X(PAD.x - PAD.hx), pz0 = Z(PAD.z + PAD.hz);
    const padW = 2 * PAD.hx * U, padD = 2 * PAD.hz * U * dk, in2 = 0.022 * U;
    Object.entries({ x: px0, y: pz0, width: padW, height: padD }).forEach(([k, v]) => pad.setAttribute(k, v.toFixed(1)));
    Object.entries({ x: px0 + in2, y: pz0 + in2, width: padW - 2 * in2, height: padD - 2 * in2 }).forEach(([k, v]) => pad2.setAttribute(k, v.toFixed(1)));
    pad.setAttribute('opacity', detail.toFixed(3)); pad2.setAttribute('opacity', detail.toFixed(3));
    ring.setAttribute('transform', `translate(${X(RING_AT.x).toFixed(1)} ${Z(RING_AT.z).toFixed(1)}) scale(${(RING_AT.r * U).toFixed(2)})`);
    ring.setAttribute('opacity', detail.toFixed(3));

    if (sheet){
      const s = sheet._s, sw = SHEET_AT.w * U, sd = SHEET_AT.d * U;
      const sx = X(SHEET_AT.x) - sw / 2, sz = Z(SHEET_AT.z) - sd / 2;
      // flat sheet coordinates: s across, t from the near edge (sz) to the far one (sz + sd)
      const S = (a, b) => [sx + a * sw, sz + b * sd];
      const curl = 0.07;
      s.sheetShadow.setAttribute('points', pts([S(0.012, -0.012), S(1.018, -0.012), S(1.018, 0.985), S(0.012, 0.985)]));
      s.paper.setAttribute('d', line([S(0, 0), S(1 - curl, 0)]) + `Q${S(1 - curl * 0.35, curl * 0.55).join(',')} ${S(1, curl).join(',')}` + line([S(1, curl), S(1, 1), S(0, 1)]).replace('M', 'L') + 'Z');
      s.curl.setAttribute('d', line([S(1 - curl, 0), S(1 - curl * 0.85, curl * 1.25), S(1, curl)]) + `Q${S(1 - curl * 0.35, curl * 0.55).join(',')} ${S(1 - curl, 0).join(',')}Z`);
      let tx = '';
      LINES.forEach((l) => { tx += line([S(0.15, l.t), S(l.end, l.t)]); });
      s.text.setAttribute('d', tx);
      const tq = S(0.73, 0.74);
      s.tab.setAttribute('x', tq[0].toFixed(1)); s.tab.setAttribute('y', tq[1].toFixed(1));
      s.tab.setAttribute('width', (0.14 * sw).toFixed(1)); s.tab.setAttribute('height', (0.34 * sd).toFixed(1));
      // Nectar's mark, top left, the right way up once the plane's matrix has laid it down
      const mw = 0.26 * sw, mc = S(0.22, 0.83);
      s.mark.setAttribute('width', mw.toFixed(1)); s.mark.setAttribute('height', mw.toFixed(1));
      s.mark.setAttribute('transform', `matrix(1 0 0 -1 ${(mc[0] - mw / 2).toFixed(1)} ${(mc[1] + mw / 2).toFixed(1)})`);
      s.mark.setAttribute('x', 0); s.mark.setAttribute('y', 0);
      sheet._flat.setAttribute('transform', v.plane(o[0], o[1]));
      sheet.setAttribute('opacity', Math.min(sheetIn * 3, 1).toFixed(3));
      sheet.setAttribute('transform', `translate(0 ${(-(1 - sheetIn) * 0.35 * U).toFixed(1)})`);
    }
    if (pill){
      // standing on the sheet's near half, where the hero's Approve stands
      const pc = p(X(SHEET_AT.x) + 0.02 * U, yt, Z(SHEET_AT.z + SHEET_AT.d / 2) + 0.3 * SHEET_AT.d * U);
      pill.setAttribute('transform', `translate(${pc[0].toFixed(1)} ${(pc[1] - 0.05 * U).toFixed(1)}) scale(${Math.min(U / 260, 1).toFixed(3)})`);
      pill.setAttribute('opacity', pillIn.toFixed(3));
    }
    return { U, D, yt, yb, p, X, Z };
  }
  return { g, set, fronts, sides, slab, body, onTop, sheet, pill, ring };
}
