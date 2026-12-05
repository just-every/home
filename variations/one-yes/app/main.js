import { STILL, params } from './config.js';
import { loadTools } from './tools.js';
import { World } from './world.js';
import { createStages } from './stages.js';
import { attachPointer, ghostTrail, trailStill } from './interact.js';
import { wireApprove } from './approve.js';
import { wireJobs } from './jobs.js';
import { wireChain } from './chain.js';
import { wireAsks } from './asks.js';
import { wireClose } from './close.js';
import { wireHand } from './hand.js';
import { wireNavFade } from './nav-fade.js';
import { wireMenu } from './menu.js';

const $ = (id) => document.getElementById(id);

async function start() {
  wireMenu($('menu'));   // before anything that can fail: the way to the other pages always works
  await document.fonts.ready.catch(() => {});
  const tools = await loadTools();
  let world;
  try { world = new World($('scene'), tools); } catch { $('still').hidden = false; $('scene').hidden = true; window.__ready = true; return; }
  await world.build();
  if (STILL) document.documentElement.classList.add('still');
  window.__world = world;
  const stages = createStages(world, { hero: $('hero'), touch: $('touch'), chain: $('chain'), wait: $('wait'), close: $('close') }, [$('jobs')]);
  stages.field.entered = () => { if (STILL) trailStill(world); };
  attachPointer(world);
  const hand = wireHand(world, $('hand'));
  wireApprove(world, $('approve'));
  wireJobs($('wall'), tools);
  const chain = wireChain(world, stages.chain, $('push'), $('lane-names'));
  const asks = wireAsks(world, $('asks'));
  wireClose(world, $('home-waitlist'), $('replay-yes'));
  $('review').hidden = params.get('review') !== '1';   // a reviewer's aid, never shown to visitors
  stages.update();
  const navFade = wireNavFade('.hero-copy > *, .approve-wrap, .touch .pin > *, #jobs .big, #jobs .lede, .chain-copy, #push, .wait .big, .site-foot .cols > div > a, .site-foot .about, .site-foot h2, .site-foot li, .colophon p', '.job, .close-panel > *');   // cards and the form's words dissolve at the bar; the form's card stays solid

  let last = performance.now(), acc = 0, n = 0;
  const loop = () => {
    const t = performance.now();
    acc += t - last; n++; last = t;
    if (n === 120) { window.__frameMs = acc / n; acc = 0; n = 0; }
    const op = stages.update();
    hand.tick();
    navFade();
    if (op > 0.01) { world.frame(); chain.place(); asks.place(); }
    requestAnimationFrame(loop);
  };
  world.frame();
  window.__ready = true;
  requestAnimationFrame(loop);
  if (!STILL) setTimeout(() => ghostTrail(world, { onStep: hand.ghost, onEnd: hand.ghostEnd }), 700);
}
start().catch((e) => { console.error(e); });
