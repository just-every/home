// The one Approve button. It rides the sheet that came out of the ring, once that sheet is at rest on your desk and the
// reveal copy is up; pressed, the sheet takes a seal and goes back into the ring, and its lanes run with colour
// (send.js). The live region and the reveal copy say what happened.
import * as THREE from 'three';
import { projectPx } from './lens.js';

// once approved the heading no longer asks for you: the line says what happened
const DONE_HEAD = 'All of that runs.';
const APPROVED = 'Approved. Nectar sends the refund, and every lane runs on.';

export function setupApprove({ root, status, head, line, send, getTime }){
  const btn = root.querySelector('button');
  const ask = line.innerHTML, askHead = head.innerHTML;
  let on = null, lastT = '', answered = false;
  const c = new THREE.Vector3(), q = [0, 0], m = {};

  // projected width of the flat sheet (local x across, z near to far), and where its button point lands
  function measure(mesh, camera, w, h, out){
    mesh.updateMatrixWorld();
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    let x0 = 1e9, x1 = -1e9, n = 0;
    for (const x of [bb.min.x, bb.max.x]) for (const z of [bb.min.z, bb.max.z]){
      if (!projectPx(camera, c.set(x, 0, z).applyMatrix4(mesh.matrixWorld), w, h, q)) continue;
      n++; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]);
    }
    // the button sits low on the sheet, centred
    const zb = bb.max.z - 0.3 * (bb.max.z - bb.min.z);
    const at = projectPx(camera, c.set(0, 0, zb).applyMatrix4(mesh.matrixWorld), w, h, q);
    out.w = n === 4 ? x1 - x0 : 0;
    out.x = at ? at[0] : -1e4; out.y = at ? at[1] : -1e4;
    return out;
  }

  function press(){
    if (!send.approve(getTime())) return;
    answered = true;
    status.textContent = APPROVED;
    line.textContent = APPROVED;
    head.textContent = DONE_HEAD;
    root.classList.add('done');
    btn.textContent = 'Approved';
  }
  btn.addEventListener('click', press);

  return {
    press,
    update(camera, w, h, revealUp){
      // scrolled back and out again: the sheet asks again
      if (answered && !send.approved()){
        answered = false; line.innerHTML = ask; head.innerHTML = askHead; status.textContent = '';
        root.classList.remove('done'); btn.textContent = 'Approve';
      }
      measure(send.sheet, camera, w, h, m);
      // it stays on the sheet, marked Approved, while the seal is pressed on, and leaves with the sheet
      const ready = send.settled() || send.sealing(getTime());
      const isOn = revealUp && ready && send.sheet.visible && m.w > Math.min(120, w * 0.2);
      if (isOn !== on){ on = isOn; root.classList.toggle('on', on); }
      if (!isOn) return;
      // never under a finger's size on a phone
      const k = Math.min(Math.max(m.w / 300, w < 600 ? 1 : 0.7), 1.6);
      const t = `translate(${m.x.toFixed(1)}px, ${m.y.toFixed(1)}px) translate(-50%, -50%) scale(${k.toFixed(3)})`;
      if (t !== lastT){ lastT = t; root.style.transform = t; }
    },
  };
}
