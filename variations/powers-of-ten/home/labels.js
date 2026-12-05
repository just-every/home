// HTML ink labels anchored to projected 3D points: trays and the hovered desk's job (districts are plates in the world).
import * as THREE from 'three';
import { W, deskAnchor } from './world.js';
import { jobFor } from './interact.js';
import { TRAYS } from './desk.js';
import { projectPx } from './lens.js';
import { RING, wrap } from './ring-math.js';
import { DISTRICTS, MARKS } from './district-data.js';

// over the city: your own hall, and a few neighbouring lanes by the department their tool serves, so the tubes read
// as halls of work (lane offsets from yours; each lane is one tool's halls)
const CITY = [0, -2, -6, 4, 8, 12];
const deptOf = (off) => { const slug = MARKS[((off % MARKS.length) + MARKS.length) % MARKS.length]; return DISTRICTS.find((d) => d.tools.includes(slug)).name; };

export function setupLabels(layer){
  const mk = (cls, text) => {
    const el = document.createElement('div');
    el.className = 'tag ' + cls;
    el.textContent = text;
    layer.appendChild(el);
    return el;
  };
  const trays = TRAYS.map((t, i) => mk('tag-tray' + (i === 2 ? ' tag-ask' : ''), t.label));
  let narrow = null;
  const hover = mk('tag-job', '');
  const city = CITY.map((off) => ({
    el: mk('tag-city' + (off ? '' : ' tag-ask'), off ? deptOf(off) + ' halls' : 'Your hall'),
    at: wrap(new THREE.Vector3(off * RING.LANE_P, RING.G + 2 * RING.TUBE_R, off ? -700 - 90 * Math.abs(off) : -120)),
  }));
  const v = new THREE.Vector3(), q = [0, 0], OFF = new THREE.Vector3(0, 0, 0.23);
  // write a style only when it changes, so idle frames neither allocate nor dirty style
  const set = (el, k, val) => { if (el['_' + k] !== val){ el['_' + k] = val; el.style[k] = val; } };

  function put(el, world, camera, w, h, opacity, below = false, avoid = null){
    if (opacity <= 0.01 || !projectPx(camera, world, w, h, q)){ set(el, 'opacity', '0'); return; }
    // a label never sits on the copy, and never runs off the frame: one that would is hidden
    const lw = el.offsetWidth || 80, lh = el.offsetHeight || 20;
    const x0 = q[0] - lw / 2, y0 = below ? q[1] + 6 : q[1] - lh;
    if (x0 < 8 || x0 + lw > w - 8 || y0 < 70){ set(el, 'opacity', '0'); return; }
    if (avoid && x0 < avoid.right + 12 && x0 + lw > avoid.left - 12 && y0 < avoid.bottom + 12 && y0 + lh > avoid.top - 12){ set(el, 'opacity', '0'); return; }
    set(el, 'opacity', opacity >= 1 ? '1' : opacity.toFixed(2));
    set(el, 'transform', `translate(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px) translate(-50%, ${below ? '6px' : '-100%'})`);
  }
  return {
    update(camera, w, h, s, desk, inter, twist, copyRect){
      // short tray names on narrow screens
      const isNarrow = w < 600;
      if (isNarrow !== narrow){
        narrow = isNarrow;
        trays.forEach((el, i) => { el.textContent = narrow ? TRAYS[i].short : TRAYS[i].label; });
      }
      trays.forEach((el, i) => {
        const m = desk.trays[i];
        const p = v.copy(m.position).add(OFF);
        put(el, p, camera, w, h, s.trays > 0.6 ? (s.trays - 0.6) / 0.4 : 0, true, copyRect);
      });
      city.forEach((c) => put(c.el, c.at, camera, w, h, s.city || 0, false, copyRect));
      const target = inter.st.hover || inter.st.pin;
      if (inter.st.overSheet){
        set(hover, 'opacity', '0');          // the sheet carries its own controls
      } else if (inter.st.overTray >= 0){
        set(hover, 'opacity', '0');          // the trays carry their own names
      } else if (target && !(target.col === 0 && target.row === 0)){
        const job = jobFor(target.col, target.row);
        if (hover.textContent !== job) hover.textContent = job;
        put(hover, deskAnchor(target.col, target.row, 1.25, twist, v), camera, w, h, 1);
      } else if (target){
        if (hover.textContent !== 'your desk') hover.textContent = 'your desk';
        put(hover, deskAnchor(0, 0, W.DESK_TOP * W.OWN, twist, v), camera, w, h, 1, true);
      } else {
        set(hover, 'opacity', '0');
      }
    },
  };
}
