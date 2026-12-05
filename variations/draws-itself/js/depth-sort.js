// Occlusion order for axis-aligned boxes that do not overlap (desk parts): back to front, so painting in this order
// lets every nearer part hide what it stands in front of. Two boxes are ordered only if their pictures overlap; for
// such a pair, any axis on which they are apart gives the order when the eye is beyond the nearer one's side of the
// gap (a box on the eye's side of a separating plane can never be hidden by the one behind it).
const EPS = 1e-6;

function before(a, b, eye){
  for (let k = 0; k < 3; k++){
    if (a.hi[k] <= b.lo[k] + EPS){ if (eye[k] >= b.lo[k]) return 1; if (eye[k] <= a.hi[k]) return -1; }
    if (b.hi[k] <= a.lo[k] + EPS){ if (eye[k] >= a.lo[k]) return -1; if (eye[k] <= b.hi[k]) return 1; }
  }
  return 0;
}

function screenBox(b, proj){
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < 8; i++){
    const p = proj([i & 1 ? b.hi[0] : b.lo[0], i & 2 ? b.hi[1] : b.lo[1], i & 4 ? b.hi[2] : b.lo[2]]);
    x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
  }
  return [x0, y0, x1, y1];
}

export function occlusionOrder(boxes, eye, proj){
  const n = boxes.length;
  const rect = boxes.map((b) => screenBox(b, proj));
  const dist = boxes.map((b) => Math.hypot((b.lo[0] + b.hi[0]) / 2 - eye[0], (b.lo[1] + b.hi[1]) / 2 - eye[1], (b.lo[2] + b.hi[2]) / 2 - eye[2]));
  const after = boxes.map(() => []), deg = new Array(n).fill(0);
  for (let i = 0; i < n; i++){
    for (let j = i + 1; j < n; j++){
      const a = rect[i], b = rect[j];
      if (a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1]) continue;
      const o = before(boxes[i], boxes[j], eye);
      if (o > 0){ after[i].push(j); deg[j]++; }
      else if (o < 0){ after[j].push(i); deg[i]++; }
    }
  }
  // Kahn's order, the farthest ready box first; a cycle (none arise for separate desks) is broken at its farthest box
  const out = [], done = new Array(n).fill(false);
  while (out.length < n){
    let pick = -1;
    for (let i = 0; i < n; i++) if (!done[i] && deg[i] === 0 && (pick < 0 || dist[i] > dist[pick])) pick = i;
    if (pick < 0) for (let i = 0; i < n; i++) if (!done[i] && (pick < 0 || dist[i] > dist[pick])) pick = i;
    done[pick] = true; out.push(boxes[pick]);
    for (const j of after[pick]) deg[j]--;
  }
  return out;
}
