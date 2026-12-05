// The sweep between paper and ink, mirrored from night-glsl.js for the page: the night amount at a point, and the
// sweep's outline as a CSS polygon, so text over the canvas turns exactly where the scene does.
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
// none while the sweep is small (a clean circle), a gentle wave once it is wide (R and H in device px)
const rag = (a, R, H) => smooth(0.12, 0.6, R / Math.max(H, 1)) * (0.022 * Math.sin(a * 5 + 0.6) + 0.012 * Math.sin(a * 11 - 1.3));

// cx, cy, R in device px with y up (the shader's frame); x, y in the same frame
export function nightAt(x, y, cx, cy, R, A, B, H){
  if (R < 0) return A;
  const dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx);
  const e = 0.02 * R + 2.5;
  const d = Math.hypot(dx, dy) - R - R * rag(a, R, H);
  const t = Math.min(Math.max((d + e) / (2 * e), 0), 1);
  const inside = 1 - t * t * (3 - 2 * t);
  return A + (B - A) * inside;
}

// the sweep's edge (its middle) as polygon() in CSS px, for an element whose box starts at (ox, oy) CSS px
export function wipePolygon(cx, cy, R, dpr, H, ox, oy){
  const pts = [];
  const N = 96;
  for (let i = 0; i < N; i++){
    const a = (i / N) * Math.PI * 2;
    const r = R * (1 + rag(a, R, H * dpr));
    const x = (cx + r * Math.cos(a)) / dpr - ox;
    const y = (H - (cy + r * Math.sin(a)) / dpr) - oy;
    pts.push(`${x.toFixed(1)}px ${y.toFixed(1)}px`);
  }
  return `polygon(${pts.join(',')})`;
}
