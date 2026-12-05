// The hero's choreography: where the pen is, what the visitor's pointer does (it is the pen), the three chips, the
// camera's small parallax and lean, and the never-stops view further down the page (never.js).
import * as THREE from 'three';
import { OPEN } from './clock.js';
import { toPx, vanishing, floorAt, AXES } from './camera.js';
import { H } from './hall.js';
import { setupChips } from './chips.js';
import { neverView } from './never.js';
import { clearAngle } from './pen.js';

export function setupDirector({ hall, clock, camera, pen, picks, hero, retool, still }){
  const root = document.documentElement;
  const st = {
    px: 0, py: 0, sx: 0, sy: 0,            // pointer (CSS px), smoothed parallax
    active: 0, lastMove: -9, down: false,   // the visitor is drawing
    follow: -1, followAt: 0, rippleDi: -1, neverOn: false,                // the desk the pen rides when nobody is drawing
    lean: new THREE.Vector3(), leanTo: new THREE.Vector3(),
    t: 0,
  };
  const chips = setupChips({ hall, clock, picks, retool, getTime: () => st.t, onPick(di){
    const d = hall.districts[di];
    // the eye leans toward the request's district (not on the phone, whose request district is already in front)
    st.leanTo.set(d.cx, 0, d.cz).multiplyScalar(innerWidth < 760 ? 0 : 0.16);
    st.chip = { di, at: st.t };
  } });

  const interactive = (el) => el && el.closest && el.closest('a, button, input, label, .asks');
  function onMove(e){
    const r = hero.getBoundingClientRect();
    const inside = e.clientY >= r.top && e.clientY <= r.bottom;
    if (!inside || interactive(e.target)){ root.classList.remove('pen-live'); st.active = 0; return; }
    st.px = e.clientX; st.py = e.clientY; st.lastMove = st.t; st.active = 1;
    root.classList.add('pen-live');
  }
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', (e) => { onMove(e); if (st.active) st.down = true; }, { passive: true });
  addEventListener('pointerup', () => { st.down = false; }, { passive: true });
  addEventListener('pointercancel', () => { st.down = false; }, { passive: true });
  document.addEventListener('pointerleave', () => { st.active = 0; root.classList.remove('pen-live'); });

  const _p = new THREE.Vector3(), _f = new THREE.Vector3(), px = [0, 0];
  let heroOn = true, neverOn = false, visCb = () => {};
  const never = document.getElementById('never');
  const layer = document.getElementById('pen-layer'), tagLayer = document.getElementById('tags');
  const heroWords = hero.querySelector('.hero-words'), neverWords = never && never.querySelector('.sp-words');
  const heroRow = hero.querySelector('.asks-row');
  // the hero's words and its requests rail, which runs past them to the page's margin: the pen keeps clear of both
  const heroRect = () => {
    const a = heroWords.getBoundingClientRect(), b = heroRow.getBoundingClientRect();
    return { left: Math.min(a.left, b.left), top: a.top, right: Math.max(a.right, b.right), bottom: a.bottom };
  };
  const io = new IntersectionObserver((es) => {
    for (const e of es){
      if (e.target === hero) heroOn = e.isIntersecting;
      else neverOn = e.isIntersecting;
    }
    root.classList.toggle('hero-off', !heroOn && !neverOn);
    tagLayer.style.visibility = heroOn ? '' : 'hidden';
    visCb(heroOn || neverOn);
  });
  io.observe(hero);
  if (never) io.observe(never);

  // the never-stops view: one district after another, somewhere on screen, is redrawn while the pen rides it
  function ripple(t, w, h){
    if (t < (st.nextRipple || 0)) return;
    st.nextRipple = t + 0.6;
    const cands = [];
    hall.districts.forEach((d, di) => {
      const p = toPx(camera, _p.set(d.cx, 0, d.cz), w, h, px);
      if (!p || p[0] < w * 0.25 || p[0] > w * 0.85 || p[1] < h * 0.7 || p[1] > h - 90) return;
      if (d.desks.every((k) => clock.progressOf(k) >= 1)) cands.push(di);
    });
    if (cands.length){ st.rippleDi = cands[Math.floor(Math.random() * cands.length)]; clock.redraw(st.rippleDi, t); }
  }
  // and out toward the far edge, more districts are redrawn at once, a few every second, so nibs are at work everywhere
  function farRipple(t, w, h){
    if (t < (st.nextFar || 0)) return;
    st.nextFar = t + 0.16;
    const hz = vanishing(camera, w, h).r[1];
    for (let n = 0; n < 12; n++){
      const di = Math.floor(Math.random() * hall.districts.length), d = hall.districts[di];
      const p = toPx(camera, _p.set(d.cx, 0, d.cz), w, h, px);
      if (!p || p[0] < 0 || p[0] > w || p[1] < hz + 2 || p[1] > hz + (h - hz) * 0.45) continue;
      if (clock.progressOf(d.desks[0]) < 1) continue;
      clock.redraw(di, t);
      return;
    }
  }

  // where the pen should be when nobody is drawing with it
  function idleTarget(t, w, h){
    const vp = vanishing(camera, w, h);
    if (t < OPEN.horizon[1]){
      const f = Math.min(Math.max((t - OPEN.horizon[0]) / (OPEN.horizon[1] - OPEN.horizon[0]), 0), 1);
      return [(-0.05 + 1.1 * f) * w, vp.r[1], true];
    }
    if (t < OPEN.fans[1] - 0.6) return [Math.min(vp.r[0], w - 30), vp.r[1], false];
    // the never-stops view: the pen rides the district being redrawn, desk by desk
    if (st.neverOn && st.rippleDi >= 0){
      const d = hall.districts[st.rippleDi];
      const k = d.desks.find((i) => clock.progressOf(i) < 0.75);
      const at = k === undefined ? null : hall.desks[k];
      const p = toPx(camera, _p.set(at ? at.x : d.cx, 0.78, at ? at.z : d.cz), w, h, px);
      if (p) return [p[0], p[1], false];
    }
    if (st.chip && t - st.chip.at < 1.4){
      // round the chip's district, corner to corner, as its frame is drawn
      const d = hall.districts[st.chip.di];
      const k = Math.min((t - st.chip.at) / 0.9, 1) * 4;
      const c = Math.min(Math.floor(k), 3), u = k - c;
      const hx = (H.DN * H.PX) / 2 + 0.4, hz = (H.DN * H.PZ) / 2 + 0.4;
      const C = [[-hx, hz], [hx, hz], [hx, -hz], [-hx, -hz], [-hx, hz]];
      _p.set(d.cx + C[c][0] + (C[c + 1][0] - C[c][0]) * u, 0, d.cz + C[c][1] + (C[c + 1][1] - C[c][1]) * u);
      const p = toPx(camera, _p, w, h, px);
      if (p) return [p[0], p[1], false];
    }
    // ride a desk being drawn, nearest the pen, chosen afresh a few times a second
    if (t - st.followAt > 0.28 || st.follow < 0 || clock.progressOf(st.follow) >= 0.7){
      st.followAt = t;
      let best = -1, bd = Infinity;
      for (let k = 0; k < hall.desks.length; k += 3){
        const p = clock.progressOf(k);
        if (p <= 0.08 || p >= 0.6) continue;
        const d = hall.desks[k];
        const s = toPx(camera, _p.set(d.x, 0.8, d.z), w, h, px);
        if (!s || s[0] < 20 || s[0] > w - 20 || s[1] > h - 20) continue;
        const dd = Math.hypot(s[0] - pen.st.x, s[1] - pen.st.y) + d.dist * 3;
        if (dd < bd){ bd = dd; best = k; }
      }
      st.follow = best;
    }
    if (st.follow >= 0){
      const d = hall.desks[st.follow];
      const p = toPx(camera, _p.set(d.x, 0.78, d.z), w, h, px);
      if (p) return [p[0], p[1], false];
    }
    return [Math.min(vp.r[0], w - 30), vp.r[1], false];
  }

  return {
    onVisible(cb){ visCb = cb; },
    onStill(cb){ chips.onStill(cb); },
    seek(t){ st.t = t; },
    reset(){ st.chip = null; st.nextRipple = 0; st.leanTo.set(0, 0, 0); chips.reset(); },
    update(t, dt, w, h){
      st.t = t; st.dt = dt;
      // parallax: the eye shifts a little with the pointer (the vanishing points stay put)
      const nx = st.active ? st.px / w - 0.5 : 0, ny = st.active ? st.py / h - 0.5 : 0;
      const k = 1 - Math.exp(-dt * 3);
      st.sx += (nx - st.sx) * k; st.sy += (ny - st.sy) * k;
      st.lean.lerp(st.leanTo, 1 - Math.exp(-dt * 2.5));
      // the visitor's pen: inks in faster and fuller under the pointer, wider while dragging
      const live = st.active && t - st.lastMove < 1.6;
      clock.pen.on = live ? 1 : Math.max(0, clock.pen.on - dt * 2);
      if (live){
        const fp = floorAt(camera, st.px, st.py, w, h, 0.4, _f);
        if (fp){
          clock.pen.x = fp.x; clock.pen.z = fp.z;
          const far = Math.hypot(fp.x - camera.position.x, fp.z - camera.position.z);
          clock.pen.r = (2.6 + 0.085 * far) * (st.down ? 1.9 : 1);
        } else clock.pen.on = 0;
      }
      const nv = neverView(t, w, h, clock, still);
      st.neverOn = nv.on;
      if (nv.on && !still){ ripple(t, w, h); farRipple(t, w, h); }
      return {
        x: st.lean.x + AXES.right.x * st.sx * 0.5 + nv.x,
        y: -st.sy * 0.25 + nv.y,
        z: st.lean.z + AXES.right.z * st.sx * 0.5 + nv.z,
        lift: nv.lift,
        // the hero's hall scrolls away with the hero; the never-stops hall rides with its section
        shift: nv.on ? nv.shift : Math.min(hero.getBoundingClientRect().top, 0),
        never: nv.on,
        floor: nv.on ? nv.floor : 0,
      };
    },
    // after the frame is drawn: place the pen and the chips' tags
    after(w, h){
      const t = st.t;
      if (still){
        const vp = vanishing(camera, w, h);
        pen.aim(Math.min(vp.r[0], w - 30), vp.r[1], true);
      } else if (st.active && t - st.lastMove < 1.6){
        pen.aim(st.px, st.py, true);
      } else {
        const [x, y, snap] = idleTarget(t, w, h);
        pen.aim(x, y, snap);
      }
      pen.st.scale = st.down ? 0.94 : 1;
      // the pen and the tags show only over the open stage they belong to (the hero, or the never-stops view)
      const host = heroOn ? hero : never;
      const r = host.getBoundingClientRect();
      const cut = `inset(${Math.max(0, r.top).toFixed(0)}px 0 ${Math.max(0, h - r.bottom).toFixed(0)}px 0)`;
      if (layer.style.clipPath !== cut) layer.style.clipPath = cut;
      // a sliver of the stage left on screen is no place for the pen
      layer.style.opacity = Math.min(r.bottom, h) - Math.max(r.top, 0) < h * 0.75 ? '0' : '';
      const words = heroOn ? heroRect() : neverWords.getBoundingClientRect();
      pen.st.rotTo = st.active ? -38 : clearAngle(pen.st.x, pen.st.y, words, 336 * (w < 760 ? 0.68 : 1));
      pen.update(st.dt || 1 / 60);
      pen.show(t > 0.12 || still);
      if (heroOn) chips.place(camera, w, h);
    },
  };
}
