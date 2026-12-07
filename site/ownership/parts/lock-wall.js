// Lock wall (lock-wall.css), lifted from stop-paying-rent's "Every lock opens.". The first move of a pointer across
// the wall (or a tap) springs every lock in one wave that runs out from that point; the button does the same from its
// own corner, and once the wall is open it locks it again. Reduced motion: the locks open at once.
// Markup: [data-locks] holding ul[data-lock-wall] of .lw-tile, [data-locks-toggle] and [data-locks-status] (aria-live).

export function setupLockWall(root){
  const wall = root.querySelector('[data-lock-wall]');
  const toggle = root.querySelector('[data-locks-toggle]');
  const status = root.querySelector('[data-locks-status]');
  const tiles = [...wall.children];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let open = false;

  function spring(x, y){
    if (open) return;
    open = true;
    // each tile waits by its distance from the touch: one wave across the whole wall
    for (const t of tiles){
      const r = t.getBoundingClientRect();
      const d = reduced.matches ? 0 : Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y) * 0.75;
      t.style.setProperty('--d', `${Math.round(d)}ms`);
    }
    wall.classList.add('is-open');
    toggle.textContent = 'Lock them again';
    status.textContent = `Every lock is open: ${tiles.length} tools, each in place of a subscription.`;
  }
  function relock(){
    open = false;
    tiles.forEach((t, i) => t.style.setProperty('--d', reduced.matches ? '0ms' : `${(i % 7) * 30}ms`));
    wall.classList.remove('is-open');
    toggle.textContent = 'Open every lock';
    status.textContent = `Locked again: ${tiles.length} subscriptions.`;
  }

  wall.addEventListener('pointermove', (e) => spring(e.clientX, e.clientY));
  wall.addEventListener('pointerdown', (e) => spring(e.clientX, e.clientY));
  toggle.addEventListener('click', () => {
    if (open) return relock();
    const r = wall.getBoundingClientRect();
    spring(r.right, r.top);
  });
}
