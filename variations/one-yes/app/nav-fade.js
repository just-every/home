// Nothing is ever seen sliced under the header or ghosting through its links.
// Words (fade): each fades out before it reaches the bar, gone by the time its top is GAP below it, over a stretch of
// scroll set by its own height, or by the room it has below the bar where it rests (at the top of the page, or held in a
// pinned stage), so it is whole while it rests there and fades only once it moves on. What a pin holds directly (a
// headline and its lede) goes together.
// Edge: a tall card does not vanish whole, which would leave a card-sized hole of paper; instead its upper part
// dissolves into a soft band just under the bar, and the rest of it stays drawn until it has passed. The words inside
// the form's card do the same over the card's own solid paper, so the card never turns see-through or empty.
const clamp = (v) => Math.min(1, Math.max(0, v));
const GAP = 8, EDGE = 84, BLEED = 24;   // BLEED: the mask reaches past the card's box, so its ledge and edges stay drawn

export function wireNavFade(selector, edgeSelector) {
  const nav = document.querySelector('.nav');
  const nb0 = nav.getBoundingClientRect().bottom + GAP;
  const els = [...document.querySelectorAll(selector)].map((el) => {
    const pin = el.closest('.pin');
    const gap0 = pin ? 0 : el.getBoundingClientRect().top + scrollY - nb0;
    return { el, pin, sec: pin?.parentElement, gap0, group: el.parentElement === pin ? pin : null };
  });
  const edges = [...document.querySelectorAll(edgeSelector)].map((el) => ({ el, mask: '' }));
  for (const { el } of edges) {
    el.style.maskSize = el.style.webkitMaskSize = `calc(100% + ${2 * BLEED}px) calc(100% + ${2 * BLEED}px)`;
    el.style.maskPosition = el.style.webkitMaskPosition = `-${BLEED}px -${BLEED}px`;
    el.style.maskRepeat = el.style.webkitMaskRepeat = 'no-repeat';
    el.style.maskClip = 'no-clip';
  }

  return function tick() {
    const nb = nav.getBoundingClientRect().bottom + GAP, vh = innerHeight;
    for (const e of els) {
      const { el, pin, sec, gap0 } = e;
      const r = el.getBoundingClientRect();
      const gap = pin ? r.top - pin.getBoundingClientRect().top - nb : gap0;
      const len = Math.min(Math.max(12, gap), Math.max(28, Math.min(90, r.height * 0.5))), lead = Math.max(0, 12 - gap);
      const held = sec ? Math.max(0, sec.getBoundingClientRect().bottom - vh) : 0;
      e.o = clamp((r.top - nb + held + lead) / len);
    }
    const least = new Map();
    for (const e of els) if (e.group) least.set(e.group, Math.min(least.get(e.group) ?? 1, e.o));
    for (const e of els) {
      const o = e.group ? least.get(e.group) : e.o;
      const v = o >= 1 ? '' : o.toFixed(3);
      if (e.el.style.opacity !== v) e.el.style.opacity = v;
    }
    for (const e of edges) {
      const r = e.el.getBoundingClientRect();
      const cut = nb - r.top + BLEED;   // in the mask's own coordinates: transparent above cut, whole below cut + EDGE
      const mask = r.height === 0 || cut <= BLEED - EDGE ? '' : `linear-gradient(to bottom, transparent ${cut.toFixed(1)}px, #000 ${(cut + EDGE).toFixed(1)}px)`;
      if (mask !== e.mask) { e.mask = mask; e.el.style.maskImage = e.el.style.webkitMaskImage = mask || ''; }
    }
  };
}
