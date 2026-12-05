// The scene: one renderer, one canvas fixed behind the whole page. The page (../js/page.js) owns the story and calls
// frame(state) with what the scroll and the controls say; this module draws it.
import * as THREE from 'three';
import { makeUniforms, buildWorld, markAtlas } from './world.js';
import { buildYourDesk } from './desk.js';
import { createPost } from './post.js';
import { makeLens, updateLens, projectPx } from './lens.js';
import { setupColourRun } from './colour-run.js';
import { buildLamps } from './lamps.js';
import { applyPose } from './camera.js';

export function createScene(canvas, { frozen }){
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no WebGL context');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.25, 9000);
  const shared = makeUniforms();
  const world = buildWorld(scene, shared);
  const desk = buildYourDesk(scene, shared, world.laneMat);
  const post = createPost(renderer, shared);
  const lamps = buildLamps(shared);
  const runs = setupColourRun(shared);
  const lens = makeLens();
  const ctx = { aspect: 1, px: 0, py: 0, time: 0 };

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
    shared.uNavBand.value = 90 * dpr;
    shared.uPitch.value = (dpr >= 1.5 ? 2.6 : 3.6) * dpr * Math.min(Math.max(w / 1440, 0.85), 1.25);
    shared.uRailPx.value = 1.25 * dpr;
    lamps.uniforms.uDpr.value = dpr;
  }

  // the pixel-ratio governor: two slow 2 s windows in a row (by their median) step the ratio down a quarter
  const win = [];
  let slow = 0;
  function govern(dt){
    win.push(dt);
    if (win.length < 120) return;
    const med = win.sort((a, b) => a - b)[60];
    win.length = 0;
    slow = med > 0.021 ? slow + 1 : 0;
    if (slow >= 2 && dpr > 1){ dpr = Math.max(1, dpr - 0.25); W0 = 0; slow = 0; }
  }

  const vpPx = new THREE.Vector2();
  // st: { pose, pointer: {x,y}, time, dt, clear: {rect, amt, hold: the wall's copy box during sweeps or null}, still, boost (how fast the lanes run, 1 = normal) }
  function frame(st){
    resize();
    const time = st.time;
    shared.uTime.value = time;
    ctx.aspect = W0 / H0; ctx.px = st.pointer.x; ctx.py = st.pointer.y; ctx.time = time;
    applyPose(camera, st.pose, ctx);
    world.cull(camera.position.z);
    lamps.cull(camera.position.z);
    updateLens(lens, camera, shared.uRes.value.y);
    shared.uVP.value.copy(lens.vp); shared.uFocal.value = lens.focal;
    vpPx.set((lens.vp.x * 0.5 + 0.5) * shared.uRes.value.x, (lens.vp.y * 0.5 + 0.5) * shared.uRes.value.y);
    shared.uWipeC.value.copy(vpPx);
    desk.update(st.still ? 0 : st.dt, time, { trays: 0, still: st.still, boost: st.boost });
    // the clearing behind the copy: device px, y from the bottom
    const c = st.clear;
    if (c && c.rect){
      const r = c.rect, k = dpr;
      shared.uClearRect.value.set(r.left * k, (H0 - r.bottom) * k, r.right * k, (H0 - r.top) * k);
      shared.uClearAmt.value = c.amt;
      shared.uClearLift.value = 0.6;
    } else shared.uClearAmt.value = 0;
    // while a sweep passes the wall's copy its box holds its side and turns as a unit, quickly, as the sweep's edge
    // reaches the box's middle (night-glsl.js holdMask; wall.js turns the text with it)
    const R = shared.uWipeR.value;
    if (c && c.hold && R >= 0){
      const h = c.hold, k = dpr, b = shared.uHoldRect.value;
      b.set(h.left * k, (H0 - h.bottom) * k, h.right * k, (H0 - h.top) * k);
      const dc = Math.hypot(0.5 * (b.x + b.z) - vpPx.x, 0.5 * (b.y + b.w) - vpPx.y), band = 10 * dpr;
      const t = Math.min(Math.max((R - dc + band) / (2 * band), 0), 1);
      shared.uHold.value = t * t * (3 - 2 * t);
    } else shared.uHold.value = -1;
    runs.update(camera, W0, H0, time, c && c.amt > 0.3 ? c.rect : null, 0);
    post.render(scene, camera);
    renderer.autoClear = false;
    renderer.render(lamps.scene, camera);
    renderer.autoClear = true;
    if (!st.still) govern(st.dt);
  }

  // compile every program and upload every texture before the first live frame
  function warm(){
    resize();
    renderer.setRenderTarget(post.target);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    renderer.compile(lamps.scene, camera);
    renderer.initTexture(markAtlas.texture);
    renderer.initTexture(markAtlas.outlines);
  }

  // the radius that covers the whole frame from the vanishing point, device px
  function wipeMax(){
    const R = shared.uRes.value;
    const dx = Math.max(vpPx.x, R.x - vpPx.x), dy = Math.max(vpPx.y, R.y - vpPx.y);
    return Math.hypot(dx, dy) * 1.12 + 60 * dpr;
  }

  return {
    shared, lamps, desk, camera, renderer, frame, warm,
    ready: Promise.all([document.fonts.ready, markAtlas.ready]),
    get dpr(){ return dpr; },
    get size(){ return [W0, H0]; },
    wipeMax,
    vpCss: () => [vpPx.x / dpr, H0 - vpPx.y / dpr],
    project: (p, out) => projectPx(camera, p, W0, H0, out),
  };
}
