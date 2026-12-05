// The hero: a crowded screen and one switch. Throwing it lifts the pile away in streams of colour into the room
// under it, which prints in as they arrive; throwing it back brings the pile home. Replayable without end.
import { ROOM } from '../home/state.js';
import { buildCrowd, layoutCrowd } from './crowd.js';
import { planFlights, throwLength, poseAt, ease } from './flight.js';
import { makeStreams } from './streams.js';

const { clamp, smooth } = ease;
const CAPTIONS = { off: 'Throw the switch.', on: 'Pick the list back up.' };

export function setupHero({ instant, startThrown }){
  const hero = document.getElementById('hero');
  const copy = document.getElementById('hero-copy');
  const sw = document.getElementById('switch');
  const wrap = document.getElementById('switch-wrap');
  const cap = document.getElementById('sw-cap');
  const shock = document.getElementById('shock');
  const breath = document.getElementById('breath');
  const crowd = buildCrowd(document.getElementById('crowd-back'), document.getElementById('crowd-front'));
  const items = crowd.items;
  const streams = makeStreams(document.getElementById('streams'));
  const landed = new Set();
  let phase = startThrown ? 'calm' : 'crowded';   // crowded | throwing | calm | restoring
  let t0 = 0, raf = 0, W = 0, H = 0, travel = 0, visible = true, lastJit = 0, length = 2, frozen = null, breathed = false;

  const box = (a) => { const h = hero.getBoundingClientRect(); return { left: a.left - h.left, right: a.right - h.left, top: a.top - h.top, bottom: a.bottom - h.top }; };
  const rel = (e) => box(e.getBoundingClientRect());
  // the words themselves (their lines), not the block they sit in
  const words = (e) => { const r = document.createRange(); r.selectNodeContents(e); return box(r.getBoundingClientRect()); };
  // the boxes the pile keeps off, measured as the crowded screen has them whatever state the page is in
  function measure(){
    const was = hero.dataset.state, wasRel = hero.classList.contains('released');
    hero.classList.add('measure'); hero.dataset.state = 'crowded'; hero.classList.remove('released');
    const k = [words(copy.querySelector('h1')), words(copy.querySelector('.sub')), rel(copy.querySelector('.btn-primary')), rel(wrap), { left: 0, right: W, top: -200, bottom: document.querySelector('.nav').getBoundingClientRect().bottom + 4 }];
    const s = rel(sw);
    travel = sw.getBoundingClientRect().width * 0.36 - 10;
    // the calm switch hangs just under the button (the copy rises a little on a phone once the tab bar has gone)
    hero.style.setProperty('--calm-top', (k[2].bottom + (innerWidth < 760 ? -46 : 0) + Math.max(44, 3.1 * Math.min(innerWidth / 100, 14.4))).toFixed(0) + 'px');
    hero.dataset.state = was; hero.classList.toggle('released', wasRel); requestAnimationFrame(() => hero.classList.remove('measure'));
    // the tab strip runs just under the header's own items (wordmark, links, Menu, the waitlist button)
    const strip = Math.max(...[...document.querySelectorAll('.nav .logo, .nav .links a, .nav summary, .nav .signin')].filter((e) => e.getClientRects().length).map((e) => rel(e).bottom)) + 8;
    return { keep: k, strip, from: { x: (s.left + s.right) / 2, y: (s.top + s.bottom) / 2 } };
  }
  function layout(){
    W = hero.clientWidth; H = hero.clientHeight;
    const m = measure();
    layoutCrowd(crowd, W, H, m.keep, m.strip);
    planFlights(items, W, H, m.from);
    length = throwLength(items);
    streams.size();
    setKnob(phase === 'calm' || phase === 'throwing' ? travel : 0);
  }
  // released: the switch has gone home small under the button, so the room can print in beneath it
  function setState(st){ hero.dataset.state = st; hero.classList.toggle('released', st === 'calm'); }
  function settle(){ for (const it of items) if (!away(it)){ it.dx = it.dy = it.dr = 0; place(it, it.x, it.y, it.rot, 1, 1, 1); } }
  function setKnob(px){ sw.style.setProperty('--kf', (px / travel).toFixed(3)); }

  const away = (it) => it.late && !it.arrived;
  function place(it, x, y, rot, s, sx, o){
    it.el.style.transform = `translate(${(x - it.w / 2).toFixed(1)}px, ${(y - it.h / 2).toFixed(1)}px) rotate(${rot.toFixed(1)}deg) scale(${(s * sx).toFixed(3)}, ${s.toFixed(3)})`;
    if (it._o !== o){ it._o = o; it.el.style.opacity = o; }
  }
  // the pile's own unrest: every item re-rolls its offset a dozen times a second; harder just before it goes
  function jitter(now, strain){
    if (now - lastJit < 72) return;
    lastJit = now;
    for (const it of items){
      if (away(it)) continue;
      const a = it.jit * (1 + (strain ? strain(it) : 0));
      it.dx = (Math.random() - 0.5) * 2.4 * a; it.dy = (Math.random() - 0.5) * 2.4 * a; it.dr = (Math.random() - 0.5) * 1.3 * a;
      if (!it.flying) place(it, it.x + it.dx, it.y + it.dy, it.rot + it.dr, 1, 1, 1);
    }
  }

  function step(now){
    raf = 0;
    const T = frozen ?? (now - t0) / 1000, dt = 1 / 60;
    let moving = false;
    if (phase === 'throwing' || phase === 'restoring'){
      const back = phase === 'restoring';
      for (const it of items){
        if (away(it)) continue;
        const u = back ? 1 - clamp((T - it.delay * 0.3) / (it.dur * 0.6)) : clamp((T - it.delay) / it.dur);
        if (u > 0 && u < 1){
          it.flying = true; moving = true;
          const p = poseAt(it, u);
          place(it, p.x, p.y, p.rot, p.s, p.sx, p.o.toFixed(2));
          streams.track(it, p.x, p.y, p.s);
        } else if (u >= 1){
          if (!landed.has(it) && !back){ landed.add(it); streams.land(it); }
          if (it.flying || it._o !== '0'){ it.flying = true; it.el.style.opacity = it._o = '0'; }
        } else {
          if (back){ landed.add(it); it.flying = true; } else if (it.flying){ it.flying = false; landed.delete(it); }
          moving = moving || T < (back ? it.delay * 0.3 : it.delay) + 0.05;
        }
      }
      // the strain before leaving: an item not yet gone shakes harder the nearer its turn
      if (!back) jitter(now, (it) => it.flying ? 0 : 3.2 * smooth(clamp(T / Math.max(it.delay, 0.05))));
      ROOM.reveal = back ? 1 - smooth(clamp(T / 0.55)) : smooth(clamp((T - 0.16) / 1.3));
      ROOM.keep = back ? 1 - smooth(clamp(T / 0.4)) : smooth(clamp((T - 0.4) / 1.5));
      const k = Math.max(T - 0.16, 0);
      ROOM.lift = back ? 0 : 0.55 * Math.exp(-3.3 * k) * Math.cos(5.4 * k);
      crowd.bar.style.opacity = back ? smooth(clamp((T - 0.1) / 0.5)).toFixed(2) : (1 - smooth(clamp((T - 0.1) / 0.5))).toFixed(2);
      copy.style.transform = back ? '' : `scale(${(1 + 0.014 * Math.exp(-5 * T) * Math.cos(11 * T)).toFixed(4)})`;
      if (!back && !breathed && T > 0.62){ breathed = true; exhale(); }
      if (!back && T > 0.42) hero.classList.add('released');
      const live = streams.draw(dt, landed);
      const done = (T > (back ? length * 0.62 : length) + 0.15 && !live) || T > length + 2.5;
      if (done) finish(back);
    } else if (phase === 'crowded' && visible && !instant){
      arrivals(now);
    }
    if (frozen !== null) return;
    if ((phase === 'throwing' || phase === 'restoring') || (phase === 'crowded' && visible && !instant && items.some(away))) raf = requestAnimationFrame(step);
  }
  // the pile keeps growing while you look at it: every second or so one more lands on top, with a little bounce
  let nextAt = 0;
  function arrivals(now){
    if (!nextAt) nextAt = now + 1500;
    if (now < nextAt) return;
    const it = items.find(away);
    if (!it) return;
    nextAt = now + 750 + Math.random() * 700;
    it.arrived = true;
    place(it, it.x, it.y, it.rot, 1, 1, 1);
    const end = it.el.style.transform;
    const from = `translate(${(it.x - it.w / 2 + (it.x < W / 2 ? -60 : 60)).toFixed(1)}px, ${(it.y - it.h / 2 - 150).toFixed(1)}px) rotate(${(it.rot + (it.x < W / 2 ? -24 : 24)).toFixed(1)}deg) scale(1.18)`;
    it.el.animate([{ transform: from, opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: end + ' scale(.97)', offset: 0.72 }, { transform: end }],
      { duration: 640, easing: 'cubic-bezier(.35,.1,.3,1)' });
  }
  // the exhale: the moment the pile is gone the paper itself breathes out, a soft light from the switch
  function exhale(){
    if (instant) return;
    breath.getAnimations().forEach((a) => a.cancel());
    breath.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.25)' }, { opacity: 1, offset: 0.3 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.6)' }],
      { duration: 1700, easing: 'cubic-bezier(.2,.6,.3,1)' });
  }
  function finish(back){
    streams.reset();
    crowd.bar.style.opacity = back ? '' : '0';
    copy.style.transform = '';
    if (back){
      phase = 'crowded'; setState('crowded'); ROOM.reveal = 0; ROOM.lift = 0; ROOM.keep = 0;
      for (const it of items){ it.flying = false; it._o = null; }
      landed.clear(); settle();
    } else {
      phase = 'calm'; setState('calm'); ROOM.reveal = 1; ROOM.lift = 0; ROOM.keep = 1;
      for (const it of items){ it.el.style.opacity = '0'; it.arrived = true; }
    }
    announce();
  }
  function announce(){
    const on = phase === 'calm' || phase === 'throwing';
    sw.setAttribute('aria-checked', String(on));
    cap.textContent = on ? CAPTIONS.on : CAPTIONS.off;
  }
  function ping(){ if (instant) return; shock.classList.remove('go'); void shock.offsetWidth; shock.classList.add('go'); }
  function kick(){ if (!raf) raf = requestAnimationFrame(step); }

  // skip: the hero is already off the screen, so the same throw is simply already done
  function toThrown(skip){
    if (phase !== 'crowded') return;
    setKnob(travel);
    if (skip !== true){ sw.classList.add('slam'); setTimeout(() => sw.classList.remove('slam'), 140); ping(); }
    if (instant || skip === true){ phase = 'calm'; setState('calm'); ROOM.reveal = 1; ROOM.keep = 1; for (const it of items) it.arrived = true; announce(); return; }
    phase = 'throwing'; setState('throwing'); landed.clear(); streams.reset(); breathed = false;
    for (const it of items) it.el.getAnimations().forEach((a) => a.cancel());
    t0 = performance.now(); announce(); kick();
  }
  function toCrowded(){
    if (phase !== 'calm') return;
    setKnob(0);
    sw.classList.add('slam'); setTimeout(() => sw.classList.remove('slam'), 140); ping();
    if (instant){ phase = 'crowded'; setState('crowded'); ROOM.reveal = 0; ROOM.keep = 0; crowd.bar.style.opacity = ''; for (const it of items){ it.flying = false; it._o = null; place(it, it.x, it.y, it.rot, 1, 1, 1); } announce(); return; }
    phase = 'restoring'; setState('throwing'); landed.clear(); streams.reset();
    for (const it of items){ it.flying = true; it._o = '0'; it.el.style.opacity = '0'; }
    t0 = performance.now(); announce(); kick();
  }
  const toggle = () => (phase === 'crowded' ? toThrown() : phase === 'calm' ? toCrowded() : 0);

  // the switch: a click or key throws it; a drag across it too, and let go short of the end it springs back
  let down = null;
  sw.addEventListener('pointerdown', (e) => { down = { x: e.clientX, moved: false, base: phase === 'crowded' ? 0 : travel }; sw.setPointerCapture(e.pointerId); });
  sw.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) > 7) down.moved = true;
    if (down.moved && phase === 'crowded'){ sw.classList.add('drag'); setKnob(clamp(down.base + dx, 0, travel)); down.at = clamp(down.base + dx, 0, travel); }
  });
  const release = () => {
    if (!down) return;
    const d = down; down = null; sw.classList.remove('drag');
    if (!d.moved) { toggle(); return; }
    if (phase === 'crowded'){ if ((d.at || 0) > travel * 0.5) toThrown(); else setKnob(0); }
    else toggle();
  };
  sw.addEventListener('pointerup', release);
  sw.addEventListener('pointercancel', () => { down = null; sw.classList.remove('drag'); setKnob(phase === 'crowded' ? 0 : travel); });
  sw.addEventListener('click', (e) => { if (e.detail === 0) toggle(); });

  addEventListener('resize', () => { if (phase === 'crowded' || phase === 'calm'){ layout(); if (phase === 'crowded') settle(); } });
  new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting; if (visible) kick(); }).observe(hero);

  setState(phase);
  if (instant || startThrown) for (const it of items) it.arrived = true;
  layout();
  for (const it of items){ it.flying = false; place(it, it.x, it.y, it.rot, 1, 1, startThrown || away(it) ? 0 : 1); }
  if (startThrown){ for (const it of items) it.el.style.opacity = '0'; crowd.bar.style.opacity = '0'; }
  ROOM.reveal = startThrown ? 1 : 0; ROOM.keep = startThrown ? 1 : 0;
  announce();
  if (phase === 'crowded') kick();
  const api = {
    get phase(){ return phase; },
    throwIt: toThrown, restore: toCrowded,
    // scrolling past the hero puts the list down: played as the hero leaves, or done at once if it has already gone
    leave(gone){ if (phase === 'crowded') toThrown(gone); },
    // the review strip: from either state, play the throw again from the start
    replay(){ if (phase === 'calm'){ const was = instant; instant = true; toCrowded(); instant = was; } setTimeout(toThrown, 120); },
    // a still mid-throw for the capture scripts: freeze the clock at T seconds into the throw
    scrub(T){ if (T === null){ frozen = null; return; } if (phase === 'crowded'){ phase = 'throwing'; setState('throwing'); streams.reset(); landed.clear(); for (const it of items) it.flying = false; } frozen = T; step(performance.now()); },
  };
  window.__hero = api;
  return api;
}
