// The seed tools' marks, rasterised once at load into mipmapped atlases that the desk shaders print and cut logos
// from: the true colours (premultiplied RGBA) for the marks the colour run lights (colour-glsl.js), and the outline
// fields (mark-outline.js) for the white cut-out each mark is at rest. Reds and oranges that would compete with the
// vermilion tab on your sheet are toned down a little. `wash` is each mark's own colour as a pastel: the wash its desk
// takes as the mark lights up (colour-glsl.js). `masks` keeps each mark as ink density (alpha) for the
// district plates.
import * as THREE from 'three';
import { MARKS, MARK_COLS, MARK_ROWS, MARK_CELL } from './district-data.js';
import { outlineOf } from './mark-outline.js';

// a mark carries colour (its runs light it, its desk takes its wash) when its mean chroma is at least this
export const CHROMA_MIN = 0.2;
const BOX = 104;   // a mark's box inside its 128 px cell; the margin keeps mip levels from bleeding

function loadImage(src){
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('mark failed: ' + src));
    img.src = src;
  });
}

function drawBox(img){
  const c = document.createElement('canvas');
  c.width = c.height = BOX;
  const g = c.getContext('2d', { willReadFrequently: true });
  const k = Math.min(BOX / img.width, BOX / img.height);
  const w = img.width * k, h = img.height * k;
  g.drawImage(img, (BOX - w) / 2, (BOX - h) / 2, w, h);
  return c;
}

function rgbToHsl(r, g, b){
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function hslToRgb(h, s, l){
  const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

// true colours, with vermilion-like reds and oranges (hue within ~30 deg of the tab) softened. Also how much colour
// the mark carries (the mean chroma of its covered pixels, 0 for a mark drawn in greys and ink) and its own colour as
// a pastel: the hue that carries most of its colour, at the lightness of the site's washes
const HUES = 12;
const WASH_S = 0.55, WASH_L = 0.8;   // a wash's most saturation and its lightness (the site's pastels sit about here)
function colourOf(img){
  const c = drawBox(img);
  const g = c.getContext('2d', { willReadFrequently: true });
  const d = g.getImageData(0, 0, BOX, BOX), px = d.data;
  let chroma = 0, cover = 0;
  const bins = Array.from({ length: HUES }, () => [0, 0, 0, 0]);   // weight, and the weighted r, g, b
  for (let i = 0; i < px.length; i += 4){
    if (!px[i + 3]) continue;
    const a = px[i + 3] / 255;
    const ch = (Math.max(px[i], px[i + 1], px[i + 2]) - Math.min(px[i], px[i + 1], px[i + 2])) / 255;
    chroma += a * ch;
    cover += a;
    const [h, s, l] = rgbToHsl(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255);
    const dh = Math.min(Math.abs(h - 9), 360 - Math.abs(h - 9));
    const near = Math.max(0, 1 - dh / 30) * Math.min(1, s / 0.5);
    if (near > 0){
      const [r, gg, b] = hslToRgb(h, s * (1 - 0.35 * near), l * (1 - 0.1 * near));
      px[i] = r * 255; px[i + 1] = gg * 255; px[i + 2] = b * 255;
    }
    const bin = bins[Math.floor(h / 360 * HUES) % HUES], wgt = a * ch;
    bin[0] += wgt; bin[1] += wgt * px[i]; bin[2] += wgt * px[i + 1]; bin[3] += wgt * px[i + 2];
  }
  g.putImageData(d, 0, 0);
  const top = bins.reduce((x, y) => (y[0] > x[0] ? y : x));
  const [h, s] = top[0] > 0 ? rgbToHsl(top[1] / top[0] / 255, top[2] / top[0] / 255, top[3] / top[0] / 255) : [0, 0];
  return { canvas: c, chroma: cover ? chroma / cover : 0, wash: hslToRgb(h, Math.min(s, WASH_S), WASH_L) };
}

// ink density in alpha, for the plates
function densityOf(img){
  const c = drawBox(img);
  const g = c.getContext('2d', { willReadFrequently: true });
  const d = g.getImageData(0, 0, BOX, BOX), px = d.data;
  for (let i = 0; i < px.length; i += 4){
    const lum = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
    const ink = (px[i + 3] / 255) * Math.min(1, Math.pow(1 - lum, 0.6) * 1.15);
    px[i] = px[i + 1] = px[i + 2] = 0;
    px[i + 3] = Math.round(ink * 255);
  }
  g.putImageData(d, 0, 0);
  return c;
}

export function buildMarkAtlas(){
  const atlas = document.createElement('canvas');
  atlas.width = MARK_COLS * MARK_CELL; atlas.height = MARK_ROWS * MARK_CELL;
  const tex = new THREE.CanvasTexture(atlas);
  tex.premultiplyAlpha = true;          // so mip levels average colour and coverage together
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  // the outline fields (mark-outline.js) share the layout: raw values (distances), all four channels, so they are
  // kept as data rather than a canvas (which would premultiply them by alpha). Rows are stored bottom up, as the
  // colour atlas is uploaded.
  const W = atlas.width, H = atlas.height;
  const field = new Uint8Array(W * H * 4);
  for (let i = 0; i < W * H; i++) field.set([0, 255, 0, 255], i * 4);   // no cut, far from every line
  const outlines = new THREE.DataTexture(field, W, H);
  outlines.generateMipmaps = true;
  outlines.minFilter = THREE.LinearMipmapLinearFilter;
  outlines.magFilter = THREE.LinearFilter;
  outlines.anisotropy = 4;
  const masks = {};
  const chroma = new Float32Array(MARKS.length);   // how much colour each mark carries (colourOf), once ready
  // each mark's own colour as a pastel (colourOf), and 1 in w when it carries colour at all, once ready
  const wash = MARKS.map(() => new THREE.Vector4(1, 1, 1, 0));
  const ready = Promise.all(MARKS.map((slug) => loadImage(`/marks/${slug}.svg`))).then((imgs) => {
    const g = atlas.getContext('2d');
    imgs.forEach((img, i) => {
      masks[MARKS[i]] = densityOf(img);
      const x = (i % MARK_COLS) * MARK_CELL + (MARK_CELL - BOX) / 2, y = Math.floor(i / MARK_COLS) * MARK_CELL + (MARK_CELL - BOX) / 2;
      const { canvas: col, chroma: k, wash: p } = colourOf(img);
      chroma[i] = k;
      wash[i].set(p[0], p[1], p[2], k >= CHROMA_MIN ? 1 : 0);
      g.drawImage(col, x, y);
      const f = outlineOf(col, MARKS[i], BOX).data;
      for (let r = 0; r < BOX; r++) field.set(f.subarray(r * BOX * 4, (r + 1) * BOX * 4), ((H - 1 - (y + r)) * W + x) * 4);
    });
    tex.needsUpdate = true;
    outlines.needsUpdate = true;
  });
  return { texture: tex, outlines, masks, chroma, wash, ready };
}
