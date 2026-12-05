// The page's one scene: the hall of desks, the week lying in it, the blocks peeling off and running, the empty week.
// Scroll position p (0..1 over the track) drives everything; the clock only moves the streams.
import * as THREE from 'three';
import { makeUniforms, buildWorld, markAtlas } from '../home/world.js';
import { createPost } from '../home/post.js';
import { initWaitlists } from '/kit/js/waitlist.js';
import { poseAt, applyPose } from './camera.js';
import { buildBlocks } from './blocks.js';
import { buildSheet } from './sheet.js';
import { buildWeekB } from './week-b.js';
import { copyState, FLY, TURN, LIVE } from './timeline.js';
import { setupChips } from './chips.js';
import { makeLifts } from './lifts.js';
import { makeSpring } from './spring.js';
import { setupCopy } from './copy.js';
import { setupPlan } from './plan.js';
import { dayAt, spot } from './pointer.js';
import { CAL } from './layout.js';
import { TWIST_MAX, SUPERSAMPLE, AERIAL } from './hall.js';
import { setupDock } from './dock.js';

const q = new URLSearchParams(location.search);
const STILL = q.get('still') === '1';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FROZEN = STILL || REDUCED;
const canvas = document.getElementById('scene');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!renderer.getContext()) throw new Error('no context');
} catch (e){
  console.error(e);
  document.documentElement.classList.add('no-webgl');
  window.__ready = true;
}
initWaitlists();
setupDock();
const plan = setupPlan();
if (renderer) start();

function start(){
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.25, 9000);
  const shared = makeUniforms();
  shared.uFadeDist.value = 420; shared.uCone.value = 0; shared.uNavBand.value = 0;
  shared.uInk.value.set(0.047, 0.129, 0.33);
  shared.uTwist.value = TWIST_MAX; shared.uAerial.value = AERIAL;
  const world = buildWorld(scene, shared);
  const post = createPost(renderer, shared);
  // the scene is drawn at 1.5x at least, even on a 1x screen: the engraving's fine lines are then filtered down instead
  // of beating against the pixel grid (a retina screen draws at its own 2x); the governor below steps down if a machine is slow
  const retina = (devicePixelRatio || 1) >= 1.5;
  let dpr = Math.min(Math.max(devicePixelRatio || 1, SUPERSAMPLE), 2);
  const narrow = innerWidth < 760;
  const blocks = buildBlocks(scene, { perDay: narrow ? 60 : 92, line: 1.5 * dpr, inkFade: [160, 420], shared });
  const sheet = buildSheet(scene, { line: 1.7 * dpr, fade: [200, 480] });
  const weekB = buildWeekB(scene, { line: 1.5 * dpr });
  const copy = setupCopy();
  const scrim = document.querySelector('.nav-scrim');
  let scrimKey = '';
  const lifts = makeLifts();
  const spring = makeSpring(34);
  // the clearing behind the active headline: one soft rectangle that glides to wherever the words are
  const beatEls = [0, 1, 2, 3, 4].map((i) => document.querySelector(`[data-beat="${i}"]`));
  const rects = beatEls.map(() => new THREE.Vector4());
  const cur = new THREE.Vector4(); let curSet = false;
  // the words' own bounds (not their boxes), so the clearing hugs them
  const range = document.createRange();
  function measure(){
    const H = canvas.clientHeight || innerHeight, pad = 20;
    beatEls.forEach((el, i) => {
      let l = 1e9, t = 1e9, r = -1e9, b = -1e9, r_;
      for (const kid of el.querySelectorAll('h1, h2, p')){
        range.selectNodeContents(kid);
        for (const q of range.getClientRects()){ if (q.width < 1) continue; l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
      }
      if (innerWidth < 760){ const r = el.getBoundingClientRect(); l = r.left; r_ = r.right; } else r_ = r;
      rects[i].set((l - pad) * dpr, (H - b - pad) * dpr, (r_ + pad) * dpr, (H - t + pad) * dpr);
    });
  }
  const clearU = [blocks.uniforms, sheet.uniforms];
  let W0 = 0, H0 = 0;

  function resize(){
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    if (w === W0 && h === H0 && renderer.getPixelRatio() === dpr) return;
    W0 = w; H0 = h;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    post.setSize(Math.floor(w * dpr), Math.floor(h * dpr), dpr);
    shared.uRes.value.set(Math.floor(w * dpr), Math.floor(h * dpr));
    shared.uPitch.value = (retina ? 2.6 : 4.2) * dpr * Math.min(Math.max(w / 1440, 0.85), 1.25);
    shared.uRailPx.value = 1.25 * dpr;
    blocks.uniforms.uLine.value = 1.5 * dpr; sheet.uniforms.uLine.value = 1.7 * dpr; weekB.mesh.material.uniforms.uLine.value = 1.5 * dpr;
    weekB.fit(w / h);
    plan.refit();
    measure();
  }
  addEventListener('resize', resize);
  resize();

  const track = document.querySelector('.track');
  const scrollMax = () => Math.max(track.offsetHeight - innerHeight, 1);
  const scrollP = () => Math.min(Math.max(scrollY / scrollMax(), 0), 1);
  let forced = null;
  if (q.has('p')){ forced = Math.min(Math.max(parseFloat(q.get('p')) || 0, 0), 1); requestAnimationFrame(() => scrollTo(0, forced * scrollMax())); }
  addEventListener('scroll', () => { if (forced !== null && Math.abs(scrollP() - forced) > 0.02) forced = null; }, { passive: true });
  spring.set(forced ?? scrollP());

  // pointer: hover lifts a day a little, a click sends it away
  const hov = new Float32Array(7);
  let hoverDay = -1, ptr = null, chipHot = -1, hotAmt = 0;
  const chips = setupChips({ onPress: (d) => lifts.start(d, time), onHover: (d) => { chipHot = d; } });
  canvas.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') ptr = e; });
  canvas.addEventListener('pointerleave', () => { ptr = null; });
  canvas.addEventListener('click', (e) => {
    if (progress > FLY[0]) return;
    const d = dayAt(camera, canvas, e.clientX, e.clientY);
    if (d >= 0) lifts.start(d, time, spot.along);
  });

  let time = FROZEN ? 14 : 0, progress = spring.x, opened = false;
  const frames = [];
  window.__frames = frames;
  function frame(dt){
    const target = forced ?? scrollP();
    progress = FROZEN ? target : spring.step(target, Math.min(dt, 0.05));
    if (FROZEN) spring.set(target);
    const p = progress;
    // the opening: with nobody touching anything Monday goes by itself, so the first seconds show the wave
    if (!opened && !FROZEN && time > 1.3 && p < 0.02){ opened = true; lifts.start(0, time); }
    shared.uTime.value = time; blocks.uniforms.uTime.value = time;
    const L = blocks.uniforms.uL.value;
    for (let d = 0; d < 7; d++){ L[d] = lifts.at(d, p, time); blocks.uniforms.uOrigin.value[d] = lifts.origin[d]; }
    if (FROZEN && p < 0.02) L[0] = Math.max(L[0], 0.42);

    if (p < FLY[0]){
      hoverDay = chipHot >= 0 ? chipHot : ptr ? dayAt(camera, canvas, ptr.clientX, ptr.clientY) : -1;
      if (hoverDay >= 0 && L[hoverDay] > 0.5) hoverDay = -1;
    } else hoverDay = -1;
    canvas.classList.toggle('is-day', hoverDay >= 0);
    for (let d = 0; d < 7; d++){ hov[d] += ((d === hoverDay ? 1 : 0) - hov[d]) * Math.min(dt * 9, 1); blocks.uniforms.uHov.value[d] = hov[d]; }

    const asp = W0 / H0;
    applyPose(camera, poseAt(p, asp, time), asp);
    weekB.mesh.visible = p > FLY[1];
    if (asp < 1){ const a = Math.min(Math.max((p - 0.69) / 0.08, 0), 1); weekB.follow(camera, a * a * (3 - 2 * a)); }
    blocks.uniforms.uHole.value.z = Math.min(Math.max((p - TURN[0] - 0.01) / 0.04, 0), 1);
    world.cull(camera.position.z);
    const cs = copy.update(copyState(p));
    // paper behind the nav through the flight and the room, so the hall's desks never run through the wordmark and links
    const so = Math.min(Math.max((p - 0.26) / 0.08, 0), 1) * (1 - Math.min(Math.max((p - 0.71) / 0.035, 0), 1));
    const sk = so.toFixed(3);
    if (sk !== scrimKey){ scrimKey = sk; scrim.style.opacity = sk; }

    // the day heads: lit over the hero, handing over to the names baked on the sheet as the flight begins
    const headA = 1 - Math.min(Math.max((p - 0.3) / 0.05, 0), 1);
    chips.update(camera, W0, H0, headA, L, hoverDay);
    // the baked names are shown only while the whole row of them is inside the frame: none is ever cut by the screen edge
    const zMid = 0.5 * (CAL.zHead0 + CAL.zFar), inset = 0.12 * CAL.colW;
    const xa = toPx(CAL.x0 + inset, zMid), xb = toPx(CAL.x1 - inset, zMid);
    const over = Math.max(0.01 * W0 - xa, xb - 0.99 * W0, 0) / W0;
    const fits = camera.position.z > zMid + 1 ? 1 - Math.min(over / 0.06, 1) : 0;
    sheet.uniforms.uHead.value = (1 - headA) * (1 - Math.min(Math.max((p - 0.41) / 0.04, 0), 1)) * fits;
    // the names are drawn out along the sheet by how low the camera sees them from, so they stand upright all the way down
    const hz = Math.hypot(camera.position.z - 0.5 * (CAL.zHead0 + CAL.zFar), camera.position.x);
    sheet.uniforms.uStretch.value = Math.min(Math.max(1 / Math.sin(Math.atan2(camera.position.y - CAL.y, Math.max(hz, 1e-3))), 1), 3.6);
    sheet.uniforms.uHot.value = hoverDay >= 0 ? hoverDay : sheet.uniforms.uHot.value;
    hotAmt += ((hoverDay >= 0 ? 1 : 0) - hotAmt) * Math.min(dt * 12, 1);
    sheet.uniforms.uHotA.value = hotAmt;

    // the clearing: where the words are, the scene gives way to paper
    let best = 0, bi = -1;
    for (let i = 0; i < 5; i++) if (cs.copy[i] > best){ best = cs.copy[i]; bi = i; }
    best = Math.min(best * 1.7, 1);   // the scene gives way to paper before the words arrive, and stays until they have gone
    if (bi >= 0){ if (!curSet){ cur.copy(rects[bi]); curSet = true; } else cur.lerp(rects[bi], Math.min(dt * 9, 1)); }
    shared.uClearRect.value.copy(cur); shared.uClearAmt.value = best; shared.uClearSoft.value = cs.copy[4];
    for (const u of clearU){ u.uClearRect.value.copy(cur); u.uClearAmt.value = best; u.uClearFeather.value = 22 * dpr; u.uClearRadius.value = 64 * dpr; }
    plan.setLive(p > LIVE);
    post.render(scene, camera);
  }

  const _v = new THREE.Vector3();
  const toPx = (x, z) => { _v.set(x, CAL.y + 0.012, z).project(camera); return (_v.x * 0.5 + 0.5) * W0; };
  const win = []; let slow = 0;
  function govern(dt){
    win.push(dt);
    if (win.length < 120) return;
    const med = win.sort((a, b) => a - b)[60]; win.length = 0;
    slow = med > 0.021 ? slow + 1 : 0;
    if (slow >= 2 && dpr > 1){ dpr = Math.max(1, dpr - 0.5); W0 = 0; slow = 0; }
  }
  let last = performance.now(), raf = 0, ready = 0, hidden = document.hidden, off = false;
  function loop(now){
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.1); last = now;
    if (!FROZEN) time += dt;
    resize(); frame(dt);
    if (!FROZEN){ govern(dt); frames.push(dt); if (frames.length > 900) frames.shift(); }
    if (++ready === 2){ document.documentElement.classList.add('scene-on'); window.__ready = true; }
    if (REDUCED && !STILL && ready > 2){ idle(); return; }
    raf = requestAnimationFrame(loop);
  }
  function sync(){
    const run = !hidden && !off;
    if (run && !raf){ win.length = 0; last = performance.now(); raf = requestAnimationFrame(loop); }
    else if (!run && raf){ cancelAnimationFrame(raf); raf = 0; }
  }
  function idle(){
    const kick = () => { if (!off) requestAnimationFrame(() => frame(0)); };
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', () => { resize(); kick(); });
  }
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; sync(); });
  new IntersectionObserver((e) => { off = !e[e.length - 1].isIntersecting; sync(); }).observe(canvas);

  // compile every program and upload every texture before the first frame the visitor sees
  function warm(){
    resize();
    weekB.mesh.visible = true;
    scene.traverse((o) => { if (o.visible === false && o !== weekB.mesh) o._wasHidden = true; });
    renderer.setRenderTarget(post.target); renderer.compile(scene, camera); renderer.setRenderTarget(null);
    renderer.initTexture(markAtlas.texture); renderer.initTexture(markAtlas.outlines);
    post.render(scene, camera);
    weekB.mesh.visible = false;
  }
  window.__scene = { camera, scene, renderer, setProgress(p){ forced = Math.min(Math.max(p, 0), 1); spring.set(forced); frame(0); }, lifts, plan, get time(){ return time; } };
  Promise.all([document.fonts.ready, markAtlas.ready, blocks.ready]).then(() => { measure(); }).then(warm).then(sync);
}
