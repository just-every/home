// The night stage: the clock on the wall, the line for each beat, the 3:00 incident tag and how the copy turns in a sweep.
// The base wall is the real text, coloured for outside the sweep; a copy over it is coloured for inside the sweep. No
// sweep's edge crosses the copy: the scene holds the copy's box on its side and turns it at once (night-glsl.js
// holdMask), and the two layers cross-fade with it.
import * as THREE from 'three';
import { fmtClock } from '../scene/clock.js';
import { deskAnchor } from '../scene/world.js';

export const FLARE = { col: 10, row: 6 };   // the broken desk: Status, up the right wall

export function setupWall(stage){
  const base = stage.querySelector('[data-layer="base"]');
  const over = stage.querySelector('[data-layer="over"]');
  over.innerHTML = base.innerHTML;
  over.querySelectorAll('.sr-only').forEach((n) => n.remove());
  over.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'));
  over.querySelectorAll('h2').forEach((h) => { const p = document.createElement('p'); p.className = h.className; p.dataset.beat = h.dataset.beat; p.innerHTML = h.innerHTML; h.replaceWith(p); });
  const clocks = [...stage.querySelectorAll('[data-clock]')];
  const lines = [base, over].map((w) => [...w.querySelectorAll('[data-beat]')]);
  const inc = stage.querySelector('#incident');
  const incText = inc.querySelector('[data-incident]');
  const anchor = new THREE.Vector3();
  const q = [0, 0];
  let lastClock = '', lastWall = '', baseInk = null, overInk = null, lastFixed = null;
  // a line slides the whole of its arrival but is at full ink a quarter of the way in: it is never left half printed
  const setO = (el, o) => {
    const k = o.toFixed(2);
    if (el._o === k) return;
    el._o = k; el.style.opacity = Math.min(1, 4 * o).toFixed(2); el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
    el.style.transform = `translateY(${((1 - o) * 12).toFixed(1)}px)`;
  };
  return {
    // the box the scene clears behind the text (CSS px), or null
    clearRect(){
      const c = base.querySelector('.clock').getBoundingClientRect();
      // the line that leads (the most visible one, even while it is still fading in, so it never lands on bright rays)
      const vis = lines[0].reduce((best, l) => (l._o && parseFloat(l._o) > 0.02 && (!best || parseFloat(l._o) > parseFloat(best._o)) ? l : best), null);
      if (!vis) return c;
      const r = vis.getBoundingClientRect();
      return { left: Math.min(c.left, r.left), top: c.top, right: Math.max(c.right, r.right), bottom: r.bottom };
    },
    // the box a sweep holds and turns as a unit (CSS px): the clock and every line's place, so it never changes mid-sweep
    holdRect(){
      const r = { ...base.querySelector('.clock').getBoundingClientRect().toJSON() };
      for (const l of lines[0]){
        const b = l.getBoundingClientRect();
        r.left = Math.min(r.left, b.left); r.right = Math.max(r.right, b.right); r.bottom = Math.max(r.bottom, b.bottom);
      }
      return r;
    },
    update(S, scene){
      const t = fmtClock(S.minutes);
      if (t !== lastClock){ lastClock = t; clocks.forEach((c) => { c.textContent = t; }); }
      lines.forEach((ls) => ls.forEach((l, i) => setO(l, S.beats[i])));
      const bi = S.nightA > 0.5, oi = S.nightB > 0.5;
      if (bi !== baseInk){ baseInk = bi; base.classList.toggle('is-ink', bi); }
      if (oi !== overInk){ overInk = oi; over.classList.toggle('is-ink', oi); }
      // while a sweep passes, the whole copy turns at once with the box the scene holds behind it (night-glsl.js
      // holdMask): the base in the colours outside the sweep, the copy over it in the colours inside, cross-faded
      const hold = S.wipe >= 0 ? Math.max(scene.shared.uHold.value, 0) : 0;
      const k = (S.wall * (1 - hold)).toFixed(2) + '/' + (S.wall * hold).toFixed(2);
      if (k !== lastWall){
        lastWall = k;
        base.style.opacity = (S.wall * (1 - hold)).toFixed(2); base.style.visibility = S.wall > 0.01 ? 'visible' : 'hidden';   // the real headings stay readable to assistive tech
        over.style.opacity = (S.wall * hold).toFixed(2); over.style.visibility = S.wall * hold > 0.01 ? 'visible' : 'hidden';
      }
      // 3:00: the tag over the on-call desk, red while it burns, green once fixed
      const o = Math.max(S.flare[0], S.flare[1]);
      if (o > 0.01){
        deskAnchor(FLARE.col, FLARE.row, 3.2, scene.shared.uTwist.value, anchor);
        const p = scene.project(anchor, q);
        if (p){
          const st = stage.getBoundingClientRect().top;
          const x = Math.min(Math.max(p[0] - inc.offsetWidth / 2, 10), scene.size[0] - inc.offsetWidth - 10);
          inc.style.transform = `translate(${x.toFixed(1)}px, ${(p[1] - st - inc.offsetHeight - 10).toFixed(1)}px)`;
        }
        const fixed = S.flare[1] > S.flare[0];
        if (fixed !== lastFixed){ lastFixed = fixed; inc.classList.toggle('fixed', fixed); incText.textContent = fixed ? 'Fixed' : 'Checkout is failing'; }
      }
      inc.style.opacity = o.toFixed(2);
    },
  };
}
