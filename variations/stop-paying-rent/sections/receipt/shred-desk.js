// One owned desk on the shredder's floor, drawn in true perspective (cam.P projects metres to px): a soft shadow,
// four legs, a front panel carrying the tool's mark in the shade of the top, the top slab with its lit lip, and a
// sheet of work on the top. It rises out of the floor with a small overshoot as its strip's head passes it.
// PANEL: where the front panel starts, a fraction of the height up; MARK: how much of the panel the mark may fill
export const DESK = { W: 1.18, D: 0.66, H: 0.76, TOP: 0.065, LEG: 0.06, INSET: 0.05, PANEL: 0.24, MARK: 0.62 };
const INK = '#172d63', PAPER = '#fffdf6', FLOOR = '#f2ecdf';
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const backOut = (x) => { const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

function poly(g, pts){ g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let k = 1; k < pts.length; k++) g.lineTo(pts[k][0], pts[k][1]); g.closePath(); }

export function drawDesk(g, cam, d, mark){
  const { P, f } = cam;
  const { W, D, H, TOP, LEG, INSET, PANEL, MARK } = cam.desk;
  const s = backOut(d.a);
  const h = H * s, legTop = h - TOP * Math.min(s, 1);
  const X = d.X, Z = d.Z;
  const x0 = X - W / 2, x1 = X + W / 2, zf = Z - D / 2, zb = Z + D / 2;
  const px = f / Z;                                   // px per metre at this desk
  const lw = Math.min(Math.max(px * 0.011, 0.55), 1.5);
  // the far rows sink a little into the paper: a depth cue, never a fog
  const haze = 0.32 * clamp01((Z - cam.ZN - 3) / (cam.ZF - cam.ZN));
  const c = (hex) => mix(hex, FLOOR, haze);
  const pastel = d.col.pastel;
  const C = {
    top: c(mix(pastel, '#ffffff', 0.5)), edge: c(pastel), side: c(mix(pastel, INK, 0.2)),
    panel: c(mix(pastel, INK, 0.07)), leg: c(mix(pastel, INK, 0.32)), legSide: c(mix(pastel, INK, 0.5)),
    ink: mix(INK, FLOOR, haze * 0.6), sheet: c(PAPER),
  };
  const right = X > 0;                                // the side facing the axis is the one you see
  g.save();
  g.globalAlpha = clamp01(d.a * 5);
  g.lineJoin = 'round'; g.lineCap = 'round';
  const fillStroke = (pts, fill, w = lw) => { poly(g, pts); g.fillStyle = fill; g.fill(); g.strokeStyle = C.ink; g.lineWidth = w; g.stroke(); };

  // the shadow it casts on its strip, soft, a touch behind it (the light is over your shoulder)
  {
    const k = Math.min(s, 1);
    const cc = P(X, 0, Z + 0.08);
    const rx = px * W * 0.66 * (0.5 + 0.5 * k);
    const ry = Math.max((P(X, 0, Z - D * 0.72)[1] - P(X, 0, Z + D * 0.85)[1]) / 2, 1);
    g.save(); g.translate(cc[0], cc[1]); g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, `rgba(23, 45, 99, ${(0.26 * k).toFixed(3)})`); gr.addColorStop(0.6, `rgba(23, 45, 99, ${(0.12 * k).toFixed(3)})`); gr.addColorStop(1, 'rgba(23, 45, 99, 0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill(); g.restore();
  }

  // a leg: its side toward the axis, then its front
  const leg = (lx, lz) => {
    const sx = right ? lx : lx + LEG;
    if (Math.abs(X) > 0.3) fillStroke([P(sx, 0, lz), P(sx, 0, lz + LEG), P(sx, legTop, lz + LEG), P(sx, legTop, lz)], C.legSide, lw * 0.8);
    fillStroke([P(lx, 0, lz), P(lx + LEG, 0, lz), P(lx + LEG, legTop, lz), P(lx, legTop, lz)], C.leg, lw * 0.8);
  };
  const lxL = x0 + INSET, lxR = x1 - INSET - LEG, lzF = zf + INSET, lzB = zb - INSET - LEG;
  // the back legs, seen under the top beside the panel
  leg(right ? lxL : lxR, lzB);

  // the front panel, set back between the front legs: the tool's mark on it, the top's shade across its head
  const pz = zf + INSET + LEG + 0.02, py0 = PANEL * h, py1 = legTop;
  const pa = P(lxL + LEG * 0.5, py1, pz), pb = P(lxR + LEG * 0.5, py0, pz);
  if (pb[1] - pa[1] > 1.5){
    fillStroke([pa, [pb[0], pa[1]], pb, [pa[0], pb[1]]], C.panel, lw * 0.9);
    const ph = pb[1] - pa[1], pw = pb[0] - pa[0];
    const sh = g.createLinearGradient(0, pa[1], 0, pa[1] + ph * 0.45);
    sh.addColorStop(0, 'rgba(23, 45, 99, 0.24)'); sh.addColorStop(1, 'rgba(23, 45, 99, 0)');
    g.fillStyle = sh; g.fillRect(pa[0] + lw / 2, pa[1] + lw / 2, pw - lw, ph * 0.45);
    // an inset rule round the panel, as a joiner would cut it
    if (pw > 34 && MARK < 0.7){
      const m = Math.max(2.5, pw * 0.055);
      g.strokeStyle = C.ink; g.globalAlpha *= 0.4; g.lineWidth = lw * 0.7;
      g.strokeRect(pa[0] + m, pa[1] + m * 1.2, pw - 2 * m, ph - 2.2 * m);
      g.globalAlpha = clamp01(d.a * 5);
    }
    const ms = Math.min(ph * MARK, pw * 0.42 * MARK / 0.62);
    if (mark && mark.complete && mark.naturalWidth && ms > 5) g.drawImage(mark, pa[0] + pw / 2 - ms / 2, pa[1] + ph * 0.56 - ms / 2, ms, ms);
  }
  // the front legs
  leg(lxL, lzF); leg(lxR, lzF);

  // the top: its side toward the axis, its front edge, its face, and the lit lip along the front
  const sx = right ? x0 : x1;
  if (Math.abs(X) > 0.3) fillStroke([P(sx, legTop, zf), P(sx, legTop, zb), P(sx, h, zb), P(sx, h, zf)], C.side);
  fillStroke([P(x0, legTop, zf), P(x1, legTop, zf), P(x1, h, zf), P(x0, h, zf)], C.edge);
  fillStroke([P(x0, h, zf), P(x1, h, zf), P(x1, h, zb), P(x0, h, zb)], C.top, lw * 1.1);
  if (px > 40){
    g.strokeStyle = 'rgba(255, 255, 255, 0.85)'; g.lineWidth = Math.max(1, lw);
    const a = P(x0 + 0.03, h, zf + 0.03), b = P(x1 - 0.03, h, zf + 0.03);
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
  }

  // a sheet of work on the top, a little askew, with its shadow and its print
  {
    const r = (hash(d.seed) - 0.5) * 0.34, cx = X - 0.2 + 0.06 * hash(d.seed + 1), cz = zf + 0.33;
    const hw = 0.15, hd = 0.2, co = Math.cos(r), si = Math.sin(r);
    const at = (u, v, dx = 0, dz = 0) => P(cx + u * co - v * si + dx, h + 0.002, cz + u * si + v * co + dz);
    const quad = (dx, dz) => [at(-hw, -hd, dx, dz), at(hw, -hd, dx, dz), at(hw, hd, dx, dz), at(-hw, hd, dx, dz)];
    poly(g, quad(0.018, 0.02)); g.fillStyle = 'rgba(23, 45, 99, 0.14)'; g.fill();
    fillStroke(quad(0, 0), C.sheet, lw * 0.8);
    const sheetPx = px * 2 * hw;
    if (sheetPx > 12){
      // a pastel heading band, then ruled lines of print
      g.lineWidth = Math.max(0.8, px * 0.022); g.strokeStyle = c(mix(pastel, INK, 0.25));
      let a = at(-hw * 0.7, -hd * 0.7), b = at(hw * 0.1, -hd * 0.7);
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      g.lineWidth = Math.max(0.6, px * 0.01); g.strokeStyle = 'rgba(23, 45, 99, 0.45)';
      for (let k = 0; k < 4; k++){
        const v = -hd * 0.35 + k * hd * 0.3, e = k === 3 ? 0.2 : 0.7 - 0.25 * hash(d.seed + k);
        a = at(-hw * 0.7, v); b = at(hw * e, v);
        g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
      }
    }
  }
  g.restore();
}
