// Renderer, loop, scroll + capture contract (?p=, ?still=1, window.__scene / __ready).
import * as THREE from 'three';
import { W, makeUniforms, buildWorld, markAtlas } from './world.js';
import { buildYourDesk } from './desk.js';
import { storyState, applyCamera, makeSpring, shiftLanding, riseCopy } from './story.js';
import { setupInteraction } from './interact.js';
import { setupLabels } from './labels.js';
import { createPost } from './post.js';
import { makeLens, updateLens, projectPx } from './lens.js';
import { runBench } from './bench.js';
import { buildDistrictPlates } from './districts.js';
import { DESK_MODE } from './district-data.js';
import { FOCUS, setupFocus } from './focus.js';
import { buildTags } from './tags.js';
import { setupLiberate } from './liberate.js';
import { setupColourRun } from './colour-run.js';

const q = new URLSearchParams(location.search);
const STILL = q.get('still') === '1';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FROZEN = STILL || REDUCED;
const STILL_TIME = 14.0;
const BENCH = q.get('bench') === '1';
// the hall turns gently about its own axis as it recedes (radians at the far end; twistAt in world.js and
// glsl-common.js ramps it in from 25 m to 320 m down the axis, so everything near you stays straight)
const TWIST_MAX = 0.32;
// ?tool=<slug> (focus.js): a floor column is seen from the landing, moved over its lane; any other from the risen view
if (FOCUS && FOCUS.floor) shiftLanding(FOCUS.ds);
const P0 = q.has('p') ? Math.min(Math.max(parseFloat(q.get('p')) || 0, 0), 1) : FOCUS && !FOCUS.floor ? 0.5 : null;

const canvas = document.getElementById('scene');
const copies = [...document.querySelectorAll('[data-beat]')];
const scrimEl = document.querySelector('.nav-scrim');
const boxes = copies.map((el) => el.querySelector('.clear-box') || el);
const camCtx = { aspect: 1, px: 0, py: 0, time: 0 };
// temporary chip: flip between the standing logo and the cylinder lamp with a printed mark
document.querySelectorAll('.mode-chip [data-desk]').forEach((b) => {
  b.setAttribute('aria-pressed', String(b.dataset.desk === DESK_MODE));
  b.addEventListener('click', () => { const u = new URL(location.href); u.searchParams.set('desk', b.dataset.desk); location.href = u.href; });
});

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
  const camera = new THREE.PerspectiveCamera(50, 1.6, 0.25, 9000);
  const shared = makeUniforms();
  const world = buildWorld(scene, shared);
  const desk = buildYourDesk(scene, shared, world.laneMat);
  const post = createPost(renderer, shared);
  const labels = setupLabels(document.getElementById('labels'));
  let time = FROZEN ? STILL_TIME : 0;
  const plates = buildDistrictPlates(scene, shared);
  const lens = makeLens();
  const inter = setupInteraction({ canvas, camera, desk, shared, getTime: () => time });
  const spring = makeSpring(38);
  const focus = setupFocus(shared, document.getElementById('labels'));
  const tags = buildTags(scene, shared);
  const lib = setupLiberate({ shared, buttons: [...document.querySelectorAll('[data-take-back]')], hall: [...document.querySelectorAll('[data-hall]')], status: document.getElementById('take-status'), getTime: () => time, frozen: FROZEN,
    origin: () => Math.max(0, W.Z0 - camera.position.z + 3) });
  const runs = setupColourRun(shared);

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
    const nav = document.querySelector('.nav .signin').getBoundingClientRect();   // the nav's row, not its bar
    shared.uNavBand.value = (nav.bottom + 10) * dpr;
    shared.uPitch.value = (dpr >= 1.5 ? 2.6 : 3.6) * dpr * Math.min(Math.max(w / 1440, 0.85), 1.25);
    shared.uRailPx.value = 1.25 * dpr;
  }
  addEventListener('resize', resize);
  resize();

  // the timeline runs over the track only: the sections under the scene are ordinary page
  const track = document.querySelector('.track');
  const scrollMax = () => Math.max(track.offsetHeight - innerHeight, 1);
  const SPAN = 0.5;   // the track runs the landing and the rise over the districts: the first half of the timeline
  const scrollP = () => SPAN * Math.min(Math.max(scrollY / scrollMax(), 0), 1);
  let forced = null;
  if (P0 !== null){
    forced = P0;
    requestAnimationFrame(() => scrollTo(0, P0 / SPAN * scrollMax()));
  }
  spring.set(P0 ?? scrollP());
  addEventListener('scroll', () => { if (forced !== null && Math.abs(scrollP() - forced) > 0.02) forced = null; }, { passive: true });

  document.querySelectorAll('[data-scrollto]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    scrollTo({ top: parseFloat(a.dataset.scrollto) / SPAN * scrollMax(), behavior: REDUCED ? 'auto' : 'smooth' });
  }));

  let progress = spring.x;
  function frame(dt){
    const target = forced ?? scrollP();
    // a jump (scrollbar, Page Down, an anchor) lands on its frame at once; ordinary scrolling is eased
    if (!FROZEN && Math.abs(target - spring.x) > 0.2) spring.set(target);
    progress = FROZEN ? target : spring.step(target, Math.min(dt, 0.05));
    if (FROZEN) spring.set(target);
    const s = storyState(progress);
    shared.uTime.value = time;
    shared.uTwist.value = TWIST_MAX;
    shared.uTint.value = s.tint;
    shared.uCone.value = s.cone;
    const scrim = (1 - s.cone).toFixed(2);
    if (scrimEl._o !== scrim){ scrimEl._o = scrim; scrimEl.style.opacity = scrim; }
    // first moments: the engraving prints outward from your desk (live loop only; stills open printed)
    const rv = FROZEN ? 1 : Math.min(time / 2.2, 1);
    shared.uReveal.value = rv >= 1 ? 1e4 : 3 + 260 * Math.pow(rv, 2.4);
    inter.update(dt, time);
    camCtx.aspect = W0 / H0; camCtx.px = inter.st.px; camCtx.py = inter.st.py; camCtx.time = time;
    applyCamera(camera, progress, camCtx);
    const lean = desk.pulse(time);
    if (lean > 0){ camera.position.lerp(desk.waiting.position, 0.04 * lean); camera.updateMatrixWorld(); }
    // scrolling on from the landing takes it back too: nobody leaves the hero with the hall still rented. Placed
    // after the camera, so a wave set off by a jump starts at the rows the new view shows
    if (!FROZEN && !lib.started() && progress > 0.03) lib.go();
    lib.update(time);
    // the risen hall's copy: by the scroll target too (a jump never shows it trailing the eased camera), and only once
    // the first wave has reached the hall in view
    s.copy[1] = Math.min(s.copy[1], riseCopy(target), lib.copy(time));
    world.cull(camera.position.z);
    tags.cull(camera.position.z, W0 < 760);
    updateLens(lens, camera, shared.uRes.value.y);
    shared.uVP.value.copy(lens.vp); shared.uFocal.value = lens.focal;
    desk.update(FROZEN ? 0 : dt, time, { trays: s.trays, still: FROZEN, laneRate: lib.laneRate(time) });

    // copy and the paper clearing behind it
    let best = null, bestO = 0, bestI = 0, copyRect = null;
    for (let i = 0; i < copies.length; i++){
      const el = copies[i], o = s.copy[i];
      // write styles only when they change, so the label layout reads below never force a fresh layout
      const key = o.toFixed(3);
      if (el._o !== key){
        el._o = key;
        el.style.opacity = key;
        el.style.visibility = o < 0.01 ? 'hidden' : 'visible';
        el.style.transform = `translateY(${((1 - o) * 14).toFixed(2)}px)`;
      }
      if (o > bestO){ bestO = o; best = boxes[i]; bestI = i; }
    }
    if (best){
      // the copy box only moves when its opacity (and so its slide) or the viewport changes: measure it then
      const ko = copies[bestI]._o;
      if (best._ko !== ko || best._kw !== W0 || best._kh !== H0){ best._ko = ko; best._kw = W0; best._kh = H0; best._r = best.getBoundingClientRect(); }
      if (canvas._kw !== W0 || canvas._kh !== H0){ canvas._kw = W0; canvas._kh = H0; canvas._r = canvas.getBoundingClientRect(); }
      const r = best._r, cr = canvas._r;
      if (bestO > 0.05) copyRect = r;
      const k = shared.uRes.value.x / cr.width;
      // on narrow screens the copy sits over the scene, so it gets a stronger, wider clearing
      const narrow = W0 < 760, pad = narrow ? 16 : 0;
      shared.uClearRect.value.set((r.left - cr.left - pad) * k, (cr.bottom - r.bottom - pad) * k, (r.right - cr.left + pad) * k, (cr.bottom - r.top + pad) * k);
      const amt = best.dataset.clear ? parseFloat(best.dataset.clear) : 0.9;
      shared.uClearAmt.value = bestO * (narrow ? Math.max(amt, 0.95) : amt);
      shared.uClearLift.value = best.dataset.lift ? parseFloat(best.dataset.lift) : 0.55;
    }
    labels.update(camera, W0, H0, s, desk, inter, shared.uTwist.value, copyRect);
    plates.update(camera, W0, H0, s.plates, shared.uTwist.value, copyRect);
    focus.update(camera, W0, H0, shared.uTwist.value, copyRect, progress);
    runs.update(camera, W0, H0, time, copyRect, s.plates);
    post.render(scene, camera);
  }

  // loop with pause on hidden and off screen, and automatic DPR lowering when frames run slow
  let last = performance.now(), raf = 0, readyFrames = 0, hiddenDoc = document.hidden, offscreen = false;
  // pixel-ratio governor: judged on the median of 2 s windows, so a single hitch (a scroll jank, a GC,
  // another tab) never moves it; two slow windows in a row step the ratio down by a quarter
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
    // the canvas is shown once the loop has drawn the opening frame, never the warm-up draw before it
    if (++readyFrames === 2){ document.documentElement.classList.add('scene-on'); window.__ready = true; }
    if (settled()){ idle(); return; }
    raf = requestAnimationFrame(loop);
  }
  // exactly one frame request is ever pending: it is cancelled when the page hides or the canvas leaves the screen
  // (the track ends and the sections under it scroll up), and made again when either ends
  function sync(){
    const run = !hiddenDoc && !offscreen && !settled();
    if (run && !raf){ win.length = 0; last = performance.now(); raf = requestAnimationFrame(loop); }
    else if (!run && raf){ cancelAnimationFrame(raf); raf = 0; }
  }
  // reduced motion: static pose, re-render only on scroll/resize/pointer
  function idle(){
    const kick = () => { if (!offscreen) requestAnimationFrame(() => frame(0)); };
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', () => { resize(); kick(); });
    canvas.addEventListener('pointermove', kick);
    canvas.addEventListener('click', kick);
  }
  document.addEventListener('visibilitychange', () => { hiddenDoc = document.hidden; sync(); });
  new IntersectionObserver((e) => { offscreen = !e[e.length - 1].isIntersecting; sync(); }).observe(canvas);

  // Warm everything before the first interactive frame: every material is compiled and linked, every texture
  // and instance buffer uploaded, by drawing the scene once with all its parts shown (trays, drops, plates,
  // the waiting sheet). Without this the plates link at p ~ 0.17 and the trays at p ~ 0.73, mid-scroll.
  function warm(){
    const shown = [];
    scene.traverse((o) => { if (!o.visible){ shown.push(o); o.visible = true; } });
    // compile against the scene target the loop draws into (its programs differ from the canvas's: linear output)
    resize();
    renderer.setRenderTarget(post.target);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    renderer.initTexture(markAtlas.texture);
    renderer.initTexture(markAtlas.outlines);
    renderer.initTexture(tags.texture);
    scene.traverse((o) => { if (o.material && o.material.uniforms && o.material.uniforms.tMap) renderer.initTexture(o.material.uniforms.tMap.value); });
    post.render(scene, camera);
    shown.forEach((o) => { o.visible = false; });
    // and the DOM the first pointer and the policy beat will touch: lay out the tags and controls once
    document.querySelectorAll('.tag').forEach((el) => el.getBoundingClientRect());
    // the first pointer used to cost one 50-100 ms frame in style and layout: the canvas's first cursor change
    canvas.style.cursor = 'crosshair';
    canvas.getBoundingClientRect();
    // and the hover tag's first showing (its text, its fade): shown once, nearly transparent, off to one side
    const tag = document.querySelector('.tag-job');
    tag.textContent = 'invoices';
    tag.style.transform = 'translate(-200px, -200px)';
    tag.style.opacity = '0.01';
    requestAnimationFrame(() => requestAnimationFrame(() => { canvas.style.cursor = 'default'; tag.style.opacity = '0'; }));
  }

  window.__scene = {
    setProgress(p){ forced = Math.min(Math.max(p, 0), 1); spring.set(forced); frame(0); },
    render(){ frame(0); },
    info: { desks: world.deskCount, sheets: world.sheetCount },
    camera, scene, renderer,
    // for capture scripts: the wave `age` s after its start, or the hall rented again
    liberate(age){ if (age < 0) lib.reset(); else lib.at(age); frame(0); },
    // for capture scripts: pose a decision at a given age (stills), where the waiting sheet is, the cycle state
    pose(kind, age){ desk.pose(kind, time, age); frame(0); },
    probe(){
      return { sheet: projectPx(camera, desk.waiting.position, W0, H0), state: desk.state(), dpr };
    },
  };
  if (BENCH){
    // no live loop: N frames back to back, time advancing as it would at 60 fps
    Promise.all([document.fonts.ready, markAtlas.ready, plates.ready, tags.ready]).then(warm).then(() => requestAnimationFrame(() => {
      resize();
      document.documentElement.classList.add('scene-on');
      runBench({
        renderer, scene, n: parseInt(q.get('n') || '240', 10),
        frame: (dt) => { time += dt; frame(dt); },
        setPost: (on) => { post.enabled = on; },
      }).then(() => { window.__ready = true; });
    }));
  } else {
    Promise.all([document.fonts.ready, markAtlas.ready, plates.ready, tags.ready]).then(warm).then(sync);
  }
}
