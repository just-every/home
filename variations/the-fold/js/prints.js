// What is printed on the paper. One atlas for the sheet (its face: the floor plan of the company; the back of the
// cover panel: the one question; every other back a printer's back: a faint grid, crop marks, its fold number and
// here and there the maker's mark, so the reverse looks made when it swings up mid-fold) and one for the department cards (front: the
// department and its tools; back, seen when the card lies folded: the department's name).
import * as THREE from 'three';
import { DISTRICTS } from '/home/district-data.js';
import { GRID, ROWS, COLS, district, isDistrict, tone, DISTRICT_NAMES } from './layout.js';
import { drawMark } from './marks.js';

const INK = '#0b2660', PAPER = '#f8f4eb', VERM = '#d34225';
export const ATLAS = 2048;
export const FRONT = { x: 0, y: 0, w: 2048, h: 1056 };       // the sheet's face, 320 px a unit
export const COVER = { x: 0, y: 1100, w: 1024, h: 704 };     // the back of the cover panel
// every other back: panel k (row * COLS + column) in a cell of a 3 x 4 block
export const back = (k) => ({ x: 1028 + (k % 3) * 340, y: 1100 + Math.floor(k / 3) * 234, w: 340, h: 234 });
export const LID = { w: 682, h: 341 };                      // a department card, front cells then back cells


// a region of the atlas as uv (canvas y runs down, texture v up)
export function regionUv(r, u, v) {
  return [(r.x + u * r.w) / ATLAS, 1 - (r.y + (1 - v) * r.h) / ATLAS];
}

export function tinted(img, color, w, h) {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w); c.height = Math.ceil(h);
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
  return c;
}
function mark(g, art, slug, x, y, s) {
  const img = art.marks[slug];
  drawMark(g, slug === 'happytohelp' ? tinted(img, INK, img.width * 4, img.height * 4) : img, x, y, s);
}
function round(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
export function fibres(g, r, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(80, 70, 50, ${alpha * Math.random()})`;
    g.fillRect(r.x + Math.random() * r.w, r.y + Math.random() * r.h, 1 + Math.random() * 2, 1);
  }
}

function drawFront(g, art) {
  const r = FRONT, pw = r.w / COLS, ph = r.h / ROWS;
  g.fillStyle = PAPER; g.fillRect(r.x, r.y, r.w, r.h);
  fibres(g, r, 9000, 0.06);
  GRID.forEach((row, ri) => row.forEach((name, ci) => {
    const x = r.x + ci * pw, y = r.y + ri * ph;
    if (isDistrict(name)) {
      g.fillStyle = tone(name, 0.5);
      round(g, x + 22, y + 22, pw - 44, ph - 44, 18); g.fill();
      g.strokeStyle = 'rgba(11,38,96,.28)'; g.lineWidth = 2; g.setLineDash([10, 8]); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(11,38,96,.16)';
      for (let gx = x + 46; gx < x + pw - 40; gx += 26) for (let gy = y + 160; gy < y + ph - 40; gy += 26) g.fillRect(gx, gy, 2, 2);
      g.fillStyle = INK; g.font = '600 22px Inter'; g.textBaseline = 'alphabetic';
      g.fillText(name.toUpperCase(), x + 42, y + ph - 40);
    } else if (name === 'hq' || name === 'skyline') {
      g.strokeStyle = 'rgba(11,38,96,.35)'; g.lineWidth = 2;
      for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x + pw / 2, y + ph * 0.6, 70 + k * 46, 0, Math.PI * 2); g.stroke(); }
      g.setLineDash([12, 10]);
      g.beginPath(); g.moveTo(x, y + ph * 0.6); g.lineTo(x + pw, y + ph * 0.6); g.moveTo(x + pw / 2, y); g.lineTo(x + pw / 2, y + ph); g.stroke();
      g.setLineDash([]);
    }
  }));
  // your desk: the one question, printed on the front panel by the centre crease
  const yx = r.x + pw * 1, yy = r.y + ph * 2;
  g.strokeStyle = INK; g.lineWidth = 3; g.setLineDash([14, 9]);
  g.strokeRect(yx + pw * 0.4, yy + ph * 0.42, pw * 0.52, ph * 0.44); g.setLineDash([]);
  g.fillStyle = INK; g.font = '600 24px Inter'; g.textAlign = 'center';
  g.fillText('Refund from Billing', yx + pw * 0.66, yy + ph * 0.56);
  pill(g, yx + pw * 0.66, yy + ph * 0.71, 150, 44, 'Approve', 24);
  g.textAlign = 'left';
  // creases: a soft shade either side of every fold
  for (let ci = 1; ci < COLS; ci++) shadeLine(g, r.x + ci * pw, r.y, 0, r.h, true);
  for (let ri = 1; ri < ROWS; ri++) shadeLine(g, r.x, r.y + ri * ph, r.w, 0, false);
}
function shadeLine(g, x, y, w, h, vertical) {
  const k = vertical ? g.createLinearGradient(x - 14, 0, x + 14, 0) : g.createLinearGradient(0, y - 14, 0, y + 14);
  k.addColorStop(0, 'rgba(60,50,30,0)'); k.addColorStop(0.5, 'rgba(60,50,30,.09)'); k.addColorStop(1, 'rgba(60,50,30,0)');
  g.fillStyle = k;
  if (vertical) g.fillRect(x - 14, y, 28, h); else g.fillRect(x, y - 14, w, 28);
}
function pill(g, cx, cy, w, h, text, size) {
  g.fillStyle = VERM; round(g, cx - w / 2, cy - h / 2, w, h, h / 2); g.fill();
  g.fillStyle = '#fff'; g.font = `600 ${size}px Inter`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, cx, cy + 1); g.textBaseline = 'alphabetic';
  g.strokeStyle = VERM; g.lineWidth = Math.max(2, size / 9); g.lineCap = 'round';
  for (const [dx, dy, ex, ey] of [[-1, -0.5, -1.35, -0.9], [-1.08, 0, -1.45, 0], [-1, 0.5, -1.35, 0.9]]) {
    for (const sx of [1, -1]) {
      g.beginPath(); g.moveTo(cx + sx * -dx * w / 2 * 1.05, cy + dy * h); g.lineTo(cx + sx * -ex * w / 2 * 1.02, cy + ey * h); g.stroke();
    }
  }
}

export function drawCover(g, art, r = COVER) {
  g.fillStyle = PAPER; g.fillRect(r.x, r.y, r.w, r.h);
  fibres(g, r, 3000, 0.07);
  g.strokeStyle = INK; g.lineWidth = 3; g.setLineDash([16, 11]);
  g.strokeRect(r.x + 60, r.y + 60, r.w - 120, r.h - 120); g.setLineDash([]);
  const lw = 230, lh = lw * 151 / 800;
  g.drawImage(tinted(art.logo, INK, lw * 2, lh * 2), r.x + 96, r.y + 96, lw, lh);
  g.fillStyle = INK; g.textAlign = 'center'; g.font = '650 70px Inter';
  g.fillText('Refund from Billing', r.x + r.w / 2, r.y + 330);
  pill(g, r.x + r.w / 2, r.y + 460, 320, 96, 'Approve', 50);
  g.textAlign = 'left';
}

function drawBacks(g, art) {
  const n = ROWS * COLS;
  for (let k = 0; k < n; k++) {
    const r = back(k);
    g.fillStyle = '#f4efe3'; g.fillRect(r.x, r.y, r.w, r.h);
    fibres(g, r, 420, 0.06);
    g.strokeStyle = 'rgba(11,38,96,.07)'; g.lineWidth = 1;
    g.beginPath();
    for (let x = r.x + 17; x < r.x + r.w; x += 17) { g.moveTo(x + 0.5, r.y); g.lineTo(x + 0.5, r.y + r.h); }
    for (let y = r.y + 17; y < r.y + r.h; y += 17) { g.moveTo(r.x, y + 0.5); g.lineTo(r.x + r.w, y + 0.5); }
    g.stroke();
    // crop marks in the corners
    g.strokeStyle = 'rgba(11,38,96,.4)'; g.lineWidth = 1.6;
    g.beginPath();
    for (const [cx, cy, sx, sy] of [[r.x, r.y, 1, 1], [r.x + r.w, r.y, -1, 1], [r.x + r.w, r.y + r.h, -1, -1], [r.x, r.y + r.h, 1, -1]]) {
      g.moveTo(cx + sx * 10, cy + sy * 24); g.lineTo(cx + sx * 10, cy + sy * 10); g.lineTo(cx + sx * 24, cy + sy * 10);
    }
    g.stroke();
    // a registration target
    const tx = r.x + 34, ty = r.y + r.h - 34;
    g.strokeStyle = 'rgba(11,38,96,.3)'; g.lineWidth = 1.4;
    g.beginPath(); g.arc(tx, ty, 8, 0, Math.PI * 2); g.moveTo(tx - 13, ty); g.lineTo(tx + 13, ty); g.moveTo(tx, ty - 13); g.lineTo(tx, ty + 13); g.stroke();
    // the fold number
    g.fillStyle = 'rgba(11,38,96,.55)'; g.font = '600 17px Inter'; g.textAlign = 'right';
    g.fillText(`${String(k + 1).padStart(2, '0')} / ${n}`, r.x + r.w - 22, r.y + r.h - 24);
    g.textAlign = 'left';
    // the maker's mark, on the backs that swing up in the middle of the fold
    if (k % 4 === 1 || k % 4 === 2) {
      const lw = 120, lh = lw * 151 / 800;
      g.globalAlpha = 0.5;
      g.drawImage(tinted(art.logo, INK, lw * 2, lh * 2), r.x + r.w / 2 - lw / 2, r.y + r.h / 2 - lh / 2 - 8, lw, lh);
      g.globalAlpha = 1;
      g.fillStyle = 'rgba(11,38,96,.45)'; g.font = '500 13px Inter'; g.textAlign = 'center';
      g.fillText('one sheet, twelve panels', r.x + r.w / 2, r.y + r.h / 2 + 26);
      g.textAlign = 'left';
    }
  }
}

export function sheetTexture(art) {
  const c = document.createElement('canvas');
  c.width = c.height = ATLAS;
  const g = c.getContext('2d');
  drawFront(g, art); drawCover(g, art); drawBacks(g, art);
  return texture(c);
}

// the department cards: cell i (front) and cell i + 9 (back)
export function lidCell(i, back) { const k = i + (back ? 9 : 0); return { x: (k % 3) * LID.w, y: Math.floor(k / 3) * LID.h, w: LID.w, h: LID.h }; }
export function lidTexture(art) {
  const c = document.createElement('canvas');
  c.width = c.height = ATLAS;
  const g = c.getContext('2d');
  DISTRICT_NAMES.forEach((name, i) => {
    const d = district(name);
    const f = lidCell(i, false), b = lidCell(i, true);
    // front: the department's mark and name set large, its tools as printed tiles, and the scored hinge line at the foot
    g.fillStyle = tone(name, 0); g.fillRect(f.x, f.y, f.w, f.h);
    fibres(g, f, 900, 0.07);
    g.strokeStyle = 'rgba(11,38,96,.5)'; g.lineWidth = 3; round(g, f.x + 20, f.y + 20, f.w - 40, f.h - 58, 14); g.stroke();
    mark(g, art, d.tools[0], f.x + 46, f.y + 42, 74);
    g.fillStyle = INK; g.font = '700 64px Inter'; g.textBaseline = 'middle';
    g.fillText(name, f.x + 136, f.y + 82); g.textBaseline = 'alphabetic';
    const n = d.tools.length, size = n > 4 ? 88 : 96, gap = (f.w - 92 - n * size) / Math.max(1, n - 1);
    d.tools.forEach((t, k) => {
      const x = f.x + 46 + k * (size + gap), y = f.y + 150;
      g.fillStyle = 'rgba(11,38,96,.12)'; round(g, x + 3, y + 5, size, size, 20); g.fill();
      g.fillStyle = PAPER; round(g, x, y, size, size, 20); g.fill();
      g.strokeStyle = 'rgba(11,38,96,.45)'; g.lineWidth = 2.5; g.stroke();
      mark(g, art, t, x + size * 0.16, y + size * 0.16, size * 0.68);
    });
    g.strokeStyle = 'rgba(11,38,96,.35)'; g.lineWidth = 2; g.setLineDash([10, 8]);
    g.beginPath(); g.moveTo(f.x + 20, f.y + f.h - 16); g.lineTo(f.x + f.w - 20, f.y + f.h - 16); g.stroke(); g.setLineDash([]);
    g.fillStyle = tone(name, 0.18); g.fillRect(b.x, b.y, b.w, b.h);
    fibres(g, b, 900, 0.08);
    g.strokeStyle = 'rgba(11,38,96,.45)'; g.lineWidth = 3; g.setLineDash([12, 9]);
    g.strokeRect(b.x + 18, b.y + 18, b.w - 36, b.h - 36); g.setLineDash([]);
    mark(g, art, d.tools[0], b.x + b.w / 2 - 50, b.y + 64, 100);
    g.fillStyle = INK; g.font = '650 60px Inter'; g.textAlign = 'center';
    g.fillText(name, b.x + b.w / 2, b.y + 250); g.textAlign = 'left';
  });
  return texture(c);
}

function texture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
export { DISTRICTS };
