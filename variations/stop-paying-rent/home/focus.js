// ?tool=<slug>: the link back from a tool's plate. That tool's column of desks is lit: it prints lighter and in its
// district's own ink, its desks pulse in a slow wave running away from you, its logos keep their own colours far
// out, and a tag names it. If the column runs along the floor, the landing stands over its lane (story.js
// shiftLanding); if it runs up a wall or overhead, the page opens at the risen view (p = 0.5), where every column
// is in sight. ?p= still wins. Without the param nothing here runs and the scene is unchanged.
import * as THREE from 'three';
import { W, deskAnchor, phiOf, wrapS } from './world.js';
import { MARKS, COLUMN_MARK, TOOL_NAMES } from './district-data.js';
import { projectPx } from './lens.js';

export const FOCUS = (() => {
  const slug = new URLSearchParams(location.search).get('tool');
  if (!slug) return null;
  const mark = MARKS.indexOf(slug);
  if (mark < 0) { console.error(`?tool=${slug}: no column of desks carries this tool`); return null; }
  // a tool may hold more than one column; take the one nearest the floor, below the copy
  const cols = COLUMN_MARK.map((m, c) => (m === mark ? c : -1)).filter((c) => c >= 0);
  const col = cols.reduce((a, c) => (Math.abs(phiOf(wrapS(c * W.SPS))) < Math.abs(phiOf(wrapS(a * W.SPS))) ? c : a));
  const s = wrapS(col * W.SPS);
  return { slug, name: TOOL_NAMES[slug], col, floor: Math.abs(phiOf(s)) < 0.3, ds: s };
})();

const AHEAD = [9, 13, 18, 26, 36, 50, 70];   // metres ahead of the eye to try, nearest first

export function setupFocus(shared, layer){
  if (!FOCUS) return { update(){} };
  shared.uFocus.value.set(FOCUS.col, 1);
  const tag = document.createElement('div');
  tag.className = 'tag tag-focus';
  const arrow = document.createElement('span');
  arrow.className = 'tag-arrow';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '\u2192';
  tag.append(arrow, document.createTextNode(FOCUS.name));
  layer.appendChild(tag);
  const v = new THREE.Vector3(), q = [0, 0];
  let shown = null, edge = null;
  return {
    update(camera, w, h, twist, avoid, p){
      // anchor the tag on the nearest desk of the column that is on screen, clear of the nav and the copy
      let ok = false;
      for (const ahead of AHEAD){
        const row = Math.max(0, Math.round((W.Z0 - camera.position.z + ahead) / W.SPZ));
        deskAnchor(FOCUS.col, row, 1.3, twist, v);
        ok = !!projectPx(camera, v, w, h, q) && q[0] > 70 && q[0] < w - 70 && q[1] > 110 && q[1] < h - 12;
        if (ok && avoid && q[0] > avoid.left - 70 && q[0] < avoid.right + 70 && q[1] > avoid.top - 30 && q[1] < avoid.bottom + 40) ok = false;
        if (ok) break;
      }
      // around the risen view (where a deep link opens), if no desk of the column is in clear view, hold the tag at
      // the frame edge with a small arrow toward it; elsewhere on the path it simply fades as before
      let atEdge = false;
      if (!ok && Math.abs(p - 0.5) < 0.15){
        const row = Math.max(0, Math.round((W.Z0 - camera.position.z + AHEAD[3]) / W.SPZ));
        deskAnchor(FOCUS.col, row, 1.3, twist, v);
        v.project(camera);
        if (v.z < 1){
          const dx = v.x, dy = -v.y, k = 1 / Math.max(Math.abs(dx), Math.abs(dy), 1e-6);
          const x = (dx * k + 1) / 2 * w, y = (dy * k + 1) / 2 * h;
          q[0] = Math.min(Math.max(x, 60), w - 60); q[1] = Math.min(Math.max(y, 120), h - 24);
          arrow.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(3)}rad)`;
          ok = atEdge = true;
        }
      }
      if (edge !== atEdge){ edge = atEdge; tag.classList.toggle('is-edge', atEdge); }
      const o = ok ? '1' : '0';
      if (shown !== o) { shown = o; tag.style.opacity = o; }
      if (ok) tag.style.transform = `translate(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px) translate(-50%, ${atEdge ? '-50%' : '-100%'})`;
    },
  };
}
