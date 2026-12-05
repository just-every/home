// The sweep between paper and ink, mirrored from night-glsl.js for the page: the night amount at a point, so the
// header turns part by part exactly where the scene does.
const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
// none while the sweep is small (a clean circle), a gentle wave once it is wide (R and H in device px)
const rag = (a, R, H) => smooth(0.12, 0.6, R / Math.max(H, 1)) * (0.022 * Math.sin(a * 5 + 0.6) + 0.012 * Math.sin(a * 11 - 1.3));

// the held copy box (clear-glsl.js clearMask with night-glsl.js holdMask's 50 px feather): 1 inside; r = [x0, y0, x1, y1]
function holdMask(x, y, r){
  const hx = 0.5 * (r[2] - r[0]) * 1.22 + 12, hy = 0.5 * (r[3] - r[1]) * 1.22 + 12;
  const qx = Math.abs(x - 0.5 * (r[0] + r[2])) / Math.max(hx, 1), qy = Math.abs(y - 0.5 * (r[1] + r[3])) / Math.max(hy, 1);
  const d = Math.sqrt(Math.sqrt(qx ** 4 + qy ** 4));
  return 1 - smooth(1, 1 + 50 / Math.max(Math.min(hx, hy), 1), d);
}
// cx, cy, R in device px with y up (the shader's frame); x, y in the same frame; hold: the held copy box (uHold,
// uHoldRect) or null
export function nightAt(x, y, cx, cy, R, A, B, H, hold){
  if (R < 0) return A;
  const dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx);
  const e = 0.02 * R + 2.5;
  const d = Math.hypot(dx, dy) - R - R * rag(a, R, H);
  const t = Math.min(Math.max((d + e) / (2 * e), 0), 1);
  let inside = 1 - t * t * (3 - 2 * t);
  if (hold && hold.t >= 0) inside += (hold.t - inside) * holdMask(x, y, hold.rect);
  return A + (B - A) * inside;
}
