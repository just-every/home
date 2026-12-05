// The outline drawing of a tool mark at rest, as fields the shader draws at a fixed on-screen line width whatever the
// mark's size: a white paper cut-out of the mark's real silhouette (its enclosed holes filled, as paper is cut), ruled
// round its edge and through its identifying inner strokes (mark-details.js).
//
// Marks are drawn two ways, and a mark can mix them: filled shapes, whose edges are ruled just inside, and drawn
// lines (a jar's glass, a chair's legs, a ring), which are ruled once along their centre rather than round both sides.
// A drawn line's white ends at its centre wherever it faces out, so every edge of the cut-out carries a rule.
//
// One BOX x BOX RGBA field per mark, in the atlas's layout. Distances are in texels, stored as sqrt(d / OUTLINE_RANGE)
// so they are fine near a line and still deep enough for a small mark's wide on-screen rule:
//   red    coverage of the cut-out (holes filled; a drawn line's white ends at its centre where it faces out)
//   green  distance to the nearest inner line: an identifying stroke (mark-details.js) or the edge of an enclosed hole
//   blue   distance inside the cut-out to its edge
//   alpha  distance to the centre line of the mark's own drawn lines
import { DETAILS } from './mark-details.js';

export const OUTLINE_RANGE = 48;   // texels: past a small mark's widest rule
const S = 2;                       // supersampling of the analysis
const SEED = 0.25 / S;            // texels: a centre line is one sample wide; its centre is this far inside the quad
const THIN = 4 * S;                // a drawn line is at most twice this thick (2x px): 8 texels

// two-pass chamfer distance (1, sqrt 2) from the seed pixels
function chamfer(seed, n){
  const d = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) d[i] = seed[i] ? 0 : 1e6;
  const R2 = Math.SQRT2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
    const i = y * n + x;
    let v = d[i];
    if (x > 0) v = Math.min(v, d[i - 1] + 1);
    if (y > 0){
      v = Math.min(v, d[i - n] + 1);
      if (x > 0) v = Math.min(v, d[i - n - 1] + R2);
      if (x < n - 1) v = Math.min(v, d[i - n + 1] + R2);
    }
    d[i] = v;
  }
  for (let y = n - 1; y >= 0; y--) for (let x = n - 1; x >= 0; x--){
    const i = y * n + x;
    let v = d[i];
    if (x < n - 1) v = Math.min(v, d[i + 1] + 1);
    if (y < n - 1){
      v = Math.min(v, d[i + n] + 1);
      if (x < n - 1) v = Math.min(v, d[i + n + 1] + R2);
      if (x > 0) v = Math.min(v, d[i + n - 1] + R2);
    }
    d[i] = v;
  }
  return d;
}

// the largest value within r pixels (square window, separable)
function localMax(d, n, r){
  const a = new Float32Array(n * n), b = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
    let m = 0;
    for (let k = Math.max(0, x - r); k <= Math.min(n - 1, x + r); k++) m = Math.max(m, d[y * n + k]);
    a[y * n + x] = m;
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
    let m = 0;
    for (let k = Math.max(0, y - r); k <= Math.min(n - 1, y + r); k++) m = Math.max(m, a[k * n + x]);
    b[y * n + x] = m;
  }
  return b;
}

// The centre lines of a mask's shapes, one sample wide and unbroken (Zhang-Suen thinning). A drawn line is ruled
// along this. (Taking every pixel that tops its neighbours along any one direction took the whole width of a straight
// run, where the depth is level along the line, so thick drawn lines were ruled at their full width.)
function centreLine(mask, n){
  const m = mask.slice(), O = [-n, -n + 1, 1, n + 1, n, n - 1, -1, -n - 1];
  for (let q = 0; q < n; q++) m[q] = m[(n - 1) * n + q] = m[q * n] = m[q * n + n - 1] = 0;
  // only pixels on a shape's edge can go: start from those, then follow the pixels each pass uncovers
  let cand = [];
  for (let i = 0; i < n * n; i++) if (m[i] && O.some((o) => !m[i + o])) cand.push(i);
  const seen = new Uint32Array(n * n);
  for (let step = 0, idle = 0, stamp = 1; idle < 2; step ^= 1, stamp++){
    const del = [];
    for (const i of cand){
      if (!m[i]) continue;
      const p2 = m[i - n], p3 = m[i - n + 1], p4 = m[i + 1], p5 = m[i + n + 1];
      const p6 = m[i + n], p7 = m[i + n - 1], p8 = m[i - 1], p9 = m[i - n - 1];
      const b = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
      if (b < 2 || b > 6) continue;
      const a = (!p2 && p3) + (!p3 && p4) + (!p4 && p5) + (!p5 && p6) + (!p6 && p7) + (!p7 && p8) + (!p8 && p9) + (!p9 && p2);
      if (a !== 1) continue;
      if (step === 0 ? p2 * p4 * p6 || p4 * p6 * p8 : p2 * p4 * p8 || p2 * p6 * p8) continue;
      del.push(i);
    }
    for (const i of del) m[i] = 0;
    idle = del.length ? 0 : idle + 1;
    const next = [];
    for (const i of cand) if (m[i] && seen[i] !== stamp){ seen[i] = stamp; next.push(i); }
    for (const i of del) for (const o of O){ const j = i + o; if (m[j] && seen[j] !== stamp){ seen[j] = stamp; next.push(j); } }
    cand = next;
  }
  // a part of one or two samples is a speck of an anti-aliased edge, not a line
  for (const px of parts(m, n)) if (px.length < 3) for (const i of px) m[i] = 0;
  return m;
}

// the connected parts of a mask (8-neighbour), each as its list of pixels
function parts(mask, n){
  const seen = new Uint8Array(n * n), out = [];
  for (let s = 0; s < n * n; s++){
    if (!mask[s] || seen[s]) continue;
    const px = [s];
    seen[s] = 1;
    for (let q = 0; q < px.length; q++){
      const x = px[q] % n, y = (px[q] / n) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++){
        const xx = x + dx, yy = y + dy, j = yy * n + xx;
        if (xx >= 0 && yy >= 0 && xx < n && yy < n && mask[j] && !seen[j]){ seen[j] = 1; px.push(j); }
      }
    }
    out.push(px);
  }
  return out;
}

// colour: the mark drawn in its BOX (marks.js); slug picks its inner strokes. Returns the field as ImageData.
export function outlineOf(colour, slug, box){
  const n = box * S, N = n * n;
  const big = document.createElement('canvas');
  big.width = big.height = n;
  const g = big.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high';
  g.drawImage(colour, 0, 0, n, n);
  const cover = g.getImageData(0, 0, n, n).data;
  const clear = new Uint8Array(N);
  for (let i = 0; i < N; i++) clear[i] = cover[i * 4 + 3] <= 128 ? 1 : 0;
  // the outside, flooded from the border; clear pixels it cannot reach are holes, filled in the cut-out
  const ext = new Uint8Array(N), st = [];
  const push = (i) => { if (clear[i] && !ext[i]){ ext[i] = 1; st.push(i); } };
  for (let q = 0; q < n; q++){ push(q); push((n - 1) * n + q); push(q * n); push(q * n + n - 1); }
  while (st.length){
    const i = st.pop(), x = i % n, y = (i / n) | 0;
    if (x > 0) push(i - 1); if (x < n - 1) push(i + 1); if (y > 0) push(i - n); if (y < n - 1) push(i + n);
  }

  // thickness: distance to the nearest clear pixel; a pixel is on a drawn line when nothing near it is deeper than THIN
  const depth = chamfer(clear, n);
  const deep = localMax(depth, n, THIN);
  // the centre line runs through the whole cut-out, so a drawn line's runs right up to the shape it joins
  const thin = new Uint8Array(N), solid = new Uint8Array(N);
  for (let i = 0; i < N; i++){ solid[i] = clear[i] ? 0 : 1; thin[i] = !clear[i] && deep[i] <= THIN ? 1 : 0; }
  const ridge = centreLine(solid, n);
  for (let i = 0; i < N; i++) if (!thin[i]) ridge[i] = 0;
  // a thin lump that no centre line runs through (a bead on a handle's end) is a small filled shape, ruled round its
  // edge: on a drawn line no pixel lies much further from the centre line than the line's half-width
  const dRidge = chamfer(ridge, n);
  const lump = new Uint8Array(N);
  for (let i = 0; i < N; i++) lump[i] = thin[i] && dRidge[i] > deep[i] + 3 ? 1 : 0;

  // the identifying inner strokes as one-texel centre lines
  g.clearRect(0, 0, n, n);
  const path = DETAILS[slug];
  const stroke = new Uint8Array(N);
  // enclosed holes in filled shapes are inner lines too, and give way with the other inner strokes on a small mark:
  // a hole cut as a stroke (a face's eyes and mouth) is drawn along its centre, a wider hole (a window, a coin's ring)
  // round its edge. Holes bounded by drawn lines (a jar's glass) are not drawn: the line's centre already draws them.
  const holeDepth = chamfer(solid, n);
  for (let i = 0; i < N; i++) if (!clear[i] || ext[i]) holeDepth[i] = 0;
  const holeDeep = localMax(holeDepth, n, THIN);
  const hole = new Uint8Array(N);
  for (let i = 0; i < N; i++) hole[i] = clear[i] && !ext[i] ? 1 : 0;
  const holeCentre = centreLine(hole, n);
  // a slender hole that runs along a drawn line (the gap inside a purse's handle) is bounded by that line, whose centre
  // already draws it: ruling the hole's centre as well doubled the line
  for (const px of parts(hole, n)){
    let edge = 0, drawn = 0;
    for (const i of px) for (const j of [i - 1, i + 1, i - n, i + n]) if (j >= 0 && j < N && !clear[j]){ edge++; drawn += thin[j]; }
    if (drawn > 0.25 * edge) for (const i of px) holeCentre[i] = 0;
  }
  for (let i = 0; i < N; i++){
    if (!hole[i]) continue;
    const x = i % n, y = (i / n) | 0;
    if (holeDeep[i] <= THIN){ stroke[i] = holeCentre[i]; continue; }
    for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, y > 0 ? i - n : -1, y < n - 1 ? i + n : -1]){
      if (j >= 0 && !clear[j] && !thin[j]){ stroke[i] = 1; break; }
    }
  }
  if (path){
    g.setTransform(S, 0, 0, S, 0, 0);
    g.lineWidth = 1;
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = '#000';
    g.stroke(new Path2D(path));
    g.setTransform(1, 0, 0, 1, 0, 0);
    const px = g.getImageData(0, 0, n, n).data;
    for (let i = 0; i < N; i++) if (px[i * 4 + 3] > 96) stroke[i] = 1;
  }
  // drawn lines well inside the silhouette (a face drawn in lines) are inner lines too, so they give way on a small
  // mark like any other face; those on or near its outline stay the outline
  const dOut = chamfer(ext, n);
  // the white of a drawn line ends at its centre on every side that faces out (both sides of a free-standing stroke):
  // its rule is then the mark's edge there, as a filled shape's rim is, and no white spills past the line. The outer
  // side is what the outside reaches without crossing the centre line.
  const outer = new Uint8Array(N), st2 = [];
  const reach = (j) => { if (thin[j] && !lump[j] && !ridge[j] && !outer[j]){ outer[j] = 1; st2.push(j); } };
  for (let i = 0; i < N; i++){
    if (!ext[i]) continue;
    const x = i % n, y = (i / n) | 0;
    if (x > 0) reach(i - 1); if (x < n - 1) reach(i + 1); if (y > 0) reach(i - n); if (y < n - 1) reach(i + n);
  }
  while (st2.length){
    const i = st2.pop(), x = i % n, y = (i / n) | 0;
    if (x > 0) reach(i - 1); if (x < n - 1) reach(i + 1); if (y > 0) reach(i - n); if (y < n - 1) reach(i + n);
  }
  const cutOut = new Uint8Array(N);
  for (let i = 0; i < N; i++) cutOut[i] = ext[i] || outer[i] ? 1 : 0;
  // where a drawn line faces out on one side only, it is the mark's edge there and the rim rules it, inside the cut
  // like any filled shape's edge; its centre line is kept only where it stands free (out on both sides) or inside
  const centre = ridge.slice();
  for (let i = 0; i < N; i++){
    if (!centre[i]) continue;
    let out = false, white = false;
    for (const o of [-n - 1, -n, -n + 1, -1, 1, n - 1, n, n + 1]){
      const j = i + o;
      if (outer[j]) out = true; else if (!cutOut[j] && !centre[j]) white = true;
    }
    if (out && white) ridge[i] = 0;
    else if (out) cutOut[i] = 1;   // standing free, the line is cut by its own rule (mark-glsl.js), not by a white thread
  }
  // pockets of a free line's white that its centre line closed off (the fork at a bar's rounded end) go with it
  const st3 = [];
  for (let i = 0; i < N; i++) if (cutOut[i] && !ext[i]) st3.push(i);
  while (st3.length){
    const i = st3.pop();
    for (const o of [-n, -1, 1, n]){
      const j = i + o;
      if (j >= 0 && j < N && thin[j] && !lump[j] && !centre[j] && !cutOut[j]){ cutOut[j] = 1; st3.push(j); }
    }
  }
  const dEdge = chamfer(cutOut, n);
  // a mark that runs to the side of its box (a lamp's disc, terrace's steps) is cut there too, so it is ruled there
  for (let i = 0; i < N; i++){
    const x = i % n, y = (i / n) | 0;
    dEdge[i] = Math.min(dEdge[i], x + 1, y + 1, n - x, n - y);
  }
  for (let i = 0; i < N; i++) if (ridge[i] && dOut[i] > 1.5 * THIN){ ridge[i] = 0; stroke[i] = 1; }
  const far = new Float32Array(N).fill(1e6);
  // every inner line is ruled from its one-sample centre line, as the drawn lines are, so a traced stroke and a
  // drawn line come out the rule's own width at any size rather than the width of their trace in texels
  const strokeC = centreLine(stroke, n);
  const dStroke = strokeC.some((v) => v) ? chamfer(strokeC, n) : far;
  const dLine = ridge.some((v) => v) ? chamfer(ridge, n) : far;

  // down to atlas texels: each field at the texel centre, in texels
  const out = new ImageData(box, box);
  const enc = (v) => Math.round(Math.sqrt(Math.min(Math.max(v, 0) / OUTLINE_RANGE, 1)) * 255);
  for (let y = 0; y < box; y++) for (let x = 0; x < box; x++){
    const i0 = (y * S) * n + x * S, quad = [i0, i0 + 1, i0 + n, i0 + n + 1];
    const avg = (d) => 0.25 * (d[i0] + d[i0 + 1] + d[i0 + n] + d[i0 + n + 1]) / S;
    const inside = quad.filter((i) => !cutOut[i]).length;
    const o = (y * box + x) * 4;
    out.data[o] = Math.round(inside / 4 * 255);
    out.data[o + 1] = enc(avg(dStroke) - SEED);
    out.data[o + 2] = enc(avg(dEdge) - 0.5 / S);   // the edge lies half a sample outside the first inside sample
    out.data[o + 3] = enc(avg(dLine) - SEED);
  }
  return out;
}
