// The page's one scroll loop for the room and the furniture: whether the room needs drawing at all, what the paper
// clears itself behind in the hero, and how much of the list has come off. No scroll hijack: positions are read.
import { ROOM } from '../home/state.js';

const clamp = (x, a = 0, b = 1) => Math.min(Math.max(x, a), b);

export function setupScroll({ onList, hero: heroApi }){
  const $ = (id) => document.getElementById(id);
  const hero = $('hero'), runs = $('runs'), tabs = $('tabs'), close = $('join'), copy = $('hero-copy');
  const swWrap = $('switch-wrap');
  const heroEls = [copy.querySelector('h1'), copy.querySelector('.sub'), copy.querySelector('.actions')];
  const scrim = document.querySelector('.nav-scrim'), root = document.documentElement;
  const union = (els) => {
    let l = 1e9, t = 1e9, r = -1e9, b = -1e9;
    for (const e of els){ const q = e.getBoundingClientRect(); l = Math.min(l, q.left); t = Math.min(t, q.top); r = Math.max(r, q.right); b = Math.max(b, q.bottom); }
    return { left: l, top: t, right: r, bottom: b };
  };
  let blank = null, sc = '';
  ROOM.p = 0;
  function frame(){
    const vh = innerHeight;
    const isBlank = ROOM.reveal <= 0;
    if (isBlank !== blank){ blank = isBlank; root.classList.toggle('room-blank', isBlank); }
    const so = clamp(scrollY / 260).toFixed(2);
    if (so !== sc){ sc = so; scrim.style.opacity = so; }
    const hr = hero.getBoundingClientRect(), rr = runs.getBoundingClientRect(), tr = tabs.getBoundingClientRect(), cr = close.getBoundingClientRect();
    const heroOn = hr.bottom > 0;
    // the story below needs its desks: a visitor who scrolls on without touching the switch has the list put down for them
    if (hr.bottom < vh * 0.62) heroApi.leave(hr.bottom <= 0);
    ROOM.live = heroOn && ROOM.reveal > 0;
    // the hero's words and switch leave (in time, never half-faded) once it has scrolled a quarter away
    hero.classList.toggle('left', scrollY > vh * 0.26);
    // the hero's clearing: bare paper above the switch's caption, the desks inked in below it
    if (heroOn && ROOM.reveal > 0){ const from = swWrap.getBoundingClientRect().bottom - hr.top + 10; ROOM.sky = { from, to: from + vh * (vh > 700 ? 0.17 : 0.12) }; } else ROOM.sky = null;
    ROOM.clear = heroOn && ROOM.reveal >= 1 ? union(heroEls) : null;
    ROOM.clearAmt = 0.92; ROOM.clearLift = 0.95;
    // how much of the list has come off: the tabs close half of it, the floor the rest but one, the close the last
    const t = clamp(-rr.top / Math.max(rr.height - vh, 1));
    let removed = 0;
    if (tr.top < vh) removed = 0.5 * clamp((-tr.top) / Math.max(tr.height - vh, 1));
    if (rr.top < vh) removed = 0.5 + 0.5 * clamp(t / 0.4) * 0.999;
    if (cr.top < vh * 0.6) removed = 1;
    onList(removed, tr.top < vh * 0.6 && cr.top > vh * 0.5);
    requestAnimationFrame(frame);
  }
  frame();
}
