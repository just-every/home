// "The only thing that waits: your yes": the field has gone to colour; three vermilion tiles still stand, each a
// decision that is yours. Say yes and it falls, and the next one stands up in its place.
import * as THREE from 'three';
import { FALL, SMALL } from './config.js';

const CARDS = [
  { tool: 'nectar', what: 'Refund a customer' },
  { tool: 'lodge', what: 'Offer the job to your first pick' },
  { tool: 'buoy', what: 'Renew the contract for another year' },
];

export function wireAsks(world, host) {
  const set = world.quilt;
  const cards = CARDS.map((c, i) => {
    const tool = world.tools.find((t) => t.slug === c.tool);
    const el = document.createElement('div');
    el.className = 'ask';
    el.innerHTML = `<span class="ask-tool"><img src="/marks/${tool.slug}.svg" alt=""><small>${tool.name}</small></span><b>${c.what}</b><button class="btn btn-say" type="button">Approve</button>`;
    host.append(el);
    el.querySelector('button').addEventListener('click', () => answer(i, el));
    return el;
  });

  function answer(i, el) {
    const now = world.now;
    set.t[i * 2] = now; set.t[i * 2 + 1] = now + FALL.dur + 2.6; set.dirty = true;   // down, then another stands up
    el.classList.add('done');
    setTimeout(() => el.classList.remove('done'), (FALL.dur + 2.6 + FALL.rise) * 1000);
  }

  // well before the form arrives, or once the cards would reach the header, the three that waited all say yes: the cards
  // step aside and the tiles fall to a tick as they sink into the field, all done before the form's edge comes near
  // them, so nothing of theirs is ever seen beside or behind it. Arrive by a jump with the form already there and they
  // are simply gone. Scroll back and they stand again.
  const panel = document.querySelector('.close-panel'), nav = document.querySelector('.nav');
  const SINK = 0.3;   // seconds to sink
  let said = false, sink = 0, lastT = 0;
  function say(yes) {
    said = yes;
    host.classList.toggle('away', yes);
    if (yes) set.run((i) => i * 0.05, world.now, -1);
    else { set.reset(); cards.forEach((c) => c.classList.remove('done')); }
  }
  function settle(snap) {
    const now = world.now, dt = Math.min(0.1, now - lastT); lastT = now;
    const target = said ? 1 : 0;
    if (sink === target) return;
    sink = snap ? target : said ? Math.min(1, sink + dt / SINK) : Math.max(0, sink - dt * 3);
    const k = sink * sink * (3 - 2 * sink);
    world.asks.forEach((a, i) => set.setScale(i, a.scale * (1 - k)));
  }

  const v = new THREE.Vector3();
  const screenY = (x, y, z) => ((1 - v.set(x, y, z).project(world.camera).y) / 2) * innerHeight;
  function place() {
    const on = world.stage === 'quilt' && world.live;
    host.style.visibility = on ? 'visible' : 'hidden';
    if (!on) { if (said) say(false); settle(true); return; }
    const rs = cards.map((c) => c.getBoundingClientRect());
    // the lowest thing of theirs on screen: a card, or a tile's foot and shadow
    const foot = Math.max(...world.asks.map((a) => screenY(a.x, 0, a.z + 0.25 * a.scale))) + 16;
    const low = Math.max(foot, ...rs.map((r) => r.bottom)), high = Math.min(...rs.map((r) => r.top));
    const pt = panel.getBoundingClientRect().top, nb = nav.getBoundingClientRect().bottom, lead = Math.min(innerHeight * 0.3, 200);
    const away = pt < low + lead || high < nb + 12;
    let snap = false;
    if (away !== said && (away || (pt > low + lead + 70 && high > nb + 60))) {   // a margin either way, so it never flickers
      say(away);
      snap = away && pt < low + 40;   // came by a jump: the form is already on them
    }
    settle(snap);
    if (SMALL) return;
    const o = host.getBoundingClientRect();   // the cards ride in the stage's pin; the tiles are placed on the screen
    world.asks.forEach((a, i) => {
      v.set(a.x, 1.18 * a.scale, a.z).project(world.camera);
      const half = cards[i].offsetWidth / 2 + 12;   // always whole on the screen
      cards[i].style.left = Math.min(innerWidth - half, Math.max(half, ((v.x + 1) / 2) * innerWidth)) - o.left + 'px';
      cards[i].style.top = ((1 - v.y) / 2) * innerHeight - 6 - o.top + 'px';
    });
  }
  return { place };
}
