// The copy over the world: each beat's opacity, and the paper cleared behind the one most in view (the engraving
// thins to bare paper round its .clear-box elements, inkfrag.js). Returns that clearing's rect, which plates and labels
// keep off. A beat may mark several parts .clear-box (the hero's ask and its field): the clearing spans all of them.
const set = (el, k, v) => { if (el['_' + k] !== v){ el['_' + k] = v; el.style[k] = v; } };

// the ink's own extent: the words line by line (a wrapped headline's block is as wide as its column; its words are
// not), and the field and buttons whole
const range = document.createRange();
const BOXED = 'input, button, .name-field';
function grow(out, a){
  if (a.width < 0.5 || a.height < 0.5) return out;
  if (!out) return { left: a.left, top: a.top, right: a.right, bottom: a.bottom };
  out.left = Math.min(out.left, a.left); out.top = Math.min(out.top, a.top);
  out.right = Math.max(out.right, a.right); out.bottom = Math.max(out.bottom, a.bottom);
  return out;
}
// shown: laid out, not hidden, and not faded out (the hero's ask stays in place, transparent, once a name is in)
function shown(el, root){
  if (!el.getClientRects().length) return false;
  for (let e = el; e && e !== root.parentElement; e = e.parentElement){
    const cs = getComputedStyle(e);
    if (cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
  }
  return true;
}
function union(els){
  let out = null;
  els.forEach((el) => {
    if (!shown(el, el)) return;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()){
      const host = n.parentElement;
      if (!n.textContent.trim() || host.closest('.sr-only') || !shown(host, el)) continue;
      range.selectNodeContents(n);
      for (const a of range.getClientRects()) out = grow(out, a);
    }
    el.querySelectorAll(BOXED).forEach((b) => { if (shown(b, el)) out = grow(out, b.getBoundingClientRect()); });
  });
  return out;
}

export function fitClear(copies, amounts, shared, canvas, w, h){
  let best = null, bestO = 0;
  copies.forEach((el, i) => {
    const o = amounts[i] ?? 0;
    set(el, 'opacity', o.toFixed(3));
    set(el, 'visibility', o < 0.01 ? 'hidden' : 'visible');
    set(el, 'transform', `translateY(${((1 - o) * 14).toFixed(2)}px)`);
    if (o > bestO){ bestO = o; best = el; }
  });
  if (!best){ shared.uClearAmt.value = 0; return null; }
  const boxes = best.querySelectorAll('.clear-box');
  const box = boxes[0] || best;
  const r = union(boxes.length ? boxes : [best]);
  if (!r){ shared.uClearAmt.value = 0; return null; }
  const cr = canvas.getBoundingClientRect();
  const k = shared.uRes.value.x / cr.width;
  const narrow = w < 760, pad = narrow ? 16 : 0;
  shared.uClearRect.value.set((r.left - cr.left - pad) * k, (cr.bottom - r.bottom - pad) * k, (r.right - cr.left + pad) * k, (cr.bottom - r.top + pad) * k);
  const amt = box.dataset.clear ? parseFloat(box.dataset.clear) : 0.85;
  shared.uClearAmt.value = bestO * (narrow ? Math.max(amt, 0.92) : amt);
  shared.uClearLift.value = box.dataset.lift ? parseFloat(box.dataset.lift) : 0.55;
  if (bestO <= 0.05) return null;
  // what labels and plates keep off: the clearing and anything else in the beat marked data-avoid, and while one beat
  // hands over to the next, the one going too
  const keep = [];
  copies.forEach((el, i) => { if ((amounts[i] ?? 0) > 0.05) keep.push(...el.querySelectorAll('.clear-box, [data-avoid]')); });
  return union(keep) || r;
}
