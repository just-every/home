// The shredder's output, drawn on one 2D canvas: six paper strips (one per rented line on the bill) drop out of the
// shredder and run along the floor toward you, each taking the colour of the tool that replaces it, and desks of that
// tool rise along the strip as its head passes them, so the shredded bill lands as rows of desks the company owns:
// the same six tools the next section signs over. A few vermilion scraps spit out of the slot while it feeds.
// Everything is a function of how much paper has gone in. (Adapted from the stop-paying-rent page.)
//
// The floor is a true perspective: a camera at height hc (metres) over a level floor, looking along it, focal f px,
// its horizon just under the shredder. Desks are real desks in metres (shred-desk.js), drawn far to near.
// On a wide screen each strip has its own lane of desks. On a phone the six strips lie in pairs on three wide lanes,
// and the desks along a lane alternate between its two tools, so the desks are few and large enough to read the marks.
import { drawDesk, DESK } from './shred-desk.js';
import { SHRED_TOOLS } from './shred-bill.js';

const PAPER = '#fffdf6';
const WIDE = { lanes: SHRED_TOOLS.map((_, i) => [i]), G: 1.5, STRIP: 1.32, ROWS: 6, RZ: 2.8, markK: 0.7, spanK: 0.42 };
const NARROW = { lanes: [[0, 1], [2, 3], [4, 5]], G: 1.42, STRIP: 0.56, ROWS: 4, RZ: 2.3, markK: 0.82, spanK: 0.49 };
const ZN = 7;
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixHex = (a, b, t) => { const A = rgb(a), B = rgb(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

export function makeShred(canvas){
  const g = canvas.getContext('2d');
  const marks = SHRED_TOOLS.map((c) => { const i = new Image(); i.src = `/marks/${c.slug}.svg`; return i; });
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
    const Lay = phone ? NARROW : WIDE;
    const { G, STRIP, ROWS, RZ } = Lay;
    const nl = Lay.lanes.length, ns = SHRED_TOOLS.length;
    const FIRST = ZN + 0.95, LAST = FIRST + (ROWS - 1) * RZ, ZF = LAST + 3.2;
    const sw = rw + (phone ? 96 : 150);
    const yOut = slot + 0.1846 * sw;
    if (yOut > H + 40) return;
    // the camera: the horizon just under the shredder, the lanes filling the span at the nearest row, the floor at the
    // near edge meeting the foot of the stage. On a wide screen the floor is centred a little left of the shredder,
    // under the open paper below the headline, so the desks can be drawn large; the strips swing across to it
    const vy = yOut + 4;
    const fx = phone ? cx : Math.min(cx, 0.585 * W);
    const span = Math.min(fx - 14, W - 14 - fx, Lay.spanK * W);
    const f = span * ZN / ((nl / 2 - 0.5) * G + 0.5 * DESK.W + 0.15);
    const hc = (H - 10 - vy) * ZN / f;
    const P = (X, Y, Z) => [fx + f * X / Z, vy + f * (hc - Y) / Z];
    const cam = { P, f, hc, ZN, ZF: LAST, markK: Lay.markK };
    const L = fed * 1.3;
    const laneX = (l) => (l - (nl - 1) / 2) * G;

    // the floor's rules: faint aisles between the lanes, and cross rules between the rows, fading into the distance
    g.lineWidth = 1;
    for (let i = 0; i <= nl; i++){
      const X = (i - nl / 2) * G;
      const a = P(X, 0, ZF + 2), b = P(X, 0, ZN - 0.4);
      const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]);
      gr.addColorStop(0, 'rgba(23, 45, 99, 0)'); gr.addColorStop(1, 'rgba(23, 45, 99, 0.16)');
      g.strokeStyle = gr;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }
    for (let j = 0; j <= ROWS; j++){
      const Z = FIRST - RZ / 2 + j * RZ;
      const a = P(-nl / 2 * G, 0, Z), b = P(nl / 2 * G, 0, Z);
      g.strokeStyle = `rgba(23, 45, 99, ${(0.1 * (1 - j / (ROWS + 2))).toFixed(3)})`;
      g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke();
    }

    const desks = [];
    Lay.lanes.forEach((tools, l) => {
      const X0 = laneX(l);
      tools.forEach((i, t) => {
        const col = SHRED_TOOLS[i];
        // a strip's place on its lane: the lane's middle, or one side of it when two strips share the lane
        const X = X0 + (tools.length > 1 ? (t - 0.5) * (STRIP + 0.08) : 0);
        // the path: out of the shredder, a short drop, then along the floor toward you
        const sx = cx - rw / 2 + (i + 0.5) * rw / ns, sy = slot + 0.1 * sw;
        const F = P(X, 0, ZF);
        const pts = [];
        for (let k = 0; k <= 14; k++){
          const q = k / 14, u = 1 - q;
          const c1 = [sx, sy + 0.75 * (F[1] - sy)], c2 = [F[0], F[1] - 0.2 * (F[1] - sy)];
          pts.push({ x: u * u * u * sx + 3 * u * u * q * c1[0] + 3 * u * q * q * c2[0] + q * q * q * F[0],
            y: u * u * u * sy + 3 * u * u * q * c1[1] + 3 * u * q * q * c2[1] + q * q * q * F[1],
            w: (rw / ns) * 0.88 * u + (f * STRIP / ZF) * q, floor: 0, Z: ZF });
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
          const sp = 9 * (a.floor > 0 ? a.w / (rw / ns) + 0.25 : 1);
          const u0 = L - a.s, u1 = L - (a.s + (b.s - a.s) * fr);
          for (let m = Math.ceil(u1 / sp); m * sp <= u0; m++){
            const q = (u0 - m * sp) / Math.max(u0 - u1, 1e-3);
            const px = ax + (bxx - ax) * q, py = a.y + (by - a.y) * q, w = a.w + (bw - a.w) * q;
            const len = 0.25 + 0.55 * hash(m * 13 + i);
            g.strokeStyle = `rgba(23, 45, 99, ${0.3 * (1 - 0.6 * a.floor)})`; g.lineWidth = Math.max(0.6, w * 0.05);
            g.beginPath(); g.moveTo(px - nx * w * 0.36, py - ny * w * 0.36); g.lineTo(px - nx * w * (0.36 - len * 0.72), py - ny * w * (0.36 - len * 0.72)); g.stroke();
          }
        }
        // this tool's desks along the lane (every row, or every other row when two tools share it), rising as the
        // strip's head passes them
        for (let j = 0; j < ROWS; j++){
          const r = ROWS - 1 - j;                  // 0 is the nearest row
          if (r % tools.length !== t) continue;
          const Z = FIRST + r * RZ;
          let k = pts.findIndex((pt) => pt.floor > 0 && pt.Z <= Z + DESK.D / 2);
          if (k < 0) k = pts.length - 1;
          const a = clamp01((L - pts[k].s - 10) / 80);
          if (a > 0) desks.push({ X: X0, Z, a, col, i, seed: i * 17 + j * 5 });
        }
      });
    });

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
