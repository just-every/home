// The hero world: renderer, loop and capture contract (?still=1, reduced motion, window.__scene, window.__ready).
// One canvas, fixed behind the page: the hero draws the hall; "It never stops drawing" shows it again (never.js).
import * as THREE from 'three';
import { H, layoutHall, setDistrictTool, pastelOf } from './hall.js';
import { buildStrokes } from './strokes.js';
import { buildSolids } from './solids.js';
import { buildFarField, FAR_HANDOVER } from './farfield.js';
import { buildMidField } from './midfield.js';
import { buildStamps } from './stamps.js';
import { buildMarkAtlas } from './marks.js';
import { makeClock } from './clock.js';
import { poseCamera, AXES, toPx, focalOf } from './camera.js';
import { makePen } from './pen.js';
import { setupDirector } from './director.js';
import { pickDistricts } from './pick.js';

const q = new URLSearchParams(location.search);
const STILL = q.get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('scene');
const NARROW = innerWidth < 760;

function fail(err){
  console.error(err);
  document.documentElement.classList.add('no-webgl');
  const still = document.querySelector('.scene-still');
  still.addEventListener('load', () => { window.__ready = true; }, { once: true });
  still.src = still.dataset.src;
}

let renderer = null;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!renderer.getContext() || !renderer.capabilities.isWebGL2) throw new Error('WebGL2 is not available');
} catch (e){ renderer = null; fail(e); }
if (renderer) start();

function start(){
  renderer.setClearColor(0xf2ecdf, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1.6, 0.3, 20000);
  const ndx = NARROW ? 11 : 17, ndz = NARROW ? 11 : 17;
  const hall = layoutHall(ndx, ndz);

  let W0 = innerWidth, H0 = innerHeight;
  const hero = document.getElementById('hero');
  const horizonOf = () => {
    const words = hero.querySelector('.hero-words').getBoundingClientRect();
    return Math.min(Math.max((words.bottom + scrollY + (NARROW ? 26 : 40)) / H0, 0.46), 0.74);
  };
  // the phone's tall frame looks steeply down: the eye stands a few metres back from the hall's near corner, so the
  // nearest desks stand whole above the bottom edge instead of poking in as corners and wedges
  const BACK = NARROW ? 4.2 : 0;
  const base = new THREE.Vector3(-AXES.fwd.x * BACK, H.EYE, -AXES.fwd.z * BACK);
  const eye = base.clone();
  poseCamera(camera, W0, H0, horizonOf(), eye);
  // the first district and the chips' three districts, chosen where they stand on this screen
  const picks = pickDistricts(hall, camera, W0, H0, NARROW);

  const clock = makeClock(hall, picks.origin);
  const uniforms = {
    uState: { value: clock.texture }, uRes: { value: new THREE.Vector2(1, 1) }, uHorizonY: { value: 0 },
    uRight: { value: AXES.right }, uFwd: { value: AXES.fwd },
    uFocus: { value: -1 }, uFocusK: { value: 0 },   // a chip's district, and how far the rest of the hall has stepped back
    uNear: { value: 20 }, uFall: { value: 22 },     // the aerial fade: where it begins and how fast it falls
    uFrameK: { value: 1 },
    uFar: { value: new THREE.Vector2(FAR_HANDOVER[0], FAR_HANDOVER[1]) },   // where the full desks give way to the middle distance
    uMid: { value: new THREE.Vector2(400, 460) },   // where the middle distance's desks give way to the far field (midfield.js)
  };
  let focusTo = 0;
  const frames = picks.chips.map((district, k) => ({ district, slot: clock.slots.frames[k] }));
  const strokes = buildStrokes(scene, hall, { ...clock.slots, frames, uniforms }, ndx, ndz);
  const solids = buildSolids(scene, hall, uniforms);
  const far = buildFarField(scene, hall, uniforms);
  const mid = buildMidField(scene, hall, uniforms, { focal: focalOf(W0, H0), narrow: NARROW });
  const atlas = buildMarkAtlas();
  const stamps = buildStamps(scene, hall, uniforms, atlas);
  // a request hands a district to one tool: every desk in it takes that tool's mark and its colour a step stronger
  // than the hall's pastels, and the rest of the hall steps back so the district is plain
  const hsl = {}, strong = new THREE.Color();
  const retool = (di, slug) => {
    setDistrictTool(hall, di, slug);
    strong.set(pastelOf(slug)).getHSL(hsl);
    strong.setHSL(hsl.h, Math.min(1, hsl.s * 1.08 + 0.06), hsl.l - 0.085);
    solids.retint(hall.districts[di].desks, '#' + strong.getHexString());
    stamps.remark(hall.districts[di].desks);
    uniforms.uFocus.value = di; focusTo = 1;
  };

  const pen = makePen(document.getElementById('pen-layer'));
  const dir = setupDirector({ hall, clock, camera, pen, picks, hero, retool, still: STILL });

  let dpr = Math.min(devicePixelRatio || 1, 2);
  let hy = horizonOf();
  function resize(force){
    const w = innerWidth, h = innerHeight;
    if (!force && w === W0 && h === H0 && renderer.getPixelRatio() === dpr) return;
    W0 = w; H0 = h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    uniforms.uRes.value.set(w * dpr, h * dpr);
    hy = horizonOf();
  }
  addEventListener('resize', () => resize(false));
  resize(true);

  let time = 0, frameNo = 0;
  function frame(dt){
    const view = dir.update(time, dt, W0, H0);
    eye.set(base.x + view.x, base.y + view.y, base.z + view.z);
    let horizon = hy - view.lift + view.shift / H0;
    // the never-stops hall, going out, keeps its horizon below the header
    if (view.floor) horizon = Math.max(horizon, view.floor);
    poseCamera(camera, W0, H0, horizon, eye);
    // the horizon line is drawn in screen space at the horizon's height
    uniforms.uHorizonY.value = 1 - 2 * horizon;
    if (!STILL) clock.update(time, dt);
    // the never-stops view shows the whole company in colour and from high up: no chip focus, a longer reach
    const fk = uniforms.uFocusK, ft = view.never ? 0 : focusTo;
    fk.value = STILL ? ft : fk.value + (ft - fk.value) * (1 - Math.exp(-dt * 5));
    uniforms.uFrameK.value = view.never ? 0 : 1;
    uniforms.uNear.value = 20 + 1.7 * view.y; uniforms.uFall.value = 22 + 1.3 * view.y;
    far.update(camera, time, view.never ? 1 : 0.45, focalOf(W0, H0));
    mid.update(time);
    renderer.render(scene, camera);
    dir.after(W0, H0);
  }

  // the loop runs while the canvas is on view (the hero, or the never-stops section), and stops otherwise
  let last = performance.now(), raf = 0, visible = true, hidden = document.hidden;
  const win = [];
  function govern(dt){
    win.push(dt);
    if (win.length < 90) return;
    const med = win.sort((a, b) => a - b)[45];
    win.length = 0;
    if (med > 0.022 && dpr > 1){ dpr = Math.max(1, dpr - 0.25); resize(true); }
  }
  function loop(now){
    raf = 0;
    // a frame stamp can fall a moment before the loop was started: never let time run backwards
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
    last = now;
    time += dt;
    resize(false);
    frame(dt);
    govern(dt);
    if (++frameNo === 2){ document.documentElement.classList.add('scene-on'); window.__ready = true; }
    raf = requestAnimationFrame(loop);
  }
  function sync(){
    const run = visible && !hidden && !STILL;
    if (run && !raf){ last = performance.now(); raf = requestAnimationFrame(loop); }
    else if (!run && raf){ cancelAnimationFrame(raf); raf = 0; }
  }
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; sync(); });
  dir.onVisible((v) => { visible = v; sync(); });

  window.__scene = {
    camera, scene, renderer, clock, hall, picks,
    info: { desks: hall.desks.length, strokes: strokes.count, middle: mid.count },
    // capture: jump the clock to t seconds (the opening is replayed from bare paper up to t)
    seek(t){ dir.seek(t); time = 0; const step = 1 / 60; while (time < t){ time += step; dir.update(time, step, W0, H0); clock.update(time, step); } frame(0); },
    render(){ frame(0); },
    replay(){ if (STILL) return; clock.reset(); dir.reset(); focusTo = 0; uniforms.uFocusK.value = 0; uniforms.uFocus.value = -1; time = 0; scrollTo({ top: 0, behavior: 'instant' }); },
    toPx: (p) => toPx(camera, p, W0, H0),
  };

  Promise.all([document.fonts.ready, atlas.ready]).then(() => {
    resize(true);
    if (STILL){
      clock.finish();
      dir.seek(99);
      time = 99;
      frame(0);
      const redraw = () => { resize(false); frame(0); };
      addEventListener('resize', redraw);
      addEventListener('scroll', redraw, { passive: true });
      document.documentElement.classList.add('scene-on');
      window.__ready = true;
      dir.onStill(redraw);
      return;
    }
    renderer.compile(scene, camera);
    sync();
  });
}
