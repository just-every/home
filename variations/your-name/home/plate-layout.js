// Composes the name plates for reading (plates.js): each starts where its district projects, is pulled inside the
// frame and under the nav, is moved off the copy, and is nudged apart from its neighbours; nearer (larger) plates
// hold their place and farther ones give way. A plate that still cannot be placed cleanly is left out.
// items: { p: { w, h }, o, x, y, ang, scale } in; lx, ly (the composed centre) and o (0 when left out) out.
const GAP = 12, EDGE = 12;

function box(it, string){
  const r = Math.abs(it.ang) * Math.PI / 180;
  const hw = it.scale * (it.p.w * Math.cos(r) + it.p.h * Math.sin(r)) / 2;
  const hh = it.scale * (it.p.w * Math.sin(r) + it.p.h * Math.cos(r)) / 2;
  return { hw, hh, up: hh + it.scale * string };
}
const rectOf = (it) => ({ l: it.lx - it.b.hw, r: it.lx + it.b.hw, t: it.ly - it.b.up, b: it.ly + it.b.hh });

function clampIn(it, w, h, top){
  it.lx = Math.min(Math.max(it.lx, it.b.hw + EDGE), w - it.b.hw - EDGE);
  it.ly = Math.min(Math.max(it.ly, top + it.b.up), h - it.b.hh - EDGE);
}

// the smallest move that takes the plate off rect a (with a gap)
function pushOff(it, a, gap){
  const r = rectOf(it);
  if (r.r <= a.left - gap || r.l >= a.right + gap || r.b <= a.top - gap || r.t >= a.bottom + gap) return false;
  const moves = [
    [0, a.top - gap - r.b], [0, a.bottom + gap - r.t],
    [a.left - gap - r.r, 0], [a.right + gap - r.l, 0],
  ];
  moves.sort((m, n) => Math.hypot(...m) - Math.hypot(...n));
  it.lx += moves[0][0]; it.ly += moves[0][1];
  return true;
}

function overlap(a, b){
  const x = Math.min(a.r, b.r) - Math.max(a.l, b.l), y = Math.min(a.b, b.b) - Math.max(a.t, b.t);
  return x > 0 && y > 0 ? [x, y] : null;
}

const pad = (a) => ({ left: a.left - 24, right: a.right + 24, top: a.top - 18, bottom: a.bottom + 18 });

// whether a composed plate, shown with its centre at (x, y), would touch the copy (plates.js hides it while it does)
export function touchesCopy(it, x, y, avoid){
  if (!avoid || !it.b) return false;
  const c = pad(avoid);
  return x + it.b.hw > c.left && x - it.b.hw < c.right && y + it.b.hh > c.top && y - it.b.up < c.bottom;
}

export function composePlates(items, { w, h, top, avoid, string }){
  const live = items.filter((it) => it.o > 0);
  live.forEach((it) => {
    it.b = box(it, string);
    it.lx = it.x; it.ly = it.y;
    // too wide for the frame, or hanging well outside it: left out
    if (2 * it.b.hw + 2 * EDGE > w || it.x < -0.2 * w || it.x > 1.2 * w || it.y < -0.15 * h || it.y > 1.2 * h) it.o = 0;
  });
  const order = live.filter((it) => it.o > 0).sort((a, b) => b.scale - a.scale);
  const copy = avoid ? pad(avoid) : null;
  for (let pass = 0; pass < 16; pass++){
    order.forEach((it) => { clampIn(it, w, h, top); if (copy) pushOff(it, copy, 0); });
    let moved = false;
    for (let i = 0; i < order.length; i++){
      for (let j = i + 1; j < order.length; j++){
        const a = order[i], b = order[j];
        const ov = overlap(rectOf(a), rectOf(b));
        if (!ov) continue;
        moved = true;
        // the nearer plate gives a little, the farther one most of the way
        const [ox, oy] = [ov[0] + GAP, ov[1] + GAP];
        if (ox < oy){ const s = Math.sign(b.lx - a.lx) || 1; a.lx -= s * ox * 0.25; b.lx += s * ox * 0.75; }
        else { const s = Math.sign(b.ly - a.ly) || 1; a.ly -= s * oy * 0.25; b.ly += s * oy * 0.75; }
      }
    }
    if (!moved) break;
  }
  // last word: clamp, then leave out any plate still on the copy or on a nearer plate
  const kept = [];
  order.forEach((it) => {
    clampIn(it, w, h, top);
    const r = rectOf(it);
    const onCopy = copy && overlap(r, { l: copy.left, r: copy.right, t: copy.top, b: copy.bottom });
    if (onCopy || kept.some((k) => overlap(r, rectOf(k)))){ it.o = 0; return; }
    kept.push(it);
  });
}
