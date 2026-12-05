// The Desk World as a fixed room behind the page: renderer, loop, and the dials in state.js.
// (Adapted from final/home/main.js: the scroll story and its copy beats are the page's now, not the scene's.)
import * as THREE from 'three';
import { makeUniforms, buildWorld, markAtlas } from './world.js';
import { buildYourDesk } from './desk.js';
import { storyState, applyCamera, makeSpring } from './story.js';
import { setupInteraction } from './interact.js';
import { setupLabels } from './labels.js';
import { createPost } from './post.js';
import { makeLens, updateLens } from './lens.js';
import { buildDistrictPlates } from './districts.js';
import { setupColourRun } from './colour-run.js';
import { ROOM } from './state.js';

const q = new URLSearchParams(location.search);
const FROZEN = q.get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const STILL_TIME = 14.0;
// the hall turns gently about its own axis as it recedes (radians at the far end; glsl-common.js twistAt keeps
// the near floor untouched). Felt, not noticed: past ~0.4 a still frame starts to look bent.
export const TWIST_MAX = 0.32;

export function startRoom(){
  const canvas = document.getElementById('scene');
  // no WebGL at all (switched off, or an old device): the still picture in css/base.css stands in, quietly
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))){
    document.documentElement.classList.add('no-webgl');
    window.__ready = true;
    return null;
  }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    if (!renderer.getContext()) throw new Error('no context');
  } catch (e){
    console.error(e);
    document.documentElement.classList.add('no-webgl');
    window.__ready = true;
    return null;
  }
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.25, 9000);
  const shared = makeUniforms();
  const world = buildWorld(scene, shared);
  const desk = buildYourDesk(scene, shared, world.laneMat);
  const post = createPost(renderer, shared);
  const labels = setupLabels(document.getElementById('labels'));
  const plates = buildDistrictPlates(scene, shared);
  const lens = makeLens();
  let time = FROZEN ? STILL_TIME : 0;
  const inter = setupInteraction({ canvas, camera, desk, shared, getTime: () => time });
  const spring = makeSpring(38);
  const runs = setupColourRun(shared);
  const camCtx = { aspect: 1, px: 0, py: 0, time: 0 };
  const nav = document.querySelector('.nav');

  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let W0 = 0, H0 = 0;
  function resize(){
    const w = innerWidth, h = innerHeight;
    if (w === W0 && h === H0 && renderer.getPixelRatio() === dpr) return;
    W0 = w; H0 = h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    post.setSize(Math.floor(w * dpr), Math.floor(h * dpr), dpr);
    shared.uRes.value.set(Math.floor(w * dpr), Math.floor(h * dpr));
    shared.uNavBand.value = (nav.getBoundingClientRect().bottom + 10) * dpr;
    shared.uPitch.value = (dpr >= 1.5 ? 2.6 : 3.6) * dpr * Math.min(Math.max(w / 1440, 0.85), 1.25);
    shared.uRailPx.value = 1.25 * dpr;
  }
  addEventListener('resize', resize);
  resize();
  spring.set(ROOM.p);

  function frame(dt){
    const progress = FROZEN ? ROOM.p : spring.step(ROOM.p, Math.min(dt, 0.05));
    if (FROZEN) spring.set(ROOM.p);
    const s = storyState(progress);
    shared.uTime.value = time;
    shared.uTwist.value = TWIST_MAX;
    shared.uTint.value = s.tint;
    shared.uCone.value = s.cone;
    // unprinted paper at 0; the engraving prints outward from your desk as it rises to 1
    const rv = ROOM.reveal;
    shared.uReveal.value = rv >= 1 ? 1e4 : rv <= 0 ? -8 : 3 + 260 * Math.pow(rv, 2.4);
    inter.update(dt, time);
    camCtx.aspect = W0 / H0; camCtx.px = inter.st.px; camCtx.py = inter.st.py; camCtx.time = time;
    applyCamera(camera, progress, camCtx);
    if (ROOM.lift){ camera.translateY(ROOM.lift); camera.translateZ(ROOM.lift * 2.2); camera.updateMatrixWorld(); }
    world.cull(camera.position.z);
    updateLens(lens, camera, shared.uRes.value.y);
    shared.uVP.value.copy(lens.vp); shared.uFocal.value = lens.focal;
    desk.update(FROZEN ? 0 : dt, time, { trays: s.trays, still: FROZEN });

    // the paper clears itself behind the copy the page names
    const r = ROOM.clear;
    let copyRect = null;
    if (r){
      copyRect = r;
      const k = shared.uRes.value.x / W0, narrow = W0 < 760, pad = narrow ? 16 : 0;
      shared.uClearRect.value.set((r.left - pad) * k, (H0 - r.bottom - pad) * k, (r.right + pad) * k, (H0 - r.top + pad) * k);
      shared.uClearAmt.value = narrow ? Math.max(ROOM.clearAmt, 0.95) : ROOM.clearAmt;
      shared.uClearLift.value = ROOM.clearLift;
    } else shared.uClearAmt.value = 0;
    const sky = ROOM.sky, kk = shared.uRes.value.x / W0;
    if (sky) shared.uSky.value.set(1, sky.from * kk, sky.to * kk); else shared.uSky.value.x = 0;
    labels.update(camera, W0, H0, s, desk, inter, shared.uTwist.value, copyRect);
    plates.update(camera, W0, H0, s.plates, shared.uTwist.value, copyRect);
    runs.update(camera, W0, H0, time, copyRect, s.plates);
    post.render(scene, camera);
  }

  // reduced motion draws only when something moved: the story, the print-in, the copy's place, the pointer, the size
  let sig = '';
  function unchanged(){
    const r = ROOM.clear;
    const now = [ROOM.p, ROOM.reveal, ROOM.lift, ROOM.sky ? ROOM.sky.from | 0 : 0, ROOM.keep, innerWidth, innerHeight, r ? r.top | 0 : 0, r ? r.left | 0 : 0, ROOM.clearAmt, inter.st.px, inter.st.py].join();
    if (now === sig) return true;
    sig = now; return false;
  }
  const govern = { win: [], slow: 0 };
  let last = performance.now(), raf = 0, frames = 0, hidden = document.hidden;
  function loop(now){
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!FROZEN) time += dt;
    resize();
    if (ROOM.live && !(FROZEN && unchanged())) frame(dt);
    if (!FROZEN && ROOM.live){
      govern.win.push(dt);
      if (govern.win.length >= 120){
        const med = govern.win.sort((a, b) => a - b)[60];
        govern.win.length = 0;
        govern.slow = med > 0.021 ? govern.slow + 1 : 0;
        if (govern.slow >= 2 && dpr > 1){ dpr = Math.max(1, dpr - 0.25); W0 = 0; govern.slow = 0; }
      }
    }
    if (++frames === 2){ document.documentElement.classList.add('scene-on'); ROOM.ready = true; }
    sync();
  }
  function sync(){
    if (!hidden && !raf){ last = performance.now(); raf = requestAnimationFrame(loop); }
  }
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (hidden && raf){ cancelAnimationFrame(raf); raf = 0; } else sync(); });

  // every material compiled and every texture uploaded before the first interactive frame, so nothing links mid-scroll
  function warm(){
    const shown = [];
    scene.traverse((o) => { if (!o.visible){ shown.push(o); o.visible = true; } });
    resize();
    applyCamera(camera, 0, camCtx);   // builds the camera path's timing table now, not at the first frame
    renderer.setRenderTarget(post.target);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    renderer.initTexture(markAtlas.texture);
    renderer.initTexture(markAtlas.outlines);
    scene.traverse((o) => { if (o.material && o.material.uniforms && o.material.uniforms.tMap) renderer.initTexture(o.material.uniforms.tMap.value); });
    post.render(scene, camera);
    shown.forEach((o) => { o.visible = false; });
  }
  window.__scene = { camera, scene, renderer, render(){ frame(0); }, info: { desks: world.deskCount } };
  return Promise.all([document.fonts.ready, markAtlas.ready, plates.ready]).then(() => { warm(); sync(); });
}
