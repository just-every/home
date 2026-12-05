// The shredder's output, drawn on one 2D canvas: eight paper strips (one per rented line on the receipt) drop out of
// the shredder and run along the floor toward you, each taking the colour of the tool that replaces it, and desks
// rise along each strip as its head passes them, so the shredded receipt lands as eight columns of owned desks.
// A few vermilion scraps spit out of the slot while it feeds. Everything is a function of how much paper has gone in.
//
// The floor is a true perspective: a camera at height hc (metres) over a level floor, looking along it, focal f px,
// its horizon just under the shredder. Desks are real desks in metres (a top slab on four legs, a front panel with the
// tool's mark, a sheet on the top, a soft shadow under them), drawn far to near.
import { drawDesk, DESK } from './shred-desk.js';

const COLS = [
  { slug: 'orbit', name: 'Orbit', pastel: '#febba9' },
  { slug: 'happytohelp', name: 'HappyToHelp', pastel: '#a9e5ed' },
  { slug: 'mango', name: 'Mango', pastel: '#ffca9c' },
  { slug: 'coaster', name: 'Coaster', pastel: '#b5e4b7' },
  { slug: 'spool', name: 'Spool', pastel: '#f7e890' },
  { slug: 'cradle', name: 'Cradle', pastel: '#d8ea99' },
  { slug: 'pencil', name: 'Pencil', pastel: '#fed07c' },
  { slug: 'nectar', name: 'Nectar', pastel: '#ffc6c0' },
];
const PAPER = '#fffdf6';
// the floor plan, metres: column pitch, the strip's width, rows of desks along each strip and their pitch, the desk.
// A phone has the width of eight narrow columns only, so it draws three rows of closer-set desks, each panel tall
// enough that its mark reads (a wide screen draws six rows)
function plan(phone){
  const L = phone
    ? { G: 1.25, STRIP: 1.1, ROWS: 3, RZ: 2.3, ZN: 7, desk: { ...DESK, W: 1.05, PANEL: 0.1, MARK: 0.9 } }
    : { G: 1.5, STRIP: 1.32, ROWS: 6, RZ: 2.8, ZN: 7, desk: DESK };
  L.FIRST = L.ZN + 0.95;                     // the nearest row's centre
  L.LAST = L.FIRST + (L.ROWS - 1) * L.RZ;    // the furthest row's centre
  L.ZF = L.LAST + 3.2;                       // where the strips land on the floor
  return L;
}
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixHex = (a, b, t) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

// erase a soft band inside a strip's outer edge, in screen space as the strip is drawn: its centre line runs from a
// (far, half-width ha px) to b (near, half-width hb px), its width laid across the line; out: +1 or -1, which side
function feather(g, a, b, ha, hb, out){
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
  let nx = -dy / L, ny = dx / L;
  if (Math.sign(nx) !== out) { nx = -nx; ny = -ny; }
  g.save();
  g.globalCompositeOperation = 'destination-out';
  const N = 16;
  const at = (t, k) => { const h = ha + (hb - ha) * t; return [a[0] + dx * t + nx * h * k, a[1] + dy * t + ny * h * k]; };
  for (let j = 0; j < N; j++){
    const t0 = j / N, t1 = (j + 1) / N, tm = (t0 + t1) / 2;
    const e = at(tm, 1.08), i = at(tm, -0.5);
    const gr = g.createLinearGradient(e[0], e[1], i[0], i[1]);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.2, 'rgba(0,0,0,0.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    const q = [at(t0, 1.08), at(t1, 1.08), at(t1, -0.5), at(t0, -0.5)];
    g.beginPath(); g.moveTo(q[0][0], q[0][1]); for (const p of q.slice(1)) g.lineTo(p[0], p[1]); g.closePath(); g.fill();
  }
  g.restore();
}

export function makeShred(canvas){
  const g = canvas.getContext('2d');
  const marks = COLS.map((c) => { const i = new Image(); i.src = `/marks/${c.slug}.svg`; return i; });
  const ready = Promise.all(marks.map((i) => i.decode().catch(() => null)));
  let W = 0, H = 0;

  function resize(w, h){
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = w; H = h;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw({ cx, rw, slot, fed, p, phone }){
    g.clearRect(0, 0, W, H);
    const sw = rw + (phone ? 96 : 150);
    const yOut = slot + 0.1846 * sw;
    if (yOut > H + 40) return;
    // the camera: the horizon just under the shredder, the eight columns filling the span at the nearest row,
    // the floor at the near edge meeting the foot of the stage
    // On a wide screen the floor is centred a little left of the shredder, under the open paper below the headline,
    // so the desks can be drawn large; the strips swing across to it on their way down
    const { G, STRIP, ROWS, RZ, ZN, FIRST, LAST, ZF, desk } = plan(phone);
    const vy = yOut + 4;
    const fx = phone ? cx : Math.min(cx, 0.585 * W);
    const span = Math.min(fx - (phone ? 6 : 14), W - (phone ? 6 : 14) - fx, phone ? 0.49 * W : 0.42 * W);
    const f = span * ZN / (3.5 * G + 0.5 * desk.W + 0.15);
    const hc = (H - 10 - vy) * ZN / f;
    const P = (X, Y, Z) => [fx + f * X / Z, vy + f * (hc - Y) / Z];
    const cam = { P, f, hc, ZN, ZF: LAST, desk };
    const L = fed * 1.3;

    // the floor's rules: faint aisles between the strips, and cross rules between the rows, fading into the distance
    g.lineWidth = 1;
    for (let i = 0; i <= 8; i++){
      const X = (i - 4) * G;
      const a = P(X, 0, ZF + 2), b = P(X, 0, ZN - 0.4);
      const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]);
      gr.addColorStop(0, 'rgba(23, 45, 99, 0)'); gr.addColorStop(1, 'rgba(23, 45, 99, 0.16)');
      g.strokeStyle = gr;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    for (let j = 0; j <= ROWS; j++){
      const Z = FIRST - RZ / 2 + j * RZ;
      const a = P(-4 * G, 0, Z), b = P(4 * G, 0, Z);
      g.strokeStyle = `rgba(23, 45, 99, ${(0.1 * (1 - j / (ROWS + 2))).toFixed(3)})`;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }

    const desks = [];
    COLS.forEach((col, i) => {
      const X = (i - 3.5) * G;
      // the path: out of the shredder, a short drop, then along the floor toward you
      const sx = cx - rw / 2 + (i + 0.5) * rw / 8, sy = slot + 0.1 * sw;
      const F = P(X, 0, ZF);
      const pts = [];
      for (let k = 0; k <= 14; k++){
        const t = k / 14, u = 1 - t;
        const c1 = [sx, sy + 0.75 * (F[1] - sy)], c2 = [F[0], F[1] - 0.2 * (F[1] - sy)];
        pts.push({ x: u * u * u * sx + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * F[0],
          y: u * u * u * sy + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * F[1],
          w: (rw / 8) * 0.88 * u + (f * STRIP / ZF) * t, floor: 0, Z: ZF });
      }
      for (let k = 1; k <= 40; k++){
        const iz = 1 / ZF + (1 / (ZN - 0.4) - 1 / ZF) * (k / 40);
        const Z = 1 / iz, q = P(X, 0, Z);
        pts.push({ x: q[0], y: q[1], w: f * STRIP / Z, floor: k / 40, Z });
      }
      let s = 0;
      pts.forEach((pt, k) => { if (k) s += Math.hypot(pt.x - pts[k - 1].x, pt.y - pts[k - 1].y); pt.s = s; });
      // the strip, from where it leaves the shredder to its head
      const wob = (k) => Math.sin(k * 0.7 + i * 1.3 + p * 40) * 3 * (1 - pts[k].floor) * clamp01(pts[k].s / 60);
      for (let k = 0; k < pts.length - 1 && pts[k].s < L; k++){
        const a = pts[k], b = pts[k + 1];
        const fr = Math.min(1, (L - a.s) / Math.max(b.s - a.s, 1e-3));
        const bx = a.x + (b.x - a.x) * fr, by = a.y + (b.y - a.y) * fr, bw = a.w + (b.w - a.w) * fr;
        const dx = bx - a.x, dy = by - a.y, n = Math.hypot(dx, dy) || 1, nx = -dy / n, ny = dx / n;
        const ax = a.x + wob(k), bxx = bx + wob(k + 1);
        g.fillStyle = mixHex(PAPER, col.pastel, 0.45 + 0.55 * Math.min(1, b.floor * 2));
        g.beginPath();
        g.moveTo(ax + nx * a.w / 2, a.y + ny * a.w / 2); g.lineTo(bxx + nx * bw / 2, by + ny * bw / 2);
        g.lineTo(bxx - nx * bw / 2, by - ny * bw / 2); g.lineTo(ax - nx * a.w / 2, a.y - ny * a.w / 2);
        g.closePath(); g.fill();
        g.strokeStyle = 'rgba(23, 45, 99, 0.62)'; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(ax + nx * a.w / 2, a.y + ny * a.w / 2); g.lineTo(bxx + nx * bw / 2, by + ny * bw / 2);
        g.moveTo(ax - nx * a.w / 2, a.y - ny * a.w / 2); g.lineTo(bxx - nx * bw / 2, by - ny * bw / 2); g.stroke();
        // the print on it: short ruled marks that travel with the paper
        const sp = 9 * (a.floor > 0 ? a.w / (rw / 8) + 0.25 : 1);
        const u0 = L - a.s, u1 = L - (a.s + (b.s - a.s) * fr);
        for (let m = Math.ceil(u1 / sp); m * sp <= u0; m++){
          const t = (u0 - m * sp) / Math.max(u0 - u1, 1e-3);
          const px = ax + (bxx - ax) * t, py = a.y + (by - a.y) * t, w = a.w + (bw - a.w) * t;
          const len = 0.25 + 0.55 * hash(m * 13 + i);
          g.strokeStyle = `rgba(23, 45, 99, ${0.3 * (1 - 0.6 * a.floor)})`; g.lineWidth = Math.max(0.6, w * 0.05);
          g.beginPath(); g.moveTo(px - nx * w * 0.36, py - ny * w * 0.36); g.lineTo(px - nx * w * (0.36 - len * 0.72), py - ny * w * (0.36 - len * 0.72)); g.stroke();
        }
      }
      // the desks along the strip, rising as its head passes them
      for (let j = 0; j < ROWS; j++){
        const Z = FIRST + (ROWS - 1 - j) * RZ;
        let k = pts.findIndex((pt) => pt.floor > 0 && pt.Z <= Z + desk.D / 2);
        if (k < 0) k = pts.length - 1;
        const a = clamp01((L - pts[k].s - 10) / 80);
        if (a > 0) desks.push({ X, Z, a, col, i, seed: i * 17 + j * 5 });
      }
    });

    // the fan of strips settles into the paper at its two outer edges instead of ending on a hard diagonal
    for (const side of [-1, 1]){
      const X = side * 3.5 * G, zn = ZN - 0.4;
      feather(g, P(X, 0, ZF), P(X, 0, zn), f * STRIP / ZF / 2, f * STRIP / zn / 2, side);
    }

    // far to near, and in a row the outer desks first, so nearer desks cover further ones
    desks.sort((A, B) => B.Z - A.Z || Math.abs(B.X) - Math.abs(A.X));
    for (const d of desks) drawDesk(g, cam, d, marks[d.i]);

    // scraps out of the slot while it feeds
    for (let k = 0; k < 160; k++){
      const e0 = 0.33 + 0.58 * (k / 160) + 0.01 * hash(k);
      const t = (p - e0) / 0.08;
      if (t <= 0 || t >= 1) continue;
      const x0 = cx + (hash(k + 3) - 0.5) * rw, vx = (hash(k + 7) - 0.5) * 520, vy0 = 260 + 340 * hash(k + 11);
      const x = x0 + vx * t, y = slot - vy0 * t + 520 * t * t;
      g.save(); g.translate(x, y); g.rotate(t * 9 * (hash(k + 5) - 0.5) * 2);
      g.globalAlpha = 1 - t * t;
      g.fillStyle = k % 3 === 0 ? PAPER : '#e0482b';
      const w = 8 + 12 * hash(k + 1), h = 4 + 4 * hash(k + 2);
      g.fillRect(-w / 2, -h / 2, w, h);
      if (k % 3 === 0){ g.strokeStyle = 'rgba(23,45,99,.5)'; g.lineWidth = 0.8; g.strokeRect(-w / 2, -h / 2, w, h); }
      g.restore();
    }
  }
  return { resize, draw, ready };
}
