// The words over the move: the landing copy, the scale it has reached (a ruler down the right edge, one stop per
// power of the picture), and the reveal line, up as the sheet settles on your desk. Also tells the engraving where the copy is, so it clears paper there.
// Every heading is either readable or gone: which ones are up is decided by position alone, and each then fades in or
// out over a fixed short time, so no scroll position (a jump included) leaves a half-strength one. A heading is up only
// while both the scroll position and the scene (which follows it on a spring) are inside its stretch: so one the scene
// merely passes through on its way after a jump is never drawn, and one that waits for the ring to settle waits.
import { KEYS, SHEET_BEAT, REVEAL_LAG } from './zoom.js';

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const HOLD = KEYS[1].p;                       // the opening holds until here
const LANDED = SHEET_BEAT[0];                 // the ring stands on your desk; the sheet starts out of it
const REVEAL = SHEET_BEAT[1] + REVEAL_LAG;    // the reveal copy is up from here, once the sheet has settled
const FADE = 0.11;   // seconds: the fade's time constant (about 0.35 s to settle)

export function setupHeroUI({ instant = false } = {}){
  const hero = document.querySelector('[data-beat="hero"]');
  const reveal = document.querySelector('[data-beat="reveal"]');
  const ruler = document.querySelector('.ruler');
  const marker = ruler.querySelector('.ruler-mark');
  const stops = [...ruler.querySelectorAll('li')];
  // stops evenly spaced; the marker runs between them in log distance
  const LD = stops.map((li) => Math.log10(+li.dataset.d));
  stops.forEach((li, i) => { li.style.setProperty('--at', (i / (stops.length - 1)).toFixed(4)); });
  const cue = document.querySelector('.scroll-cue');
  const set = (el, k, v) => { if (el['_' + k] !== v){ el['_' + k] = v; el.style[k] = v; } };
  function show(el, o, lift = 14){
    const key = o.toFixed(3);
    set(el, 'opacity', key);
    set(el, 'visibility', o < 0.01 ? 'hidden' : 'visible');
    set(el, 'transform', `translateY(${((1 - o) * lift).toFixed(2)}px)`);
  }
  let cur = -1;
  // each fading thing's current strength, eased toward its target in real time (at once in the stills)
  const level = { hero: 1, reveal: 0, ruler: 0, cue: 1 };
  let last = performance.now(), revealUp = false;
  const ease = (k, on, a) => {
    const v = level[k] + ((on ? 1 : 0) - level[k]) * a;
    level[k] = Math.abs(v - (on ? 1 : 0)) < 0.004 ? (on ? 1 : 0) : v;
    return level[k];
  };
  return {
    // the reveal copy is fully up (the Approve button waits for it)
    revealUp: () => revealUp,
    // exit: how far the stage has scrolled away into the next section, in screen heights (below 0 while it holds)
    update(p, target, pose, shared, w, h, canvas, exit){
      const within = (a, b) => p >= a && p < b && target >= a && target < b;
      const now = performance.now(), a = instant ? 1 : 1 - Math.exp(-Math.min(now - last, 100) / 1000 / FADE);
      last = now;
      const oh = ease('hero', within(-1, HOLD + 0.01), a);
      // the reveal goes as the stage starts to leave, gone within a few percent of a screen whatever the scroll speed,
      // so it never rides over the next section or up under the header
      const leave = 1 - clamp01((exit - 0.005) / 0.035);
      const orv = ease('reveal', within(REVEAL, 2) && leave > 0.5, a) * leave;
      revealUp = orv > 0.9;
      show(hero, oh);
      show(reveal, orv);
      const or = ease('ruler', within(HOLD + 0.03, LANDED), a);
      set(ruler, 'opacity', or.toFixed(3));
      set(ruler, 'visibility', or < 0.01 ? 'hidden' : 'visible');
      const ld = Math.log10(pose.d);
      let i = 0;
      while (i < LD.length - 2 && ld > LD[i + 1]) i++;
      const at = (i + clamp01((ld - LD[i]) / (LD[i + 1] - LD[i]))) / (LD.length - 1);
      set(marker, 'top', (at * 100).toFixed(2) + '%');
      const best = Math.round(at * (LD.length - 1));
      const oc = ease('cue', within(-1, HOLD * 0.3), a);
      set(cue, 'opacity', oc.toFixed(3));
      set(cue, 'visibility', oc < 0.01 ? 'hidden' : 'visible');
      if (best !== cur){ stops.forEach((li, i) => li.classList.toggle('now', i === best)); cur = best; }

      // the paper clears behind whichever copy is up
      const el = oh >= orv ? hero : reveal, o = Math.max(oh, orv);
      const box = el.querySelector('.clear-box');
      if (o < 0.02){ shared.uClearAmt.value = 0; return null; }
      const r = box.getBoundingClientRect(), cr = canvas.getBoundingClientRect();
      const k = shared.uRes.value.x / cr.width, pad = w < 760 ? 16 : 0;
      shared.uClearRect.value.set((r.left - cr.left - pad) * k, (cr.bottom - r.bottom - pad) * k, (r.right - cr.left + pad) * k, (cr.bottom - r.top + pad) * k);
      shared.uClearAmt.value = Math.min(1, 1.8 * o);   // the paper stays clear until the words have nearly gone
      shared.uClearLift.value = 0.9;
      return r;
    },
  };
}
