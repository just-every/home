// Which districts play the opening's first district and the three districts the requests draw into: the ones that stand nearest to
// chosen places on this screen (so they are in view whatever its shape), each a different district.
import * as THREE from 'three';
import { toPx } from './camera.js';

export function pickDistricts(hall, cam, w, h, narrow){
  const pts = hall.districts.map((d) => toPx(cam, new THREE.Vector3(d.cx, 0.78, d.cz), w, h));
  const used = new Set();
  const nearest = (fx, fy) => {
    let best = -1, bd = Infinity;
    pts.forEach((p, i) => {
      if (!p || used.has(i)) return;
      const dd = Math.hypot(p[0] - fx * w, p[1] - fy * h);
      if (dd < bd){ bd = dd; best = i; }
    });
    used.add(best);
    return best;
  };
  const origin = narrow ? nearest(0.5, 0.78) : nearest(0.4, 0.72);
  // the three districts the requests draw into, in turn
  // (the phone sees one district close up, the opening's own: every request redraws that one, in front of you)
  const chips = narrow
    ? [origin, origin, origin]
    : [nearest(0.16, 0.95), nearest(0.55, 0.82), nearest(0.66, 0.68)];
  return { origin, chips };
}
