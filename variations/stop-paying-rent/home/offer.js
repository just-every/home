// The other half of the two-way link between the world and the plates: click a desk (or the logo standing on it)
// near the camera and a small tag offers that tool's plate, "Name · Open plate", linking to <slug>/. It is a real
// link in the page right after the canvas, so Tab from the canvas reaches it; Escape, a scroll, a click elsewhere or
// a few quiet seconds put it away. It never opens by itself and it keeps clear of the copy, the nav and the
// Approve / Reject buttons.
import * as THREE from 'three';
import { W, deskAnchor, phiOf, wrapS } from './world.js';
import { MARKS, COLUMN_MARK, TOOL_NAMES } from './district-data.js';
import { projectPx } from './lens.js';

const NEAR = 70;        // metres from the camera: further desks are too small to be an invitation
const LINGER = 7000;    // ms the tag stays when nothing is touching it
const NAV_BAND = 96;    // px kept clear under the nav

// wall columns beyond the first 0.58 rad carry a shelf on every other column only; the rest draw nothing to click
function drawn(col){
  const shelf = Math.abs(phiOf(wrapS(col * W.SPS))) >= 0.58;
  return !(shelf && col % 2 === 1);
}

const hit = (a, r, pad) => a.x < r.right + pad && a.x + a.w > r.left - pad && a.y < r.bottom + pad && a.y + a.h > r.top - pad;

export function setupOffer({ canvas, inter, decideEl }){
  const el = document.createElement('a');
  el.className = 'plate-offer';
  el.href = '/tools/';                  // a real address before a desk is picked
  el.innerHTML = '<b class="po-name"></b><span class="po-go">View tool</span>';
  canvas.after(el);                     // right after the canvas: the next stop for Tab
  const nameEl = el.firstChild;
  let cur = null, since = 0, near = false;
  const v = new THREE.Vector3(), q = [0, 0], box = { x: 0, y: 0, w: 0, h: 0 };

  function hide(){
    if (!cur) return;
    cur = null;
    el.classList.remove('on');
  }
  function show(col, row){
    const slug = MARKS[COLUMN_MARK[col]];
    cur = { col, row };
    since = performance.now();
    nameEl.textContent = TOOL_NAMES[slug];
    el.href = '/' + slug + '/';
    el.setAttribute('aria-label', `View tool details for ${TOOL_NAMES[slug]}`);
    el.classList.add('on');
  }

  canvas.addEventListener('click', () => {
    const h = inter.st.hover;
    // runs after the world's own click handler, which has just picked what is under the pointer
    if (!h || inter.st.overTray >= 0 || h.dist > NEAR || (h.col === 0 && h.row === 0) || !drawn(h.col)) { hide(); return; }
    show(h.col, h.row);
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  addEventListener('scroll', () => { if (cur && document.activeElement !== el) hide(); }, { passive: true });
  el.addEventListener('pointerenter', () => { near = true; });
  el.addEventListener('pointerleave', () => { near = false; since = performance.now(); });

  return {
    update(camera, w, h, twist, copyRect){
      if (!cur) return;
      if (!near && document.activeElement !== el && performance.now() - since > LINGER){ hide(); return; }
      deskAnchor(cur.col, cur.row, 0.6, twist, v);
      if (!projectPx(camera, v, w, h, q) || q[0] < 0 || q[0] > w || q[1] < NAV_BAND || q[1] > h){ hide(); return; }
      box.w = el.offsetWidth; box.h = el.offsetHeight;
      const x = Math.min(Math.max(q[0] - box.w / 2, 8), w - box.w - 8);
      // below the desk first (its job tag sits above), then above; never over the copy or the Approve / Reject buttons
      let y = 0, ok = false;
      for (const dy of [14, -box.h - 14]){
        box.x = x; box.y = q[1] + dy;
        if (box.y < NAV_BAND || box.y + box.h > h - 8) continue;
        if (copyRect && hit(box, copyRect, 8)) continue;
        if (decideEl.classList.contains('on') && hit(box, decideEl.getBoundingClientRect(), 10)) continue;
        y = box.y; ok = true; break;
      }
      if (!ok){ hide(); return; }
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    },
  };
}
