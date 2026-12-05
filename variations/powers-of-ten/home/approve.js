// The one Approve button. It rides whichever sheet is big enough on screen to carry it: your waiting sheet in the
// hall, or the same sheet at the scale of a field beside the ring on your desk. Pressed in the hall it signs the
// sheet (a ring of answers runs out through the hall, desk.js); pressed at the largest scale it floods every lane of
// the ring with its colour.
import * as THREE from 'three';
import { projectPx } from './lens.js';

export function setupApprove({ root, status, desk, macro, getTime }){
  const btn = root.querySelector('button');
  let on = null, which = null, lastT = '', undo = 0;
  const c = new THREE.Vector3(), q = [0, 0];

  // projected width of a flat sheet (local x across, z near to far), and where its button point lands
  function measure(mesh, camera, w, h, out){
    mesh.updateMatrixWorld();
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0;
    for (const x of [bb.min.x, bb.max.x]) for (const z of [bb.min.z, bb.max.z]){
      if (!projectPx(camera, c.set(x, 0, z).applyMatrix4(mesh.matrixWorld), w, h, q)) continue;
      n++; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
    }
    // the button sits low on the sheet, centred
    const zb = bb.max.z - 0.3 * (bb.max.z - bb.min.z);
    const at = projectPx(camera, c.set(0, 0, zb).applyMatrix4(mesh.matrixWorld), w, h, q);
    out.w = n === 4 ? x1 - x0 : 0;
    out.x = at ? at[0] : -1e4; out.y = at ? at[1] : -1e4;
    out.box = [x0, y0, x1, y1];
    return out;
  }
  const small = {}, big = {};

  function press(){
    const time = getTime();
    if (which === 'small'){
      if (desk.decide('approve', time)) status.textContent = 'Approved. The work moves on.';
    } else if (which === 'big'){
      macro.own.uFlood.value.set(time, 1);
      status.textContent = 'Approved. Every lane of the company is moving.';
      root.classList.add('done');
      btn.textContent = 'Approved';
      clearTimeout(undo);
      undo = setTimeout(() => { root.classList.remove('done'); btn.textContent = 'Approve'; }, 2600);
    }
  }
  btn.addEventListener('click', press);

  return {
    press,
    update(camera, w, h, p){
      measure(desk.waiting, camera, w, h, small);
      measure(macro.sheet, camera, w, h, big);
      const sOk = small.w > 150 && desk.canDecide() && desk.waiting.visible && desk.waiting.parent.visible !== false;
      const bOk = big.w > Math.min(140, w * 0.18) && p > 0.6;
      const want = sOk ? 'small' : bOk ? 'big' : null;
      const isOn = !!want;
      if (isOn !== on){ on = isOn; root.classList.toggle('on', on); }
      if (!isOn) return;
      which = want;
      const m = want === 'small' ? small : big;
      const k = Math.min(Math.max(m.w / 300, 0.7), 1.6);
      const t = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px) translate(-50%, -50%) scale(${k.toFixed(3)})`;
      if (t !== lastT){ lastT = t; root.style.transform = t; }
    },
  };
}
