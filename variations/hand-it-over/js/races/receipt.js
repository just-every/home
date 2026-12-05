// Race two: grab the receipt and it slips out of your hand and matches itself to its transaction, then every other
// transaction gets its receipt too. Works by drag, click, touch and the keyboard (the receipt is a button).
export function setupReceipt(card, { onLose }){
  const body = card.querySelector('.race-body');
  const receipt = card.querySelector('[data-receipt]');
  const rows = [...card.querySelectorAll('[data-bank] li')];
  const match = card.querySelector('[data-match]');
  const tether = card.querySelector('[data-tether]');
  let state = 'idle', grab = null, anim = null, timers = [];

  const rel = (el) => { const a = el.getBoundingClientRect(), b = body.getBoundingClientRect(); return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height }; };
  function place(x, y, r, s = 1){ receipt.style.transform = `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`; }

  // it leaves your hand and files itself
  function slip(fromX, fromY){
    if (state === 'lost') return;
    state = 'lost';
    const home = { x: receipt.offsetLeft, y: receipt.offsetTop };
    const row = rel(match);
    // it lands small just left of its row, pinned there, clear of the row's words
    const cx = receipt.offsetWidth / 2, cy = receipt.offsetHeight / 2;
    const tx = row.x - 30 - cx - home.x, ty = row.y + row.h / 2 - cy - home.y;
    const midX = (fromX + tx) / 2 - 30, midY = Math.min(fromY, ty) - 90;
    anim = receipt.animate([
      { transform: `translate(${fromX}px, ${fromY}px) rotate(-7deg) scale(1)` },
      { transform: `translate(${midX}px, ${midY}px) rotate(200deg) scale(.8)`, offset: 0.45 },
      { transform: `translate(${tx}px, ${ty}px) rotate(352deg) scale(.32)` },
    ], { duration: 620, easing: 'cubic-bezier(.3, .1, .2, 1)', fill: 'forwards' });
    // the tether from where your hand was to the row
    const sx = home.x + fromX + cx, sy = home.y + fromY + cy, ex = row.x - 50, ey = row.y + row.h / 2;
    tether.setAttribute('d', `M${sx} ${sy} C ${sx + 60} ${sy - 80}, ${ex - 80} ${ey - 40}, ${ex} ${ey}`);
    tether.animate([{ strokeDashoffset: 300, opacity: 0 }, { strokeDashoffset: 0, opacity: 1 }], { duration: 600, fill: 'forwards' });
    timers.push(setTimeout(() => { match.classList.add('matched'); card.classList.add('lost'); onLose(); }, 560));
    // and the rest, smugly, one after another
    rows.filter((r) => r !== match).forEach((r, i) => timers.push(setTimeout(() => r.classList.add('matched'), 820 + i * 170)));
  }

  receipt.addEventListener('pointerdown', (e) => {
    if (state !== 'idle') return;
    receipt.setPointerCapture(e.pointerId);
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() };
    e.preventDefault();
  });
  receipt.addEventListener('pointermove', (e) => {
    if (!grab || e.pointerId !== grab.id) return;
    const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
    // it lets you carry it for a moment...
    place(dx, dy, -7 + dx * 0.05);
    if (Math.hypot(dx, dy) > 34 || performance.now() - grab.t > 260){ grab = null; slip(dx, dy); }
  });
  const up = (e) => { if (grab && e.pointerId === grab.id){ grab = null; slip(0, 0); } };
  receipt.addEventListener('pointerup', up);
  receipt.addEventListener('pointercancel', up);
  receipt.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); slip(0, 0); } });

  return {
    reset(){
      timers.forEach(clearTimeout); timers = [];
      anim?.cancel(); anim = null; grab = null; state = 'idle';
      receipt.style.transform = '';
      tether.setAttribute('d', '');
      tether.getAnimations().forEach((a) => a.cancel());
      rows.forEach((r) => r.classList.remove('matched'));
      card.classList.remove('lost');
    },
  };
}
