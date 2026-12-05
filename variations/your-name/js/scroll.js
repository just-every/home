// Scroll-driven set pieces: each part is a tall section with a sticky stage; its progress (0 as the stage pins, 1 as
// it lets go) is read from the scroll position once a frame while it is on screen. The wheel is never taken over.
// Reduced motion or ?still=1: each part shows its one strong still (part.still) and does not move.
const STILL = new URLSearchParams(location.search).get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const barEl = document.querySelector('.nav-bar');
export const barH = () => barEl.offsetHeight;

export function scrollParts(parts){
  if (STILL){ parts.forEach((p) => p.update(p.still, 0)); return; }
  const seen = new Set();
  let last = performance.now(), raf = 0;
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => { if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); });
    if (seen.size && !raf){ last = performance.now(); raf = requestAnimationFrame(tick); }
  }, { rootMargin: '20% 0px' });
  parts.forEach((p) => io.observe(p.el));
  function tick(now){
    raf = 0;
    if (!seen.size) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    for (const p of parts){
      if (!seen.has(p.el)) continue;
      const r = p.el.getBoundingClientRect();
      // a stage pins under the header's bar (top: --bar-h) and lets go when its foot meets the window's
      const bar = barH();
      p.update(clamp01((bar - r.top) / Math.max(r.height - innerHeight + bar, 1)), dt);
    }
    raf = requestAnimationFrame(tick);
  }
}
