// The two controls that sit on the paper: the Approve button laid exactly over the one printed on the folded sheet
// (pressing it springs the company back up), and the grips on the creases in "Change any of it." (dragging one moves
// the fold, and the city re-spaces itself either side).
import * as THREE from 'three';
import { XS0, T, COVER } from './layout.js';

const MIN_W = 0.72;   // the narrowest a panel may be squeezed

export function createOverlays({ sheet, camera, moments, still }) {
  const approve = document.getElementById('approve-live');
  const grips = [...document.querySelectorAll('.grip')];
  const creaseSvg = document.querySelector('.creases');
  const lines = [...creaseSvg.querySelectorAll('line')];
  const v = new THREE.Vector3(), w = new THREE.Vector3();
  let touched = false;
  const drag = { line: -1 };

  approve.addEventListener('click', () => moments.approve());

  function screen(p) {
    v.copy(p).project(camera);
    return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z];
  }

  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function setLine(line, x) {
    const lo = sheet.xs[line - 1] + MIN_W, hi = sheet.xs[line + 1] - MIN_W;
    sheet.xs[line] = Math.min(hi, Math.max(lo, x));
    sheet.rebuild();
  }
  grips.forEach((g) => {
    const line = Number(g.dataset.line);
    const mark = (on) => lines[line - 1].classList.toggle('is-on', on);
    g.addEventListener('pointerenter', () => mark(true));
    g.addEventListener('pointerleave', () => { if (drag.line !== line) mark(false); });
    g.addEventListener('focus', () => mark(true));
    g.addEventListener('blur', () => mark(false));
    g.addEventListener('pointerdown', (e) => { drag.line = line; touched = true; g.setPointerCapture(e.pointerId); g.classList.add('is-drag'); mark(true); e.preventDefault(); });
    g.addEventListener('pointermove', (e) => {
      if (drag.line !== line) return;
      ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(plane, w)) setLine(line, w.x);
    });
    const end = () => { drag.line = -1; g.classList.remove('is-drag'); mark(g.matches(':hover, :focus-visible')); };
    g.addEventListener('pointerup', end);
    g.addEventListener('pointercancel', end);
    g.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      touched = true; e.preventDefault();
      setLine(line, sheet.xs[line] + (e.key === 'ArrowLeft' ? -0.12 : 0.12));
    });
  });

  return {
    // the creases: free in "Change any of it." (and shown moving once if nobody has touched them); back home outside it
    creases(t, dt) {
      if (drag.line >= 0) return;
      const inBeat = t > 3.02 && t < 3.98;
      let moved = false;
      for (let line = 1; line <= 3; line++) {
        let goal = XS0[line];
        if (inBeat && touched) continue;
        if (inBeat && line === 2) goal = XS0[2] + 0.62 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 3.12) / 0.7)));
        const k = still ? 1 : 1 - Math.exp(-dt * 7);
        const x = sheet.xs[line] + (goal - sheet.xs[line]) * k;
        if (Math.abs(x - sheet.xs[line]) > 1e-4) { sheet.xs[line] = x; moved = true; }
      }
      if (!inBeat) touched = false;
      if (moved) sheet.rebuild();
    },
    update(t, standing) {
      // Approve: over the printed one, once the sheet is folded down to it
      const folded = sheet.flatness() < 0.02 && standing < 0.05;
      const showA = t > 4.86 && t < 5 && folded && !moments.bursting();
      approve.hidden = !showA;
      if (showA) {
        const cell = sheet.cell(COVER.c, COVER.r), [x0, z0, x1, z1] = sheet.bounds(COVER.c, COVER.r);
        const at = (u, vv) => screen(cell.node.localToWorld(new THREE.Vector3(x0 + u * (x1 - x0), -T / 2, z0 + vv * (z1 - z0))));
        const c = at(0.5, 0.653), a = at(0.5 - 0.156, 0.653), b = at(0.5, 0.653 + 0.068);
        const wpx = Math.hypot(c[0] - a[0], c[1] - a[1]) * 2, hpx = Math.hypot(b[0] - c[0], b[1] - c[1]) * 2;
        approve.style.transform = `translate(${c[0] - wpx / 2}px, ${c[1] - hpx / 2}px)`;
        approve.style.width = `${wpx}px`; approve.style.height = `${hpx}px`;
        approve.style.fontSize = `${hpx * 0.52}px`;
      }
      // crease grips: where each movable crease crosses the front fold, with the crease itself drawn in vermilion
      // from the back of the sheet to the front, so it is plain what moves
      const showG = t > 3.05 && t < 3.95 && sheet.flatness() > 0.98;
      creaseSvg.style.display = showG ? 'block' : 'none';
      grips.forEach((g) => {
        g.hidden = !showG;
        if (!showG) return;
        const line = Number(g.dataset.line), x = sheet.xs[line];
        const p = screen(v.set(x, 0.02, sheet.zs[2] + 0.02));
        // a grip the frame would cut (the phone sees only the middle crease) is not offered
        const inside = p[0] > 34 && p[0] < innerWidth - 34;
        g.hidden = !inside;
        lines[line - 1].style.display = inside ? '' : 'none';
        g.style.transform = `translate(${p[0]}px, ${p[1]}px)`;
        const a = screen(v.set(x, 0.012, sheet.zs[0] + 0.03)), b = screen(v.set(x, 0.012, sheet.zs[3] - 0.03));
        const el = lines[line - 1];
        el.setAttribute('x1', a[0].toFixed(1)); el.setAttribute('y1', a[1].toFixed(1));
        el.setAttribute('x2', b[0].toFixed(1)); el.setAttribute('y2', b[1].toFixed(1));
      });
    },
  };
}
