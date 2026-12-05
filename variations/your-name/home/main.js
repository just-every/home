// Renderer, loop and scroll for the named hall (?still=1, window.__scene / __ready for captures).
// The page (js/hero.js) writes what is typed into stage.js; each frame inks the districts to match (ink.js), hangs the
// name plates (plates.js), lifts the camera on Enter and carries it down the hall on scroll (story.js).
import * as THREE from 'three';
import { makeUniforms, buildWorld, markAtlas, W } from './world.js';
import { buildYourDesk } from './desk.js';
import { storyState, applyCamera, makeSpring, smooth } from './story.js';
import { setupInteraction } from './interact.js';
import { setupLabels } from './labels.js';
import { createPost } from './post.js';
import { makeLens, updateLens } from './lens.js';
import { setupColourRun } from './colour-run.js';
import { setupInk } from './ink.js';
import { setupPlates } from './plates.js';
import { stage } from './stage.js';
import { fitClear } from './clear.js';
import { setupWord } from './word.js';

const q = new URLSearchParams(location.search);
const STILL = q.get('still') === '1';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FROZEN = STILL || REDUCED;
const STILL_TIME = 14.0;
const LIFT_S = 2.6;            // seconds the camera takes to rise over the hall
// the hall twists gently about its own axis as it recedes (radians at the far end; twistAt ramps it in from 25 m to
// 320 m down the hall, so the near field never moves): felt, never noticed
const TWIST_MAX = 0.32;

const canvas = document.getElementById('scene');
const copies = [...document.querySelectorAll('[data-beat]')];
const clock = document.querySelector('[data-clock]');
const scrimEl = document.querySelector('.nav-scrim');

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
  const plates = setupPlates(document.getElementById('plates'));
  const lens = makeLens();
  const inter = setupInteraction({ canvas, camera, desk, shared, getTime: () => time });
  const runs = setupColourRun(shared);
  const ink = setupInk(shared);
  const word = setupWord(shared, renderer);
  const spring = makeSpring(38);
  let time = FROZEN ? STILL_TIME : 0;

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
    // the floor's lettering spans what the landing sees of the floor: narrower on a phone, which looks down at it
    const phone = w / h < 0.9;
    shared.uWordRect.value.set(...(phone ? [-8.55, 4.3, -3.45, -4.9] : [-13.5, 3.2, 1.5, -4.0]));
    word.stretch(phone ? 1.3 : 2.2);
    word.cap(phone ? 400 : 640);
  }
  addEventListener('resize', resize);
  resize();

  // the timeline runs over the track only: the sections under it are ordinary page
  const track = document.querySelector('.track');
  const scrollMax = () => Math.max(track.offsetHeight - innerHeight, 1);
  const scrollP = () => Math.min(Math.max(scrollY / scrollMax(), 0), 1);
  spring.set(scrollP());

  // the page's state as last applied, the lift's own clock, a keystroke's push and the shock ring it sends out
  let seenKeys = stage.keys, liftP = 0, kick = 0, ring = -1, ringAmp = 0, keyT = -9, auto = false;
  function follow(dt){
    // every letter inks one district; Enter puts the whole hall to work
    const want = stage.lifted ? 9 : Math.min(stage.len, 9);
    if (stage.instant){
      ink.set(want, time, true);
      liftP = stage.lifted ? 1 : 0;
      stage.instant = false;
    } else if (ink.count() !== want && (stage.len > 0 || !auto)){
      ink.set(want, time);
      auto = false;
    }
    if (stage.keys !== seenKeys){
      seenKeys = stage.keys;
      kick = 1;
      keyT = time;
      // every key sends a shock ring out through the hall from under the field; the first hits hardest
      ring = time;
      ringAmp = stage.len === 1 ? 1.0 : 0.6;
    }
    const target = stage.lifted ? 1 : 0;
    if (target === 1 && liftP === 0 && !FROZEN) desk.decide('approve', time);   // the waiting sheet goes, the hall surges
    liftP = FROZEN ? target : Math.min(Math.max(liftP + (target ? dt : -dt) / LIFT_S, 0), 1);
    kick *= Math.exp(-dt * 7);
    plates.setName(stage.name.trim() || 'Your company');
    word.set(stage.name.trim());
    word.flash(FROZEN ? 0 : Math.exp(-Math.max(time - keyT, 0) / 0.16));
  }

  let progress = spring.x;
  function frame(dt){
    progress = FROZEN ? scrollP() : spring.step(scrollP(), Math.min(dt, 0.05));
    follow(dt);
    const st = storyState(progress, smooth(liftP), dt, FROZEN, FROZEN ? progress : scrollP());
    // scrolled on without a name: the hall inks itself all at once, in your company's name
    if (!stage.len && progress > 0.04 && ink.count() < 9){ ink.set(9, time, FROZEN); auto = true; }
    ink.update(time);
    ink.tease(time, !FROZEN && !stage.len && progress < 0.04);
    shared.uTime.value = time;
    shared.uTwist.value = TWIST_MAX;
    shared.uTint.value = st.tint;
    shared.uCone.value = st.cone;
    const rv = FROZEN ? 1 : Math.min(time / 2.4, 1);
    shared.uReveal.value = rv >= 1 ? 1e4 : 3 + 300 * Math.pow(rv, 2.4);
    inter.update(dt, time);
    applyCamera(camera, st, { aspect: W0 / H0, px: inter.st.px, py: inter.st.py, time, kick });
    st.plateZ = camera.position.z - 17 - 5.5 * st.lift - 22 * st.travel;
    // the nav keeps a paper scrim once the hall behind it is in colour
    const scrim = st.lift.toFixed(2);
    if (scrimEl._o !== scrim){ scrimEl._o = scrim; scrimEl.style.opacity = scrim; }
    world.cull(camera.position.z);
    updateLens(lens, camera, shared.uRes.value.y);
    shared.uVP.value.copy(lens.vp); shared.uFocal.value = lens.focal;
    desk.update(FROZEN ? 0 : dt, time, { trays: 0, still: FROZEN, speed: st.speed });
    // the shock ring a keystroke sends out from your desk
    const ra = time - ring;
    const mine = ring >= 0 && ra < 2.5 && shared.uRingFront.value < 0;
    shared.uRingC.value.set(mine ? -W.SOFF : 0, mine ? 3 : W.Z0);
    if (mine){
      shared.uRingFront.value = 2 + 60 * ra + 50 * ra * ra;
      shared.uRingAmp.value = ringAmp * Math.exp(-ra / 1.0) * Math.min(ra / 0.06, 1);
    }

    // in the stage's own frame (the plates and labels are laid out in it), which scrolls away once the track lets go
    const viewRect = fitClear(copies, [st.hero, st.never], shared, canvas, W0, H0);
    const sy = canvas.getBoundingClientRect().top;
    const copyRect = viewRect && { left: viewRect.left, right: viewRect.right, top: viewRect.top - sy, bottom: viewRect.bottom - sy };
    if (clock){
      const hr = st.hour, h = Math.floor(hr) % 24, m = Math.floor((hr % 1) * 60 / 5) * 5;
      const txt = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
      if (clock.textContent !== txt) clock.textContent = txt;
    }
    labels.update(camera, W0, H0, { trays: 0 }, desk, inter, shared.uTwist.value, copyRect);
    plates.update(camera, W0, H0, shared.uTwist.value, st, (d) => ink.arrival(d, time), copyRect, (d) => (ink.on(d) ? ink.since(d) : -1e3));
    runs.update(camera, W0, H0, time, copyRect, st.lift, ink.inkedCol);
    post.render(scene, camera);
  }

  // loop with pause on hidden and off screen, and automatic DPR lowering when frames run slow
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
    raf = requestAnimationFrame(loop);
  }
  // one frame request at most: cancelled while the page is hidden or the stage is off screen
  function sync(){
    const run = !hiddenDoc && !offscreen;
    if (run && !raf){ win.length = 0; last = performance.now(); raf = requestAnimationFrame(loop); }
    else if (!run && raf){ cancelAnimationFrame(raf); raf = 0; }
  }
  document.addEventListener('visibilitychange', () => { hiddenDoc = document.hidden; sync(); });
  new IntersectionObserver((e) => { offscreen = !e[e.length - 1].isIntersecting; sync(); }).observe(canvas);

  // compile every material and upload every texture before the first interactive frame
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
    render(){ frame(0); },
    setTime(t){ time = t; frame(0); },
    camera, scene, renderer,
    probe: () => ({ dpr, inked: ink.count(), lift: liftP, progress }),
  };
  Promise.all([document.fonts.ready, markAtlas.ready]).then(warm).then(sync);
}
