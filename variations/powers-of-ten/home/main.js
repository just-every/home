// Renderer, loop, scroll and capture contract (?p=, ?still=1, window.__scene / __ready) for the powers-of-ten hero:
// one camera move from the Approve button on your sheet out to the ring of halls standing on your own desk.
import * as THREE from 'three';
import { makeUniforms, buildWorld, markAtlas } from './world.js';
import { buildYourDesk } from './desk.js';
import { setupInteraction } from './interact.js';
import { setupLabels } from './labels.js';
import { createPost } from './post.js';
import { makeLens, updateLens } from './lens.js';
import { setupColourRun } from './colour-run.js';
import { buildMacro } from './ring.js';
import { RING } from './ring-math.js';
import { poseAt, makePose, applyPose, makeSpring, KEYS } from './zoom.js';
import { setupHeroUI } from './hero-ui.js';
import { setupApprove } from './approve.js';

const q = new URLSearchParams(location.search);
const STILL = q.get('still') === '1';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FROZEN = STILL || REDUCED;
const STILL_TIME = 14.0;
const P0 = q.has('p') ? Math.min(Math.max(parseFloat(q.get('p')) || 0, 0), 1) : null;

const canvas = document.getElementById('scene');
function fail(err){
  console.error(err);
  document.documentElement.classList.add('no-webgl');
  window.__ready = true;
}
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no context');
} catch (e){ fail(e); }
if (renderer) start();

function start(){
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.05, 3000);
  const shared = makeUniforms();
  const world = buildWorld(scene, shared);
  const desk = buildYourDesk(scene, shared, world.laneMat);
  // everything built so far is inside the hall: drawn only while the camera can see into it
  const hall = new THREE.Group();
  [...scene.children].forEach((o) => hall.add(o));
  scene.add(hall);
  const macro = buildMacro(scene, shared);
  const post = createPost(renderer, shared);
  const labels = setupLabels(document.getElementById('labels'));
  const lens = makeLens();
  let time = FROZEN ? STILL_TIME : 0;
  const inter = setupInteraction({ canvas, camera, desk, shared, getTime: () => time });
  const runs = setupColourRun(shared);
  const ui = setupHeroUI({ instant: FROZEN });
  const approve = setupApprove({ root: document.getElementById('approve'), status: document.getElementById('approve-status'), desk, macro, getTime: () => time });
  const spring = makeSpring(26);
  const pose = makePose();
  // the landing looks at the waiting sheet wherever desk.js laid it
  desk.update(0, time, { trays: 0, still: true });
  KEYS.forEach((k) => { if (k.d < 2) k.t = desk.waiting.position.toArray(); });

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
    shared.uNavBand.value = (document.querySelector('.nav').getBoundingClientRect().bottom + 10) * dpr;
    shared.uPitch.value = (dpr >= 1.5 ? 2.6 : 3.6) * dpr * Math.min(Math.max(w / 1440, 0.85), 1.25);
    shared.uRailPx.value = 1.25 * dpr;
  }
  addEventListener('resize', resize);
  resize();

  const track = document.querySelector('.track');
  const scrollMax = () => Math.max(track.offsetHeight - innerHeight, 1);
  const scrollP = () => Math.min(Math.max(scrollY / scrollMax(), 0), 1);
  let forced = null;
  if (P0 !== null){ forced = P0; requestAnimationFrame(() => scrollTo(0, P0 * scrollMax())); }
  spring.set(P0 ?? scrollP());
  addEventListener('scroll', () => { if (forced !== null && Math.abs(scrollP() - forced) > 0.02) forced = null; }, { passive: true });

  const camCtx = { px: 0, py: 0 };
  const mouth = new THREE.Vector3(0, 0, RING.MOUTH);
  let progress = spring.x;
  let look = null;   // capture scripts can hold the camera at any pose (__scene.look)
  function frame(dt){
    const target = forced ?? scrollP();
    progress = FROZEN ? target : spring.step(target, Math.min(dt, 0.05));
    if (FROZEN) spring.set(target);
    shared.uTime.value = time;
    const rv = FROZEN ? 1 : Math.min(time / 2.2, 1);
    shared.uReveal.value = rv >= 1 ? 1e4 : 3 + 260 * Math.pow(rv, 2.4);
    inter.update(dt, time);
    camCtx.px = inter.st.px; camCtx.py = inter.st.py;
    const aspect = W0 / H0;
    if (look) Object.assign(pose, look); else poseAt(progress, aspect, pose);
    applyPose(camera, pose, aspect, camCtx);

    // level of detail: the hall is drawn while the camera is in it or near its mouth; the city outside it once the
    // camera has left (from inside the hall none of it can be seen)
    const c = camera.position;
    const inHall = c.z < RING.MOUTH && Math.abs(c.x) < 25 && Math.abs(c.y) < 13;
    const nearHall = c.distanceTo(mouth) < 1400;
    hall.visible = inHall || nearHall;
    macro.meshes.forEach((m) => { m.visible = !inHall; });
    const ld = Math.log10(pose.d);
    macro.own.uFog.value = Math.max(pose.d * 7, 600);
    macro.own.uTintAmt.value = 0.45 + 0.5 * THREE.MathUtils.smoothstep(ld, 1.8, 3.4);
    shared.uTint.value = 0.05 + 0.95 * THREE.MathUtils.smoothstep(ld, 0.4, 1.4);
    shared.uCone.value = 0;
    shared.uAir.value = THREE.MathUtils.clamp(pose.d / 7, 1, 3);
    shared.uFadeDist.value = 115 * Math.min(shared.uAir.value, 1.6);
    if (!macro.own.uFlood.value.y || progress < 0.55) macro.own.uFlood.value.set(-99, 0);
    // approved at the largest scale, the whole ring hops on your desk, twice, and settles
    const fl = macro.own.uFlood.value, ft = time - fl.x;
    shared.uHop.value = fl.y && ft < 3 ? 1100 * Math.abs(Math.sin(ft * 5.2)) * Math.exp(-ft * 1.9) : 0;

    world.cull(Math.min(c.z, RING.MOUTH), shared.uFadeDist.value / 115);
    updateLens(lens, camera, shared.uRes.value.y);
    shared.uVP.value.copy(lens.vp); shared.uFocal.value = lens.focal;
    desk.update(FROZEN ? 0 : dt, time, { trays: 0, still: FROZEN });

    const copyRect = ui.update(progress, target, pose, shared, W0, H0, canvas);
    const cityTags = THREE.MathUtils.smoothstep(progress, 0.315, 0.335) * (1 - THREE.MathUtils.smoothstep(progress, 0.44, 0.47))
      + THREE.MathUtils.smoothstep(progress, 0.9, 0.912) * (1 - THREE.MathUtils.smoothstep(progress, 0.925, 0.935));
    labels.update(camera, W0, H0, { trays: 0, city: cityTags }, desk, inter, shared.uTwist.value, copyRect);
    if (inHall || nearHall) runs.update(camera, W0, H0, time, copyRect, 0);
    approve.update(camera, W0, H0, progress);
    post.render(scene, camera);
  }

  // loop: paused when hidden or off screen; the pixel ratio steps down when frames run slow (median of 2 s windows)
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
  const settled = () => REDUCED && !STILL && readyFrames > 2;
  function loop(now){
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!FROZEN) time += dt;
    resize();
    frame(dt);
    if (!FROZEN) govern(dt);
    if (++readyFrames === 2){ document.documentElement.classList.add('scene-on'); window.__ready = true; }
    if (settled()){ idle(); return; }
    raf = requestAnimationFrame(loop);
  }
  function sync(){
    const run = !hiddenDoc && !offscreen && !settled();
    if (run && !raf){ win.length = 0; last = performance.now(); raf = requestAnimationFrame(loop); }
    else if (!run && raf){ cancelAnimationFrame(raf); raf = 0; }
  }
  function idle(){
    const kick = () => { if (!offscreen) requestAnimationFrame(() => frame(0)); };
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', () => { resize(); kick(); });
    document.getElementById('approve').addEventListener('click', kick);
  }
  document.addEventListener('visibilitychange', () => { hiddenDoc = document.hidden; sync(); });
  new IntersectionObserver((e) => { offscreen = !e[e.length - 1].isIntersecting; sync(); }).observe(canvas);

  // compile every program and upload every texture before the first interactive frame
  function warm(){
    const shown = [];
    scene.traverse((o) => { if (!o.visible){ shown.push(o); o.visible = true; } });
    resize();
    renderer.setRenderTarget(post.target);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    renderer.initTexture(markAtlas.texture);
    renderer.initTexture(markAtlas.outlines);
    post.render(scene, camera);
    shown.forEach((o) => { o.visible = false; });
  }

  window.__scene = {
    setProgress(p){ forced = Math.min(Math.max(p, 0), 1); spring.set(forced); frame(0); },
    render(){ frame(0); },
    camera, scene, renderer, macro, desk,
    approve(){ approve.press(); frame(0); },
    // { c: [x, y, z], yaw, pitch, d, fov } (sx, sy default 0); null releases the camera to the timeline
    look(o){
      if (!o){ look = null; frame(0); return; }
      const dir = new THREE.Vector3(-Math.sin(o.yaw) * Math.cos(o.pitch), Math.sin(o.pitch), -Math.cos(o.yaw) * Math.cos(o.pitch));
      const c = new THREE.Vector3().fromArray(o.c);
      look = { pos: c, target: c.clone().addScaledVector(dir, o.d), dir, d: o.d, fov: o.fov, sx: o.sx || 0, sy: o.sy || 0 };
      frame(0);
    },
    probe(){ return { p: progress, d: pose.d, dpr, cam: camera.position.toArray() }; },
  };
  Promise.all([document.fonts.ready, markAtlas.ready]).then(warm).then(sync);
}
