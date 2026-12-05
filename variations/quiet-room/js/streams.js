// The ribbons: each leaving card pours its tool's colour behind it as a soft tapered ribbon (drawn multiplied into the
// page, so it stains the paper and the ink like wet colour rather than lying on top as a flat stroke). Where a card
// lands it leaves a soft pool of that colour on the desk floor, which settles and dries away.
// One 2D canvas over the hero, drawn only while something is in the air.
import { vividParts } from './crowd-data.js';

const TRAIL = 44;

export function makeStreams(canvas){
  const ctx = canvas.getContext('2d');
  let W = 0, H = 0, dpr = 1;
  const trails = new Map();   // item -> ring of recent positions
  const pools = [];
  function size(){
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth; H = canvas.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  }
  const hsl = (c, a, dl = 0) => `hsl(${c[0]} ${c[1]}% ${c[2] + dl}% / ${a})`;
  const ease = (x) => 1 - (1 - x) * (1 - x);
  return {
    size,
    reset(){ trails.clear(); pools.length = 0; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height); },
    // note where an item is now (called each frame while it flies)
    track(it, x, y, s){
      if (!it.ribbon) it.ribbon = vividParts(it.c);
      let t = trails.get(it);
      if (!t){ t = []; trails.set(it, t); }
      t.unshift({ x, y, s });
      if (t.length > TRAIL) t.pop();
    },
    land(it){
      const c = it.ribbon || vividParts(it.c), r = Math.min(Math.max(it.w * 0.2, 12), 34) * (W < 760 ? 0.8 : 1);
      pools.push({ x: it.tx, y: it.ty, age: 0, max: 0.55, r, c });
    },
    // draw this frame; trails of items that have landed draw back in to where they landed
    draw(dt, landed){
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.lineJoin = 'round';
      // pools first, so the ribbons run into them
      for (let i = pools.length - 1; i >= 0; i--){
        const p = pools[i];
        p.age += dt;
        if (p.age > p.max){ pools.splice(i, 1); continue; }
        const u = p.age / p.max, grow = ease(Math.min(p.age / 0.4, 1)), a = Math.pow(1 - u, 1.4);
        const rx = p.r * (0.4 + 0.6 * grow), ry = rx * 0.34;
        ctx.save(); ctx.translate(p.x, p.y); ctx.scale(1, ry / rx);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
        g.addColorStop(0, hsl(p.c, 0.5 * a)); g.addColorStop(0.6, hsl(p.c, 0.28 * a)); g.addColorStop(1, hsl(p.c, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 6.2832); ctx.fill(); ctx.restore();
      }
      for (const [it, t] of trails){
        if (landed.has(it)){ t.pop(); t.pop(); t.pop(); t.pop(); if (t.length < 3){ trails.delete(it); continue; } }
        const n = t.length;
        if (n < 3) continue;
        const base = (it.kind === 'tab' ? 6 : Math.min(Math.max(it.w * 0.17, 11), 30)) * (W < 760 ? 0.8 : 1);
        const wmax = base * (0.6 + 0.4 * Math.min(t[0].s * 1.3, 1));
        const L = [], R = [];
        for (let k = 0; k < n; k++){
          const a = t[Math.max(k - 1, 0)], b = t[Math.min(k + 1, n - 1)];
          let tx = a.x - b.x, ty = a.y - b.y; const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
          const f = 1 - k / (n - 1), w = wmax * Math.pow(f, 0.7) * 0.5;
          L.push({ x: t[k].x - ty * w, y: t[k].y + tx * w }); R.push({ x: t[k].x + ty * w, y: t[k].y - tx * w });
        }
        const head = t[0], tail = t[n - 1];
        const g = ctx.createLinearGradient(head.x, head.y, tail.x, tail.y);
        g.addColorStop(0, hsl(it.ribbon, 0.78)); g.addColorStop(0.55, hsl(it.ribbon, 0.5)); g.addColorStop(1, hsl(it.ribbon, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(L[0].x, L[0].y);
        for (let k = 1; k < n - 1; k++) ctx.quadraticCurveTo(L[k].x, L[k].y, (L[k].x + L[k + 1].x) / 2, (L[k].y + L[k + 1].y) / 2);
        ctx.lineTo(L[n - 1].x, L[n - 1].y); ctx.lineTo(R[n - 1].x, R[n - 1].y);
        for (let k = n - 2; k > 0; k--) ctx.quadraticCurveTo(R[k].x, R[k].y, (R[k].x + R[k - 1].x) / 2, (R[k].y + R[k - 1].y) / 2);
        ctx.lineTo(R[0].x, R[0].y);
        ctx.closePath(); ctx.fill();
      }
      return trails.size > 0 || pools.length > 0;
    },
  };
}
