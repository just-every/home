// The hero's world: renderer, loop, the lever's light, the camera, and the capture contract (?still=1,
// window.__scene, window.__ready). One canvas, one renderer.
import * as THREE from 'three';
import { makeUniforms, buildWorld, markAtlas } from './world.js';
import { buildYourDesk } from './desk.js';
import { poseCamera, makeSpring } from './camera.js';
import { createPost } from './post.js';
import { makeLens, updateLens } from './lens.js';
import { buildDistrictPlates } from './districts.js';
import { setupColourRun } from './colour-run.js';
import { setupLit } from './lit.js';

const q = new URLSearchParams(location.search);
const STILL = q.get('still') === '1';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const FROZEN = STILL || REDUCED;
const STILL_TIME = 14.0;
// the hall turns gently about its own axis as it recedes (radians at the far end; the near field never turns).
// Every desk, lane, plate and colour run reads it through twistAt (glsl-common.js / world.js), so nothing drifts.
const HALL_TWIST = 0.3;

// canvas: the scene's canvas; copy: the headline's box (the paper clears behind it); nav: the header
export function startScene({ canvas, copy, nav, onFail }){
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!renderer.getContext()) throw new Error('no WebGL context');
  } catch (e){
    console.warn(e.message);
    onFail();
    window.__ready = true;
    return null;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.25, 9000);
  const shared = makeUniforms();
  const world = buildWorld(scene, shared);
  const desk = buildYourDesk(scene, shared, world.laneMat);
  const post = createPost(renderer, shared);
  const plates = buildDistrictPlates(scene, shared);
  const lens = makeLens();
  const runs = setupColourRun(shared);
  const lit = setupLit(shared);
  const lift = makeSpring(10);
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  let time = FROZEN ? STILL_TIME : 0;
  const camCtx = { aspect: 1, px: 0, py: 0, time: 0, lift: 0, surge: 0 };
  shared.uTint.value = 0;

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W0 = 0, H0 = 0;
  function resize(){
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    if (w === W0 && h === H0 && renderer.getPixelRatio() === dpr) return;
    W0 = w; H0 = h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    post.setSize(Math.floor(w * dpr), Math.floor(h * dpr), dpr);
    shared.uRes.value.set(Math.floor(w * dpr), Math.floor(h * dpr));
    shared.uNavBand.value = (nav.getBoundingClientRect().bottom + 10) * dpr;
    shared.uPitch.value = (dpr >= 1.5 ? 2.6 : 3.6) * dpr * Math.min(Math.max(w / 1440, 0.85), 1.25);
    shared.uRailPx.value = 1.25 * dpr;
    copy._r = null;
  }
  addEventListener('resize', resize);
  resize();

  canvas.parentElement.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    ptr.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    ptr.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
  }, { passive: true });

  const amounts = new Array(9).fill(0);
  function frame(dt){
    shared.uTime.value = time;
    // the hall opens up toward the horizon as more is handed over; the last notch alone takes the last third
    const share = lit.count < 9 ? 0.6 * lit.count / 9 : 1;
    if (FROZEN) lift.set(share);
    camCtx.lift = FROZEN ? share : lift.step(share, Math.min(dt, 0.05));
    // everything: the camera surges forward and up, and the screen takes a white hit
    const age = FROZEN ? -1 : lit.allAge(time);
    camCtx.surge = age < 0 ? 0 : (age / 0.32) * Math.exp(1 - age / 0.32);
    post.flash(age < 0 ? 0 : 0.6 * Math.exp(-age / 0.3) * Math.min(age / 0.04, 1));
    // the far hall's standing turn, and a slow sway on top of it once something is handed over
    shared.uTwist.value = HALL_TWIST + 0.08 * camCtx.lift * Math.sin(time * 0.06);
    // the vault behind the headline stays quiet paper, lit or not (less so on a phone, where it is the picture)
    shared.uCone.value = W0 < 760 ? 0.3 : 0.6;
    const rv = FROZEN ? 1 : Math.min(time / 2.2, 1);
    shared.uReveal.value = rv >= 1 ? 1e4 : 3 + 260 * Math.pow(rv, 2.4);
    ptr.x += (ptr.tx - ptr.x) * Math.min(dt * 3, 1);
    ptr.y += (ptr.ty - ptr.y) * Math.min(dt * 3, 1);
    camCtx.aspect = W0 / H0; camCtx.px = ptr.x; camCtx.py = ptr.y; camCtx.time = time;
    poseCamera(camera, camCtx);
    world.cull(camera.position.z);
    updateLens(lens, camera, shared.uRes.value.y);
    shared.uVP.value.copy(lens.vp); shared.uFocal.value = lens.focal;
    lit.update(FROZEN ? 0 : dt, time);
    desk.update(FROZEN ? 0 : dt, time, { trays: 0, still: FROZEN });

    // the paper clears behind the headline (read every frame: "Good." grows the copy's box)
    copy._r = copy.getBoundingClientRect();
    const r = copy._r, cr = canvas.getBoundingClientRect(), k = shared.uRes.value.x / cr.width;
    const narrow = W0 < 760, pad = narrow ? 16 : 0;
    shared.uClearRect.value.set((r.left - cr.left - pad) * k, (cr.bottom - r.bottom - pad) * k, (r.right - cr.left + pad) * k, (cr.bottom - r.top + pad) * k);
    // with everything handed over, "Good." stands on a fully clear sheet: no desk reads through or against its letters
    const clearTo = lit.count === 9 ? 1.0 : narrow ? 0.95 : 0.85;
    shared.uClearAmt.value += (clearTo - shared.uClearAmt.value) * (FROZEN ? 1 : Math.min(dt * 4, 1));
    shared.uClearLift.value = 0.6;

    for (let d = 0; d < 9; d++) amounts[d] = lit.level[d];
    plates.update(camera, W0, H0, amounts, shared.uTwist.value, r);
    runs.update(camera, W0, H0, time, r, 0, lit.on);
    post.render(scene, camera);
  }

  // loop: paused while hidden or off screen; the pixel ratio steps down if frames run slow for two 2 s windows
  let last = performance.now(), raf = 0, readyFrames = 0, hiddenDoc = document.hidden, offscreen = false;
  const win = [];
  let slowWins = 0;
  function govern(dt){
    win.push(dt);
    if (win.length < 120) return;
    const med = win.sort((a, b) => a - b)[60];
    win.length = 0;
    slowWins = med > 0.021 ? slowWins + 1 : 0;
    if (slowWins >= 2 && dpr > 1){ dpr = Math.max(1, dpr - 0.25); W0 = 0; slowWins = 0; }
  }
  function loop(now){
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!FROZEN) time += dt;
    resize();
    frame(dt);
    if (!FROZEN) govern(dt);
    if (++readyFrames === 2){ document.documentElement.classList.add('scene-on'); window.__ready = true; }
    if (FROZEN && readyFrames > 2) return;
    raf = requestAnimationFrame(loop);
  }
  function sync(){
    const run = !hiddenDoc && !offscreen && !(FROZEN && readyFrames > 2);
    if (run && !raf){ win.length = 0; last = performance.now(); raf = requestAnimationFrame(loop); }
    else if (!run && raf){ cancelAnimationFrame(raf); raf = 0; }
  }
  const kick = () => { if (FROZEN && readyFrames > 2) requestAnimationFrame(() => { resize(); frame(0); }); };
  if (FROZEN) addEventListener('resize', kick);
  document.addEventListener('visibilitychange', () => { hiddenDoc = document.hidden; sync(); });
  new IntersectionObserver((e) => { offscreen = !e[e.length - 1].isIntersecting; sync(); }).observe(canvas);

  // compile every material and upload every texture before the first live frame (plates and trays included)
  function warm(){
    const shown = [];
    scene.traverse((o) => { if (!o.visible){ shown.push(o); o.visible = true; } });
    resize();
    renderer.setRenderTarget(post.target);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    renderer.initTexture(markAtlas.texture);
    renderer.initTexture(markAtlas.outlines);
    scene.traverse((o) => { if (o.material && o.material.uniforms && o.material.uniforms.tMap) renderer.initTexture(o.material.uniforms.tMap.value); });
    post.render(scene, camera);
    shown.forEach((o) => { o.visible = false; });
  }

  const api = {
    // hand over n of the nine districts
    setCount(n){
      const was = lit.count;
      lit.setCount(n, time, FROZEN);
      // everything: the decision ring runs out round the whole drum and every desk lifts as it passes
      if (lit.count === 9 && was < 9 && !FROZEN) desk.decide('approve', time);
      kick();
    },
    get count(){ return lit.count; },
    camera, scene, renderer,
    probe(){ return { dpr, count: lit.count, level: lit.level.slice() }; },
  };
  window.__scene = api;
  Promise.all([document.fonts.ready, markAtlas.ready, plates.ready]).then(warm).then(sync);
  return api;
}
