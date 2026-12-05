// The fold: one sheet of paper on the page that unfolds with the scroll into a pop-up company, folds back down to one
// question, and leaves as a paper plane. This file wires the parts together and runs the frame.
import { createStage, placeCamera } from './stage.js';
import { loadArt } from './marks.js';
import { sheetTexture, lidTexture } from './prints.js';
import { buildSheet } from './sheet.js';
import { buildLids } from './lids.js';
import { buildCity } from './popups.js';
import { createScroll } from './scroll.js';
import { createKeep } from './keep.js';
import { createPointer } from './pointer.js';
import { foldOpen, lidOpen, riseOpen, cameraAt, holdCamera, burstCamera, mixKeys, followAt, setPortrait, BURST_T } from './story.js';
import { Spring, lerp, smooth } from './spring.js';
import { createArrival } from './arrival.js';
import { ORDERS } from './layout.js';
import { createMoments } from './moments.js';
import { createOverlays } from './overlays.js';
import { createWork } from './work.js';
import { createLetter } from './letter.js';
import { createClearance } from './clearance.js';
import { createHold } from './hold.js';

const params = new URLSearchParams(location.search);
// the Review pill is a reviewer's aid: it ships hidden, and ?review=1 shows it
if (params.get('review') === '1') document.documentElement.classList.add('show-review');
const STILL = params.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('scene');

function webgl() {
  try { return Boolean(document.createElement('canvas').getContext('webgl2')); } catch { return false; }
}

async function boot() {
  const stage = createStage(canvas);
  const { scene, camera, renderer } = stage;
  const art = await loadArt();
  const sheetTex = sheetTexture(art);
  const sheet = buildSheet(sheetTex);
  scene.add(sheet.group);
  const lids = buildLids(sheet, lidTexture(art));
  const city = buildCity(sheet, stage.state.lite);
  scene.add(city.mesh);
  const work = createWork(sheet, lids, stage.state.lite);
  scene.add(work.mesh);
  const scroll = createScroll([...document.querySelectorAll('[data-beat]')], document.querySelector('.keep'));
  const keep = createKeep(STILL);
  window.__yAt = scroll.yAt;   // the scroll position of a story time (the review captures use it)
  const go = (t) => scrollTo({ top: scroll.yAt(t), behavior: 'auto' });
  const letter = createLetter({ scene, camera, sheet, sheetCanvas: sheetTex.image, still: STILL, go });
  const moments = createMoments({ still: STILL, go });
  const arrival = createArrival(STILL);
  let tNow = 0, held = STILL ? 1 : 0, tv = -1;

  const pointer = createPointer(canvas, camera, {
    lidMeshes: lids.meshes,
    active: () => tNow > 2.2 && tNow < 3,
    onLidClick: (i) => { lids.lids[i].user = !lids.lids[i].user; },
  });
  const overlays = createOverlays({ sheet, camera, stage, moments, still: STILL });
  document.querySelectorAll('[data-replay]').forEach((b) => b.addEventListener('click', () => {
    const what = b.dataset.replay;
    if (what === 'plane') letter.fly(true);
    else moments.play(what);
  }));

  const portrait = () => setPortrait(stage.state.w / stage.state.h < 0.8);
  portrait();
  addEventListener('resize', () => { stage.resize(); portrait(); scroll.measure(); });
  addEventListener('load', () => scroll.measure());

  const drop = new Spring(0, { omega: 9, zeta: 0.32, lo: 0, bounce: 0.32 });
  // (a replay starts from the folded sheet, whatever stood a moment ago)
  moments.onArrival(() => {
    drop.x = 1.1; drop.v = 0; arrival.start();
    for (const h of sheet.hinges) { h.spring.x = Math.PI; h.spring.v = 0; }
    for (const l of lids.lids) { l.spring.x = 0; l.spring.v = 0; }
    for (const it of city.items) { it.spring.x = 0; it.spring.v = 0; }
  });
  const lidDelay = lids.lids.map((l) => {
    const it = city.items.find((x) => x.lid === l.i);
    return it ? it.delay : 0;
  });

  // one line at a time: a beat's words show while its picture plays, and never overlap the next beat's
  const beatEls = [...document.querySelectorAll('[data-beat]')];
  const wordEls = beatEls.map((el) => el.querySelector('.hero-copy, .cap'));
  // the bottom of the headline on screen now (px), which no paper may cross; 0 when no beat's words are up
  function band() {
    for (let i = 0; i < wordEls.length; i++) {
      if (!wordEls[i] || beatEls[i].classList.contains('is-off')) continue;
      const r = wordEls[i].getBoundingClientRect();
      if (r.bottom > 0 && r.top < innerHeight) return r.bottom;
    }
    return 0;
  }
  const clearance = createClearance(sheet, camera);
  const hold = createHold(camera, letter.foldAt);
  const keepEl = document.querySelector('.keep');
  function words(t) {
    // (the one question stays up until "what stays yours" comes in at the foot of the window, so the two lines never
    // share a screen)
    const keepNear = keepEl.getBoundingClientRect().top < innerHeight - 40;
    beatEls.forEach((el, i) => {
      const on = i === 0 ? t < 0.85 : i === 5 ? true : i === 4 ? t > 3.97 && !keepNear : t > i - 0.03 && t < i + 0.95;
      el.classList.toggle('is-off', !on);
    });
  }

  let last = performance.now(), first = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const tRaw = scroll.t();
    // the story the paper and the camera play runs a moment behind the scroll, so a jump (scrollbar, Page Down, an
    // anchor) plays the story through quickly instead of landing the camera on paper that has not caught up
    tv = STILL || tv < 0 ? tRaw : tv + (tRaw - tv) * (1 - Math.exp(-dt * 5));
    const t = tv;
    const b = moments.burst(now);
    const base = Math.max(t, arrival.step(dt, sheet.flatness() > 0.985));
    tNow = base;
    // the yes stands the whole company up (as it stands in "Change any of it."), then folds it down the way it came
    const ts = lerp(base, BURST_T, b);         // the state the paper is chasing
    pointer.step(dt);

    // the paper keeps its own order: nothing stands until the sheet is flat, and the sheet does not fold while anything stands
    const standing = Math.max(city.standing(), ...lids.lids.map((l) => l.spring.x / (Math.PI / 2)));
    let open = foldOpen(ts, letter.caught());
    if (standing > 0.05) open = open.map(() => 1);
    // and it folds in its order however fast the story runs (a fast scroll, a jump, the yes folding back): a fold
    // waits until the one that closes before it is nearly shut, so the panels always stack the same way
    for (let k = ORDERS - 2; k >= 0; k--) open[k] = Math.max(open[k], smooth(0.2, 0.5, sheet.widest(k + 1)));
    sheet.setTargets(open, 1 - letter.caught());
    sheet.step(dt, STILL);
    overlays.creases(t, dt);
    drop.target = 0;
    sheet.group.position.y = STILL ? 0 : drop.step(dt);
    sheet.group.updateMatrixWorld(true);

    const flat = sheet.flatness() > 0.985;
    // (a hover counts only inside "Under every fold": a pointer left resting on a card while the wheel scrolls on must
    // not hold it up, or the sheet could never fold)
    const hovering = tNow > 2.2 && tNow < 3;
    for (const l of lids.lids) l.hover = hovering && pointer.state.overLid === l.i ? 1 : 0;
    lids.update(dt, (l) => (flat ? lidOpen(ts, l, lidDelay[l.i]) : 0), STILL);
    city.update(dt, (it) => (it.lid >= 0 ? lids.angle(it.lid) : flat ? riseOpen(ts, it.delay) * Math.PI / 2 : 0), STILL);
    work.update(dt, now, STILL);

    // in the collapse the camera goes only as far as the paper has really folded, so a jump into it never frames the
    // folded sheet's close-up around a company still standing flat
    const tc = base > 4.2 && base < 5.05 && letter.caught() === 0 ? 4.2 + (base - 4.2) * (1 - sheet.openness()) : base;
    let key = cameraAt(tc);
    const fw = followAt(tc);
    if (fw > 0) {
      const c = sheet.centre();
      key.at[0] = lerp(key.at[0], c.x, fw); key.at[2] = lerp(key.at[2], c.z, fw);
    }
    // while the arrival holds the company up, the camera runs on the scroll; it glides back when the scroll takes over
    // (on arrival it pulls back from the folded sheet as fast as the paper actually opens)
    const heldTo = smooth(0, 0.45, base - t);
    held = STILL || heldTo > held ? heldTo : held + (heldTo - held) * (1 - Math.exp(-dt * 3.2));
    if (held > 0.001) key = mixKeys(key, mixKeys(cameraAt(0), holdCamera(t), smooth(0.05, 0.85, sheet.openness())), held);
    // after a yes the camera rises to the whole company and comes back down only as fast as the paper really folds
    const bw = moments.bursting() ? Math.max(b, smooth(0.03, 0.5, sheet.widest())) : 0;
    // (once it lets go the camera stands back to the collapse's own frame, so the folds rising toward it stay in view)
    if (bw > 0) key = mixKeys(key, mixKeys(burstCamera(), cameraAt(4.35), moments.released(now)), smooth(0, 1, bw));
    const pose = [STILL ? 0 : pointer.state.sx, STILL ? 0 : pointer.state.sy, stage.state.w, stage.state.h];
    key = hold.ride(key, pose);
    key = clearance.fit(key, band(), sheet.flatness() < 0.995 && letter.caught() === 0, STILL ? 1 : dt, pose);
    placeCamera(camera, key, ...pose);
    stage.aim(key.at);
    letter.update(tRaw, dt, now);
    renderer.render(scene, camera);
    overlays.update(tRaw, standing);
    words(tRaw);
    keep.update();
    if (first) { first = false; document.documentElement.classList.add('scene-on'); window.__ready = true; moments.arrive(); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (webgl()) boot();
else { document.documentElement.classList.add('no-webgl'); window.__ready = true; }
