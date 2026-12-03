// A reel: a short film recorded in a tool. Poster first; the file loads only when it first plays. Plays muted when at
// least half of it is in view, pauses when it leaves, stays paused once the visitor pauses it, one at a time, never
// loops, and under reduced motion it waits for Play.
// <figure class="media reel"><div class="media-frame">
//   <video muted playsinline preload="none" poster="…webp" data-src="…mp4" aria-label="…"></video>
//   <button class="reel-toggle" type="button">Play</button></div></figure>

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const all = new Set();

function setup(box) {
  const v = box.querySelector('video');
  const btn = box.querySelector('.reel-toggle');
  if (!v) return;
  v.muted = true; v.playsInline = true; v.loop = false;
  let userPaused = false, loaded = false;
  const load = () => { if (!loaded && v.dataset.src) { v.src = v.dataset.src; loaded = true; } };
  const label = () => {
    if (!btn) return;
    btn.textContent = v.paused ? (v.ended ? 'Play again' : 'Play') : 'Pause';
    btn.dataset.state = v.paused ? 'paused' : 'playing';
  };
  const play = () => {
    load();
    for (const other of all) if (other !== v && !other.paused) other.pause();
    v.play().catch(() => {}).finally(label);
  };
  all.add(v);
  v.addEventListener('play', label); v.addEventListener('pause', label); v.addEventListener('ended', label);
  if (btn) btn.addEventListener('click', () => {
    if (v.paused) { userPaused = false; play(); } else { userPaused = true; v.pause(); }
  });
  label();
  if (reduced.matches || !('IntersectionObserver' in window)) return;   // poster only, until pressed
  new IntersectionObserver(([e]) => {
    if (e.intersectionRatio >= 0.5) { if (!userPaused && !v.ended) play(); }
    else if (!v.paused) v.pause();
  }, { threshold: [0, 0.5] }).observe(box);
}

export function initReels(root = document) {
  root.querySelectorAll('.reel').forEach(setup);
}
