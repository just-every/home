// The requests under the headline: each one draws a district at once where it stands (from bare paper, fast, in a
// vermilion frame, then in its tool's colour), and a tag names the tool that now runs it. Three districts on screen
// take the requests in turn, so any of them, however many, has somewhere to draw.
import * as THREE from 'three';
import { toPx } from './camera.js';
import { TOOL_NAMES, MORE } from './district-data.js';
import { H } from './hall.js';

export function setupChips({ hall, clock, picks, retool, getTime, onPick }){
  const layer = document.getElementById('tags');
  const rail = document.querySelector('.asks');
  const slots = picks.chips.map((di) => {
    const el = document.createElement('div');
    el.className = 'district-tag';
    el.innerHTML = '<img src="" alt="" width="28" height="28"><span><b></b><i></i></span>';
    layer.append(el);
    return { di, el, at: -1, used: -1 };
  });
  // the first three requests have a district each; the rest take the district picked longest ago
  const firstKeys = [...new Set([...rail.querySelectorAll('[data-chip]')].map((b) => b.dataset.chip))].slice(0, slots.length);
  let stillCb = null, more = 0;
  rail.addEventListener('click', (e) => {
    const b = e.target.closest('[data-chip]');
    if (!b) return;
    const key = b.dataset.chip, t = getTime();
    // "Something else" draws the next of the other tools each time it is pressed
    const [slug, doing] = key === 'more' ? MORE[more++ % MORE.length] : [b.dataset.slug, b.dataset.doing];
    let k = firstKeys.indexOf(key);
    if (k < 0) k = slots.reduce((m, s, i) => (s.used < slots[m].used ? i : m), 0);
    for (const x of rail.querySelectorAll('[data-chip]')) x.setAttribute('aria-pressed', String(x.dataset.chip === key));
    rail.classList.add('is-used');
    const s = slots[k];
    s.el.querySelector('img').src = `/marks/${slug}.svg`;
    s.el.querySelector('b').textContent = TOOL_NAMES[slug];
    s.el.querySelector('i').textContent = doing;
    s.used = t;
    retool(s.di, slug);
    if (stillCb){ clock.complete(s.di); s.at = -99; stillCb(); }
    else { clock.redraw(s.di, t, k); s.at = t; }
    for (const o of slots) if (o !== s) o.at = -1;
    onPick(s.di);
  });

  const _c = new THREE.Vector3();
  const words = document.querySelector('.hero-words');
  const hx = (H.DN * H.PX) / 2 + 0.5, hz = (H.DN * H.PZ) / 2 + 0.5;
  return {
    onStill(cb){ stillCb = cb; },
    reset(){
      for (const s of slots){ s.at = -1; s.used = -1; }
      for (const x of rail.querySelectorAll('[data-chip]')) x.setAttribute('aria-pressed', 'false');
    },
    // the tag sits just above its district's far edge (over the frame, not over its desks), clear of the hero's words
    place(cam, w, h){
      const t = getTime();
      for (const s of slots){
        const on = s.at === -99 || (s.at >= 0 && t - s.at > 0.55);
        s.el.classList.toggle('is-on', on);
        if (!on) continue;
        const d = hall.districts[s.di];
        let top = Infinity, x0 = Infinity, x1 = -Infinity, n = 0;
        const pt = [0, 0];
        for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]){
          const p = toPx(cam, _c.set(d.cx + sx * hx, 0, d.cz + sz * hz), w, h, pt);
          if (!p) continue;
          n++; top = Math.min(top, p[1]); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]);
        }
        if (!n) continue;
        const tw = s.el.offsetWidth, th = s.el.offsetHeight;
        const x = Math.min(Math.max((x0 + x1) / 2, tw / 2 + 12), w - tw / 2 - 12);
        const floor = words.getBoundingClientRect().bottom + th + 14;
        const y = Math.max(top - 8, floor);
        s.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    },
  };
}
