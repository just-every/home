// District names hung beside the flight: as the camera passes each district a small tag with its lead tool's mark
// stands a little way ahead of it, so the flight reads as a run through a city of departments.
import * as THREE from 'three';
import { W, DISTRICTS, hallPoint } from './world.js';
import { KEYS, pathPoint } from './flight.js';
import { projectPx } from './lens.js';
import { clearOfCopy } from './avoid.js';

export function setupTags(layer){
  // where the camera passes each district's centre column (unwrapped s along the flight), and a point just ahead
  const N = 600, samples = Array.from({ length: N + 1 }, (_, i) => i / N);
  const P = new THREE.Vector3();
  // the path's s near p (its keys, linearly: close enough to place a tag)
  const sOfP = (p) => {
    let k = 0;
    while (k < KEYS.length - 2 && p > KEYS[k + 1].p) k++;
    const a = KEYS[k], b = KEYS[k + 1], t = (p - a.p) / (b.p - a.p);
    return a.s + (b.s - a.s) * t;
  };
  const tags = [];
  DISTRICTS.forEach((d, i) => {
    let sc = i * W.DCOLS * W.SPS;
    while (sc > -10) sc -= W.PER;            // unwrapped the way the flight goes round
    let best = -1, bd = 1e9;
    for (const p of samples){ const e = Math.abs(sOfP(p) - sc); if (e < bd){ bd = e; best = p; } }
    if (bd > 3 || best < 0.03 || best > 0.7) return;
    pathPoint(best, P);
    const z = P.z - 16;
    const anchor = hallPoint(sc, 2.4, z, new THREE.Vector3());
    const el = document.createElement('div');
    el.className = 'district-tag';
    el.innerHTML = `<img src="/marks/${d.tools[0]}.svg" alt="" width="20" height="20"><span>${d.name}</span>`;
    el.style.setProperty('--c', d.ink);
    layer.appendChild(el);
    tags.push({ el, anchor, name: d.name, shown: false });
  });
  const q2 = [0, 0];
  return {
    // except: the district the stop label is naming right now (its own tag would only repeat it); stop: its box
    update(camera, w, h, hide, except, copy, stop){
      for (const t of tags){
        const d = t.anchor.distanceTo(camera.position);
        const q = !hide && t.name !== except && d < 70 && d > 5 ? projectPx(camera, t.anchor, w, h, q2) : null;
        const sc = Math.min(Math.max(26 / d, 0.75), 1.5);
        if (q && !t.hw){ t.hw = 0.5 * t.el.offsetWidth; t.hh = 0.5 * t.el.offsetHeight; }
        // the whole pill inside the frame (clear of the nav), never only its middle
        const on = !!q && q[0] - t.hw * sc > 10 && q[0] + t.hw * sc < w - 10 && q[1] - t.hh * sc > 76 && q[1] + t.hh * sc < h - 16
          && clearOfCopy(copy, q[0], q[1], t.hw * sc, t.hh * sc) && clearOfCopy(stop, q[0], q[1], t.hw * sc, t.hh * sc, 8);
        if (on !== t.shown){ t.shown = on; t.el.classList.toggle('on', on); }
        if (on) t.el.style.transform = `translate(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px) translate(-50%, -50%) scale(${sc.toFixed(3)})`;
      }
    },
  };
}
