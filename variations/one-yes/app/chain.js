// "Thirty-five tools, one push": one yes along the front runs thirty-five lanes at once, each lane its tool's colour.
import { STILL, SMALL } from './config.js';
const LANES = 35;

export function wireChain(world, stage, button, namesEl) {
  const set = world.chain, grid = set.layout.grid, depth = grid / LANES;
  let busy = false, autoDone = false, timer = 0;

  function push() {
    if (busy) return;
    busy = true; button.disabled = true;
    const now = world.now;
    // wide: the push runs along the lanes from the left. Phone: it ripples out from the lanes in view, and they stay lit
    const { x0, dx } = set.layout.rows[0];
    const mid = (world.camera.position.x - x0) / dx;
    const lane = (i) => (i < grid ? i % LANES : i - grid);
    const hold = SMALL ? 40 : 5.5, span = SMALL ? 0.07 * 18 : LANES * 0.075;
    set.run((i) => (SMALL ? 0.45 + Math.abs(lane(i) - mid) * 0.07 + (i < grid ? Math.floor(i / LANES) * 0.04 : 0) : (i < grid ? 0.55 + lane(i) * 0.075 + Math.floor(i / LANES) * 0.055 : lane(i) * 0.075)), now, hold);
    button.textContent = 'Pushed';
    const total = 0.55 + span + depth * 0.055 + 0.34 + hold + 1.2;
    clearTimeout(timer);
    timer = setTimeout(() => { busy = false; button.disabled = false; button.textContent = 'Push again'; }, total * 1000);
  }
  button.addEventListener('click', push);

  // the first time the stage is on screen it pushes itself once
  const prev = stage.entered;
  stage.entered = () => { prev?.(); if (STILL) { set.run((i) => (i < grid ? -9 : -9), world.now, -1); button.hidden = true; return; } if (!autoDone) { autoDone = true; setTimeout(() => { if (world.stage === 'chain') push(); }, 700); } };

  // the names of the tools, set level and readable under their lanes: staggered rows, each name on a fine lead
  // line up to its lane. On a phone only the lanes in view are named, and the names walk with the lanes.
  const ROWS = !SMALL && innerWidth < 1200 ? 4 : 3;   // where the lanes are narrow, one more row so long names never touch
  const names = world.tools.map((t, c) => {
    const s = document.createElement('span');
    s.innerHTML = `<b class="n">${t.name}</b>`;
    s.style.setProperty('--row', c % ROWS);
    s.style.setProperty('--dot', t.accent);
    namesEl.append(s);
    return s;
  });
  const v = new (world.camera.position.constructor)();
  // the names stay with the lanes for as long as they are drawn, the hand-over to the quilt included; the stage learns
  // where the lowest row of names ends, so the quilt can come up close under them
  function place() {
    if (!world.drawn(set) || !world.live) { namesEl.classList.remove('on'); stage.namesBottom = null; return; }
    namesEl.classList.add('on');
    const cam = world.camFor(set);
    const { x0, dx } = set.layout.rows[0];
    const o = namesEl.getBoundingClientRect();   // the names ride in the stage's pin; the picture is placed on the screen
    let low = 0;
    names.forEach((el, c) => {
      v.set(x0 + c * dx, 0, 10.35).project(cam);
      const sx = ((v.x + 1) / 2) * innerWidth, sy = ((1 - v.y) / 2) * innerHeight;
      low = Math.max(low, sy);
      const edge = Math.min(sx, innerWidth - sx);
      el.style.opacity = edge < 8 ? 0 : Math.min(1, (edge - 8) / 36);
      el.style.transform = `translate(${(sx - o.left).toFixed(1)}px, ${(sy - o.top).toFixed(1)}px)`;
    });
    stage.namesBottom = low + 10 + (ROWS - 1) * 22 + 26;   // lead line, rows, a pill
  }
  return { place, push };
}
