// Night shift: the page's one loop. Reads the scroll (four [data-act] sections), asks clock.js for the story at that
// point, drives the scene and the text over it. ?still=1 or reduced motion: one still frame per stage, redrawn on scroll.
// ?y=<px> scrolls there on load (for captures).
import { createScene } from '../scene/main.js';
import { storyAt, LIFT } from '../scene/clock.js';
import { initWaitlists } from '/kit/js/waitlist.js';
import { setupHero } from './hero.js';
import { setupWall, FLARE } from './wall.js';
import { setupSheets } from './sheets.js';
import { setupLights } from './lights.js';
import { setupClose } from './close.js';
import { setupReview } from './review.js';
import { nightAt } from './wipe.js';

const q = new URLSearchParams(location.search);
const STILL = q.get('still') === '1';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FROZEN = STILL || REDUCED;
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

initWaitlists();

const canvas = document.getElementById('scene');
let scene = null;
try { scene = createScene(canvas, { frozen: FROZEN }); } catch {
  document.documentElement.classList.add('no-webgl');
  const still = document.querySelector('.still');
  still.src = still.dataset.src;
  still.hidden = false;
  window.__ready = true;
}
if (scene) start();

function start(){
  const shared = scene.shared;
  let time = FROZEN ? 14 : 0;
  const getTime = () => time;
  const hero = setupHero(document.getElementById('gohome'), FROZEN);
  const stage = document.querySelector('.night-stage');
  const wall = setupWall(stage);
  const sheets = setupSheets(document.getElementById('sheets'), scene, getTime);
  const lightsStage = document.querySelector('.lights-stage');
  const lights = setupLights(lightsStage, shared, getTime, FROZEN);
  const close = setupClose(document.getElementById('close-waitlist'), getTime);
  // the reviewer's strip (bottom left) exists only with ?review=1
  if (q.get('review') === '1') setupReview(() => {
    document.getElementById('join').scrollIntoView({ behavior: FROZEN ? 'auto' : 'smooth', block: 'center' });
    setTimeout(close.play, FROZEN ? 0 : 700);
  });
  const nav = document.getElementById('nav');
  const heroCopy = document.querySelector('.hero-copy');
  const heroH1 = heroCopy.querySelector('h1');
  const lightsTitle = lightsStage.querySelector('h2');
  const closePanel = document.querySelector('.close-panel');

  // the acts: where each starts and how tall it is, measured on load and resize
  const acts = [...document.querySelectorAll('[data-act]')].map((el) => ({ el, top: 0, h: 0, p: 0 }));
  let vh = innerHeight;
  function measure(){
    vh = innerHeight;
    for (const a of acts){ a.top = a.el.getBoundingClientRect().top + scrollY; a.h = a.el.offsetHeight; }
  }
  measure();
  addEventListener('resize', measure);
  function progress(){
    const y = scrollY;
    acts[0].p = clamp01(y / acts[0].h);
    for (const i of [1, 2]){ const a = acts[i]; a.p = y <= a.top ? 0 : clamp01((y - a.top) / Math.max(a.h - vh, 1)); }
    acts[3].p = clamp01((y + vh - acts[3].top) / vh);
  }
  if (q.has('y')) requestAnimationFrame(() => scrollTo(0, parseFloat(q.get('y'))));

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener('pointermove', (e) => { pointer.tx = e.clientX / innerWidth * 2 - 1; pointer.ty = -(e.clientY / innerHeight * 2 - 1); }, { passive: true });

  const clear = { rect: null, amt: 0 };
  let lastHero = '', lastScrim = null;
  const navParts = [...nav.querySelectorAll('.logo, .links a, .home-menu, .signin')].map((el) => ({ el, x: 0.5, paper: null }));
  const placeNav = () => navParts.forEach((p) => { const r = p.el.getBoundingClientRect(); p.x = (r.left + r.width / 2) / innerWidth; });
  placeNav();
  addEventListener('resize', placeNav);
  function frame(dt){
    progress();
    hero.update(dt, time);
    const phone = innerWidth / innerHeight < 0.9;
    const S = storyAt(acts, hero.state, phone);
    // night, the sweep, your lamp, the city
    shared.uNightAB.value.set(S.nightA, S.nightB);
    shared.uWipeR.value = S.wipe < 0 ? -1 : S.wipe * scene.wipeMax();
    shared.uOwnLamp.value = S.ownLamp;
    const lit = lights.update(time, S.lights);
    shared.uCity.value = (S.city + (S.act === 0 ? 0.6 * hero.state.cityLift : 0)) * (S.act >= 2 ? lit : 1);
    const cw = (S.act === 0 && hero.state.wave[0] >= 0) ? hero.state.wave : close.wave(time);
    if (cw) shared.uCityWave.value.set(cw[0], cw[1]); else shared.uCityWave.value.set(-1, 0);
    if (cw && cw[2]) shared.uCity.value += 0.9 * cw[2];
    shared.uFlare.value.set(FLARE.col, FLARE.row, S.flare[0], S.flare[1]);
    shared.uCone.value = S.act === 0 ? 1 - clamp01(acts[0].p * 2) : 0;   // the vault clears with the headline
    shared.uTint.value = 0.05;
    shared.uSkyPh.value = S.sky;
    shared.uWallNear.value.set(S.wallNear, S.wallFlat);
    shared.uReveal.value = FROZEN || time > 2.4 ? 1e4 : 3 + 900 * Math.pow(time / 2.4, 2.6);
    const hc = S.heroCopy.toFixed(2);
    if (hc !== lastHero){ lastHero = hc; heroCopy.style.opacity = hc; heroCopy.style.visibility = S.heroCopy > 0.01 ? 'visible' : 'hidden'; heroCopy.style.transform = `translateY(${(-(1 - S.heroCopy) * 36).toFixed(1)}px)`; }
    // the clearing behind whichever text leads
    clear.hold = S.act === 1 && S.wall > 0.01 ? wall.holdRect() : null;   // a sweep never crosses the wall's copy (main.js)
    if (clear.hold && phone){ const n = nav.getBoundingClientRect(); Object.assign(clear.hold, { top: 0, left: Math.min(clear.hold.left, n.left), right: Math.max(clear.hold.right, n.right) }); }   // on a phone the header sits on the copy: they turn together
    if (S.act === 0 && S.wall <= S.heroCopy){ clear.rect = heroH1.getBoundingClientRect(); clear.amt = 0.85 * S.heroCopy; }
    else if (S.act <= 1 || (S.act === 2 && S.wall > 0.01)){ clear.rect = wall.clearRect(); clear.amt = 0.85 * S.wall; }   // the 7:00 wall's clearing leaves with it
    else if (S.act === 2){ clear.rect = lightsTitle.getBoundingClientRect(); clear.amt = clamp01((acts[2].p - LIFT[1] + 0.07) / 0.07); }   // dark before the words arrive
    else { clear.rect = closePanel.getBoundingClientRect(); clear.amt = 0.6; }
    pointer.x += (pointer.tx - pointer.x) * Math.min(dt * 3, 1);
    pointer.y += (pointer.ty - pointer.y) * Math.min(dt * 3, 1);
    scene.frame({ pose: S.pose, pointer, time, dt: FROZEN ? 0 : dt, clear, still: FROZEN, boost: S.boost });
    // the text over the canvas
    hero.place(scene, S.gohome, S.lever, S.act === 1 ? clamp01(S.f / 0.06) : 0);
    wall.update(S, scene);
    sheets.update(S.sheets);
    // the header reads in ink on paper, in cream at night
    // (each part by the colour under its own middle, so a sweep crossing the header turns it part by part)
    const R = shared.uRes.value, c = shared.uWipeC.value;
    const hr = shared.uHoldRect.value, hold = { t: shared.uHold.value, rect: [hr.x, hr.y, hr.z, hr.w] };
    const nightUnder = (x) => nightAt(R.x * x, R.y * 0.95, c.x, c.y, shared.uWipeR.value, S.nightA, S.nightB, R.y, hold) >= 0.5;
    let allNight = nightUnder(0) && nightUnder(1);
    for (const part of navParts){
      const paper = !nightUnder(part.x);
      if (paper) allNight = false;
      if (paper !== part.paper){ part.paper = paper; part.el.classList.toggle('on-paper', paper); }
    }
    // its solid night backing whenever the whole header is over the night (the scene's lines and lamps never read
    // through it) and whenever page content is under it (the hero's copy leaving, the close and the footer)
    const scrim = allNight || S.act === 3 || (S.heroCopy > 0.01 && heroH1.getBoundingClientRect().top < nav.getBoundingClientRect().bottom + 30);
    if (scrim !== lastScrim){ lastScrim = scrim; nav.classList.toggle('scrim', scrim); }
  }

  let last = performance.now(), raf = 0, frames = 0;
  function loop(now){
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (!FROZEN) time += dt;
    frame(dt);
    if (++frames === (FROZEN ? 1 : 2)){ document.documentElement.classList.add('scene-on'); window.__ready = true; }
    if (!FROZEN && !document.hidden) raf = requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !raf && !FROZEN){ last = performance.now(); raf = requestAnimationFrame(loop); } });
  if (FROZEN){
    // one still frame per stage: redrawn when the scroll or the size changes, and after a control is used
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
    addEventListener('scroll', kick, { passive: true });
    addEventListener('resize', kick);
    addEventListener('click', () => setTimeout(kick, 30));
  }
  window.__scene = {
    scene, frame: () => frame(0), acts, progress,
    probe: () => ({ dpr: scene.dpr, act: storyAt(acts, hero.state, false).act }),
  };
  scene.ready.then(() => { scene.warm(); last = performance.now(); raf = requestAnimationFrame(loop); });
}
