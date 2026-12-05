// One take: the renderer and the loop. Scroll position is the throttle along one camera flight (flight.js); the
// envelope, the fan, the ripple, the words and the replay hang off where the flight is. ?p= poses it, ?still=1 holds it.
import * as THREE from 'three';
import { W, makeUniforms, buildWorld, markAtlas, TWIST_MAX } from './world.js';
import { buildYourDesk } from './desk.js';
import { poseCamera, MARK } from './flight.js';
import { makeSpring } from './spring.js';
import { createPost } from './post.js';
import { makeLens, updateLens, projectPx } from './lens.js';
import { setupControls } from './controls.js';
import { setupColourRun } from './colour-run.js';
import { setupRipple } from './ripple.js';
import { buildEnvelope } from './envelope.js';
import { setupFan } from './fan.js';
import { buildTrack } from './track.js';
import { setupRewind } from './rewind.js';
import { setupTags } from './tags.js';
import { setupBeats, YES } from './beats.js';
import { setupSpeed } from './speed.js';
import { setupReview } from './review.js';
import { setupStopTag } from './stop-tag.js';
import { setupNavScrim } from './navscrim.js';

const q = new URLSearchParams(location.search);
const STILL = q.get('still') === '1';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FROZEN = STILL || REDUCED;
const P0 = q.has('p') ? Math.min(Math.max(parseFloat(q.get('p')) || 0, 0), 1) : null;

const canvas = document.getElementById('scene');
const layer = document.getElementById('labels');
const answered = document.querySelector('.answered');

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
  const camera = new THREE.PerspectiveCamera(56, 1.6, 0.12, 9000);
  const shared = makeUniforms();
  shared.uTwist.value = TWIST_MAX;
  shared.uCone.value = 0;
  shared.uTint.value = 0.9;
  const world = buildWorld(scene, shared);
  const ripple = setupRipple(shared);
  const desk = buildYourDesk(scene, shared, world.laneMat, ripple);
  const post = createPost(renderer, shared);
  const lens = makeLens();
  const runs = setupColourRun(shared);
  const env = buildEnvelope(scene, desk);
  const fan = setupFan(scene, { runs, ripple, layer });
  const rails = buildTrack(scene, shared);
  const rewind = setupRewind({ bar: document.querySelector('.rewind-bar'), tag: document.querySelector('.answered'), cap: document.querySelector('.rewind-cap') });
  const tags = setupTags(layer);
  const stopTag = setupStopTag(layer);
  const navScrim = setupNavScrim();
  const cue = document.querySelector('.scroll-cue');
  let cueOn = false;
  const beats = setupBeats({ shared, canvas });
  const speed = setupSpeed(post.flow);
  const spring = makeSpring(30);
  let time = FROZEN ? 3 : 0;
  const KEEP_BASE = 0.4;
  const tmpV = new THREE.Vector3();
  let keep = KEEP_BASE, keepUntil = -1;
  const controls = setupControls({
    root: document.getElementById('decide'), status: document.getElementById('decide-status'), desk, getTime: () => time,
    onApprove: () => rewind.start(time, progress),
  });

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
    const nav = document.querySelector('.nav').getBoundingClientRect();
    shared.uNavBand.value = (nav.bottom + 10) * dpr;
    shared.uPitch.value = (dpr >= 1.5 ? 2.6 : 3.6) * dpr * Math.min(Math.max(w / 1440, 0.85), 1.25);
    shared.uRailPx.value = 1.25 * dpr;
  }
  addEventListener('resize', resize);
  resize();

  // the timeline runs over the whole track
  const track = document.querySelector('.track');
  const scrollMax = () => Math.max(track.offsetHeight - innerHeight, 1);
  const scrollP = () => Math.min(Math.max(scrollY / scrollMax(), 0), 1);
  let forced = null;
  if (P0 !== null){ forced = P0; requestAnimationFrame(() => scrollTo(0, P0 * scrollMax())); }
  spring.set(P0 ?? scrollP());
  addEventListener('scroll', () => { if (forced !== null && Math.abs(scrollP() - forced) > 0.02) forced = null; }, { passive: true });
  document.querySelectorAll('[data-scrollto]').forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault();
    scrollTo({ top: parseFloat(a.dataset.scrollto) * scrollMax(), behavior: REDUCED ? 'auto' : 'smooth' });
  }));

  // pointer: a little parallax, eased
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { ptr.tx = (e.clientX / innerWidth) * 2 - 1; ptr.ty = -((e.clientY / innerHeight) * 2 - 1); });

  const camCtx = { aspect: 1, px: 0, py: 0, time: 0, kick: 0, rattle: 0 };
  const envS = () => {
    // the envelope's arc length round the drum (for the fan's origin), from its world position
    const P = env.position, ax = Math.abs(P.x);
    if (ax <= W.F && P.y < 0) return P.x - W.SOFF;
    return Math.sign(P.x) * (W.F + W.RW * Math.atan2(ax - W.F, -P.y)) - W.SOFF;
  };
  let progress = spring.x, lastP = progress, lastLabelP = progress, snapped = false;
  function frame(dt){
    const rw = FROZEN ? null : rewind.update(time, forced ?? scrollP());
    const target = forced ?? scrollP();
    if (rw){ progress = rw.p; spring.set(rw.phase === 'fwd' ? progress : target); }
    else progress = FROZEN ? target : spring.step(target, Math.min(dt, 0.05));
    if (FROZEN) spring.set(target);
    shared.uTime.value = time;

    // the fan fires as the flight crosses its mark going forward (not in the replay)
    if (!rw && !FROZEN && lastP < MARK.fan && progress >= MARK.fan && progress - lastP < 0.06) fan.fire(time, env.position, envS());
    // a still (reduced motion, ?still=1) shows the fan mid-burst while the flight is at it, and nowhere else
    if (FROZEN){
      const inFan = progress >= MARK.fan - 0.01 && progress < MARK.fan + 0.07;
      if (inFan && !fan.active()){ poseCamera(camera, MARK.fan, camCtx); env.update(MARK.fan, time, 0, camera, { still: true }); fan.fire(time - 1.5, env.position, envS()); }
      if (!inFan && fan.active()){ fan.clear(); ripple.clear(); }
    }
    lastP = progress;

    const k = 1 - Math.exp(-dt * 3);
    ptr.x += (ptr.tx - ptr.x) * k; ptr.y += (ptr.ty - ptr.y) * k;
    if (W0 / H0 < 0.9) shared.uVault.value.set(1, 7); else shared.uVault.value.set(0.4, 14);
    camCtx.aspect = W0 / H0; camCtx.px = ptr.x; camCtx.py = ptr.y; camCtx.time = time; camCtx.kick = FROZEN || rw ? 0 : speed.kick; camCtx.rattle = FROZEN || rw ? 0 : speed.rattle;
    poseCamera(camera, progress, camCtx);
    const lean = desk.pulse(time);
    if (lean > 0 && !rw){ camera.position.lerp(desk.waiting.position, 0.04 * lean); camera.updateMatrixWorld(); }
    world.cull(camera.position.z);
    updateLens(lens, camera, shared.uRes.value.y);
    shared.uVP.value.copy(lens.vp); shared.uFocal.value = lens.focal;
    const v = speed.update(camera, dt, rw ? rw.dir : 1, FROZEN, env.intro, progress);
    desk.update(FROZEN ? 0 : dt, time, { trays: 0, still: FROZEN });
    env.update(progress, time, v, camera, { still: FROZEN, hidden: false });
    ripple.update(time, fan.scopeAt(progress));
    rails.update(progress, rw ? rw.dir : 1);
    const copyRect = beats.update(progress, W0, H0, !!rw && rw.phase !== 'lead');
    fan.update(time, camera, W0, H0, progress, copyRect);
    if (rw && rw.phase === 'hold'){
      const q = projectPx(camera, env.position, W0, H0);
      if (q) answered.style.transform = `translate(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px) translate(-50%, -150%)`;
    }

    // after a jump (the flight crossing more than a sleeper's worth of scroll in one frame) the labels go at once,
    // rather than fading out where they were for a few frames
    const jump = Math.abs(progress - lastLabelP) > 0.004;
    lastLabelP = progress;
    if (jump !== snapped){ snapped = jump; layer.classList.toggle('snap', jump); }
    const stopName = stopTag.update(progress, camera, env.position, W0, H0, !!rw, copyRect);
    tags.update(camera, W0, H0, !!rw, stopName, copyRect, stopTag.rect);
    navScrim.update(progress);
    // the arrival cue: once the envelope has landed and while the flight has not started
    const wantCue = !rw && progress < 0.006 && target < 0.002 && (FROZEN || time > 1.7);
    if (wantCue !== cueOn){ cueOn = wantCue; cue.classList.toggle('on', wantCue); }
    // the buttons come and go with "You said yes once." (beats.js), in the same frame
    controls.update(camera, W0, H0, !rw && progress >= YES[0] && progress < YES[1] ? 1 : 0);
    // the payoff and the close: every mark in the city keeps its colours for a while
    // (a little colour always: the tool marks along the way keep some of their own)
    keep += ((time < keepUntil ? 1 : KEEP_BASE) - keep) * Math.min(dt * 1.5, 1);
    runs.update(camera, W0, H0, time, copyRect, keep);
    post.render(scene, camera);
  }

  // the payoff (a real join, or its replay): a gold ripple from your desk and the whole city in its colours
  function payoff(){
    keepUntil = time + 7;
    // three streams run out from your desk down the hall, and the ripple goes out after them in gold
    tmpV.copy(desk.waiting.position);
    fan.fire(time, tmpV, 0, false);
    ripple.fire(time, { col: 0, row: 0, amp: 1.1, ink: 'gold', glow: 1.2 });
  }
  setupReview({
    fan: () => { scrollTo({ top: (MARK.fan - 0.035) * scrollMax(), behavior: 'auto' }); spring.set(MARK.fan - 0.035); lastP = MARK.fan - 0.035; forced = null; setTimeout(() => { scrollTo({ top: (MARK.fan + 0.03) * scrollMax(), behavior: 'smooth' }); }, 60); },
    rewind: () => { scrollTo({ top: MARK.desk * scrollMax(), behavior: 'auto' }); spring.set(MARK.desk); progress = MARK.desk; desk.decide('approve', time); rewind.start(time, MARK.desk); },
    payoff: () => { scrollTo({ top: scrollMax(), behavior: 'auto' }); spring.set(1); payoff(); },
    onJoined: payoff,
  });

  // the loop: one frame request at a time, paused when hidden; DPR steps down when frames run slow
  let last = performance.now(), raf = 0, readyFrames = 0, hiddenDoc = document.hidden;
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
    const run = !hiddenDoc && !settled();
    if (run && !raf){ win.length = 0; last = performance.now(); raf = requestAnimationFrame(loop); }
    else if (!run && raf){ cancelAnimationFrame(raf); raf = 0; }
  }
  // reduced motion: one strong still per stage, redrawn only when the scroll or the size changes
  function idle(){
    const kick = () => requestAnimationFrame(() => frame(0));
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', () => { resize(); kick(); });
  }
  document.addEventListener('visibilitychange', () => { hiddenDoc = document.hidden; sync(); });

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
    // for capture scripts: advance the scene clock (and everything on it) by dt seconds in n steps
    advance(dt, n = 1){ for (let i = 0; i < n; i++){ time += dt / n; frame(dt / n); } },
    fan(){ fan.fire(time, env.position, envS()); },
    approve(){ desk.decide('approve', time); rewind.start(time, progress); },
    payoff,
    get time(){ return time; },
    get progress(){ return progress; },
    camera, scene, renderer,
    info: { desks: world.deskCount, sheets: world.sheetCount },
  };
  Promise.all([document.fonts.ready, markAtlas.ready]).then(warm).then(sync);
}
