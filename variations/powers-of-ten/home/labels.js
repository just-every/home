// HTML ink labels anchored to projected 3D points: the hovered desk's job in the hall, and over the city the tool
// whose halls fill each lane.
import * as THREE from 'three';
import { deskAnchor } from './world.js';
import { jobFor } from './interact.js';
import { projectPx } from './lens.js';
import { RING, wrap } from './ring-math.js';
import { MARKS, TOOL_NAMES } from './district-data.js';

// over the city: the lane you started in (Nectar's), and a few neighbouring lanes by their tool, since each lane of
// tubes is one tool's halls (lane offsets from Nectar's; laneMark in macro-frag.js)
const CITY = [0, -2, -6, 4, 8, 12];
const toolOf = (off) => TOOL_NAMES[MARKS[((off % MARKS.length) + MARKS.length) % MARKS.length]];

export function setupLabels(layer){
  const mk = (cls, text) => {
    const el = document.createElement('div');
    el.className = 'tag ' + cls;
    el.textContent = text;
    layer.appendChild(el);
    return el;
  };
  const hover = mk('tag-job', '');
  const city = CITY.map((off) => ({
    el: mk('tag-city' + (off ? '' : ' tag-ask'), off ? toolOf(off) + ' halls' : toolOf(0) + ' halls, where you started'),
    at: wrap(new THREE.Vector3(off * RING.LANE_P, RING.G + 2 * RING.TUBE_R, off ? -700 - 90 * Math.abs(off) : -120)),
  }));
  const v = new THREE.Vector3(), q = [0, 0];
  // write a style only when it changes, so idle frames neither allocate nor dirty style
  const set = (el, k, val) => { if (el['_' + k] !== val){ el['_' + k] = val; el.style[k] = val; } };

  function put(el, world, camera, w, h, opacity, avoid = null){
    if (opacity <= 0.01 || !projectPx(camera, world, w, h, q)){ set(el, 'opacity', '0'); return; }
    // a label never sits on the copy, and never runs off the frame: one that would is hidden
    const lw = el.offsetWidth || 80, lh = el.offsetHeight || 20;
    const x0 = q[0] - lw / 2, y0 = q[1] - lh;
    if (x0 < 8 || x0 + lw > w - 8 || y0 < 70){ set(el, 'opacity', '0'); return; }
    if (avoid && x0 < avoid.right + 12 && x0 + lw > avoid.left - 12 && y0 < avoid.bottom + 12 && y0 + lh > avoid.top - 12){ set(el, 'opacity', '0'); return; }
    set(el, 'opacity', opacity >= 1 ? '1' : opacity.toFixed(2));
    set(el, 'transform', `translate(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px) translate(-50%, -100%)`);
  }
  return {
    update(camera, w, h, s, inter, twist, copyRect){
      city.forEach((c) => put(c.el, c.at, camera, w, h, s.city || 0, copyRect));
      const target = inter.st.hover || inter.st.pin;
      if (target){
        const job = jobFor(target.col, target.row);
        if (hover.textContent !== job) hover.textContent = job;
        put(hover, deskAnchor(target.col, target.row, 1.25, twist, v), camera, w, h, 1);
      } else {
        set(hover, 'opacity', '0');
      }
    },
  };
}
