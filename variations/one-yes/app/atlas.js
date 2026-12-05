// The faces of the tiles, painted once. At rest a tile is clean card with its tool's own mark and an empty box;
// finished, the same tile is its tool's pastel, the mark on a white medallion and the box ticked. One extra tile, the
// waiting yes, is vermilion.
import * as THREE from 'three';
import { ATLAS, NAVY, VERMILION } from './config.js';
import { loadMark } from './tools.js';

const { cols, rows, cw, ch, restRows } = ATLAS;
export const WAITING = 35;   // the atlas cell after the thirty-five tools

function hex(c) { return [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; }
function lift(c, k) {   // a pastel a little more saturated, so it carries from far away
  const [r, g, b] = hex(c), m = (r + g + b) / 3;
  const f = (v) => Math.max(0, Math.min(255, Math.round(m + (v - m) * k)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function round(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// the mark, drawn as it is, fitted inside a box (rasterised large first so it stays crisp when the face is minified)
function drawMark(g, img, cx, cy, box) {
  const k = Math.min(box / img.width, box / img.height);
  g.drawImage(img, cx - (img.width * k) / 2, cy - (img.height * k) / 2, img.width * k, img.height * k);
}

function tick(g, cx, cy, r) {
  g.fillStyle = NAVY; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  g.strokeStyle = '#fffdf6'; g.lineWidth = r * 0.26; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(cx - r * 0.42, cy + r * 0.02); g.lineTo(cx - r * 0.1, cy + r * 0.34); g.lineTo(cx + r * 0.46, cy - r * 0.3); g.stroke();
}

// The cell is the printed face, edge to edge (the bevel and sides are drawn by the shader in card stock). Its corners
// match the card's: outside them is stock, which only the far slabs ever show. A fine ink line runs round the very edge,
// where print meets bevel, so every tile reads as a drawn object.
const RAD = 19.5;                       // the face's corner radius in texels, from TILE.R and TILE.B
const STOCK = '#f1e9d8';
const MARK = { y: 0.44, box: 0.52 };    // the mark sits in the same place at rest and finished, so the turn never doubles it
const CHECK = { y: 0.845, r: 0.085 };   // the box that is empty at rest and ticked when done

function face(g, x, y, fill, rim) {
  g.fillStyle = STOCK; g.fillRect(x, y, cw, ch);
  g.fillStyle = fill; round(g, x, y, cw, ch, RAD); g.fill();
  g.strokeStyle = rim; g.lineWidth = 3; round(g, x + 1.5, y + 1.5, cw - 3, ch - 3, RAD - 1.5); g.stroke();
}

function restFace(g, x, y, img) {
  const paper = g.createLinearGradient(0, y, 0, y + ch);
  paper.addColorStop(0, '#fffefa'); paper.addColorStop(1, '#f5efe1');
  face(g, x, y, paper, 'rgba(20,48,106,.5)');
  drawMark(g, img, x + cw / 2, y + ch * MARK.y, cw * MARK.box);
  g.strokeStyle = 'rgba(20,48,106,.3)'; g.lineWidth = 4;
  g.beginPath(); g.arc(x + cw / 2, y + ch * CHECK.y, cw * CHECK.r - 2, 0, 7); g.stroke();
}

function doneFace(g, x, y, tool, img) {
  const fill = g.createLinearGradient(0, y, 0, y + ch);
  fill.addColorStop(0, lift(tool.pastel, 1.25)); fill.addColorStop(1, lift(tool.pastel, 1.5));
  face(g, x, y, fill, 'rgba(20,48,106,.58)');
  g.fillStyle = tool.accent;   // the tool's own colour as a band along the top
  round(g, x + 24, y + 19, cw - 48, 15, 7.5); g.fill();
  const cx = x + cw / 2, cy = y + ch * MARK.y, R = cw * 0.38;
  g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.strokeStyle = 'rgba(20,48,106,.2)'; g.lineWidth = 2.5; g.stroke();
  drawMark(g, img, cx, cy, cw * MARK.box);
  tick(g, cx, y + ch * CHECK.y, cw * CHECK.r);
}

function waitingFace(g, x, y, done) {
  face(g, x, y, VERMILION, '#8f2712');
  g.strokeStyle = '#fffdf6'; g.lineWidth = 4;
  round(g, x + 13, y + 13, cw - 26, ch - 26, 10); g.stroke();
  const cx = x + cw / 2, cy = y + ch * MARK.y;
  if (done) tick(g, cx, cy, cw * 0.27);
  else { g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(cx, cy, cw * 0.27, 0, 7); g.fill(); g.fillStyle = VERMILION; g.font = '800 112px Inter, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', cx, cy + 5); }
}

export async function buildAtlas(tools) {
  const marks = await Promise.all(tools.map((t) => loadMark(t.slug)));
  const canvas = document.createElement('canvas');
  canvas.width = cols * cw; canvas.height = rows * ch;
  const g = canvas.getContext('2d');
  g.imageSmoothingQuality = 'high';
  const at = (i, done) => [(i % cols) * cw, (Math.floor(i / cols) + (done ? restRows : 0)) * ch];
  tools.forEach((t, i) => {
    restFace(g, ...at(i, false), marks[i]);
    doneFace(g, ...at(i, true), t, marks[i]);
  });
  waitingFace(g, ...at(WAITING, false), false);
  waitingFace(g, ...at(WAITING, true), true);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture: tex, canvas };
}
