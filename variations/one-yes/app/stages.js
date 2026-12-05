// Scroll drives the picture: the canvas is fixed, and each stage (a run of sections) says which tiles show, where the
// camera stands, and how far through it the page is. Between stages the canvas fades through paper.
import { shared } from './tile-material.js';
import { fieldShot, chainShot, quiltShot } from './shots.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// opaque: sections with their own paper that cover the field as they pass; while one covers part of the screen the
// field stays drawn in the rest, so there is never a stretch of bare paper between the picture and the section
export function createStages(world, { hero, touch, chain, wait, close }, opaque = []) {
  const field = {
    id: 'field', first: hero, last: touch,
    enter: () => { world.field.reset(); lain = false; world.fog(false); world.show(world.field); },
    progress: (y, vh) => clamp((y - touch.offsetTop) / Math.max(1, touch.offsetHeight - vh)),
    // once the touch section has gone, the picture rides up with the page, so the ground stays drawn above the wall
    shot: (p, y, vh) => fieldShot(p, world.aspect, clamp((y + vh - touch.offsetTop - touch.offsetHeight) / vh, 0, 1.2)),
    update: (p) => {   // the scroll is a hand too: a front runs out across the field as the camera dives
      shared.uWipeO.value.set(0, 3);
      shared.uWipe.value = p <= 0.001 ? -1e4 : 150 * Math.pow(p, 1.35);
    },
  };
  const chainStage = {
    id: 'chain', first: chain, last: chain, enter: () => { world.fog(true); world.show(world.chain); },
    progress: (y, vh) => clamp((y - chain.offsetTop) / Math.max(1, chain.offsetHeight - vh)),
    // the picture arrives with its section and leaves with it, so the lanes never slide under the headline
    shot: (p, y, vh) => {
      const s = chainShot(p, world.aspect), bottom = chain.offsetTop + chain.offsetHeight;
      s.shiftY += Math.max(0, (chain.offsetTop - y) / vh) - Math.max(0, (y + vh - bottom) / vh);
      return s;
    },
    update: () => { shared.uWipe.value = -1e4; },
  };
  const quilt = {
    id: 'quilt', first: wait, last: close, enter: () => { world.field.lie(); lain = true; world.quilt.reset(); world.fog(true); world.show(world.field, world.quilt); },
    progress: (y, vh) => clamp((y - wait.offsetTop) / Math.max(1, close.offsetTop + close.offsetHeight - wait.offsetTop - vh)),
    shot: (p, y, vh) => {   // arrives with its section, under the lanes leaving, and leaves with it over the footer
      const s = quiltShot(p, world.aspect), bottom = close.offsetTop + close.offsetHeight;
      s.shiftY += Math.max(0, (wait.offsetTop - y) / vh - (quilt.ahead || 0)) - Math.max(0, (y + vh - bottom) / vh);
      return s;
    },
    update: () => { shared.uWipe.value = -1e4; },
  };
  const stages = [field, chainStage, quilt];
  let active = null, lain = false;   // lain: the field lies in colour for the quilt

  function update() {
    const vh = innerHeight, y = scrollY;
    let best = null, bc = -1;
    for (const s of stages) {
      const top = s.first.offsetTop, bottom = s.last.offsetTop + s.last.offsetHeight;
      const c = clamp((Math.min(bottom, y + vh) - Math.max(top, y)) / vh);
      s.c = c;
      if (c > bc) { bc = c; best = s; }
    }
    if (best !== active) { active = best; world.stage = best.id; best.enter(); best.entered?.(); }
    const p = best.progress(y, vh);
    world.setShot(best.shot(p, y, vh));
    best.update(p);
    world.stageP = p;
    // the seam between the lanes and the quilt: each picture is drawn over its own section, so the field carries on
    // under the lanes as they leave and nothing between them is bare paper
    // as the quilt's section comes in, the seam runs a little ahead of it, up to just under the names, so the lanes'
    // empty floor below them is the field already
    const wt = wait.getBoundingClientRect().top, nb = chainStage.namesBottom;
    const ahead = nb != null && nb + 24 < wt ? (wt - nb - 24) * clamp((vh - wt) / (vh * 0.3)) : 0;
    const seam = wt - ahead;
    quilt.ahead = ahead / vh;
    let split = null;
    if ((best === chainStage || best === quilt) && seam > 0 && seam < vh) {
      const other = best === quilt ? chainStage : quilt;
      if (other === quilt && !lain) { world.field.lie(); lain = true; }
      split = { y: seam, otherShot: other.shot(other.progress(y, vh), y, vh), otherSets: other === quilt ? [world.field, world.quilt] : [world.chain], lowerIsCurrent: best === quilt };
    }
    world.setSplit(split);
    let oc = 0;
    for (const el of opaque) { const r = el.getBoundingClientRect(); oc += clamp((Math.min(r.bottom, vh) - Math.max(r.top, 0)) / vh); }
    // the lanes and the quilt travel with their sections, so they are always drawn whole; the field fades to the wall's paper
    const op = best === field ? smooth(0.42, 0.85, Math.min(1, bc + oc)) : 1;
    world.canvas.style.opacity = op;
    world.live = op > 0.35;
    return op;
  }
  return { update, stages, field, chain: chainStage, quilt };
}
