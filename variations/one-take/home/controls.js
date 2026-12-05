// Approve / Reject: two real buttons placed with the waiting sheet (to its right, or below it when the
// screen is too narrow), shown only while the sheet waits on your desk and the camera is over it.
import * as THREE from 'three';
import { projectPx } from './lens.js';

export function setupControls({ root, status, desk, getTime, onApprove }){
  const approve = root.querySelector('[data-decide="approve"]');
  const reject = root.querySelector('[data-decide="reject"]');
  const say = { approve: 'Approved.', reject: 'Rejected. The page goes back.' };
  for (const b of [approve, reject]){
    b.addEventListener('click', () => {
      if (desk.decide(b.dataset.decide, getTime())){
        status.textContent = say[b.dataset.decide];
        if (b.dataset.decide === 'approve' && onApprove) onApprove();
      }
    });
  }

  const corner = new THREE.Vector3(), q0 = [0, 0];
  let shown = null, layout = null, lastT = '';
  return {
    update(camera, w, h, amount){
      const on = amount > 0.5 && desk.canDecide() && desk.waiting.visible;
      if (on !== shown){ shown = on; root.classList.toggle('on', on); }
      if (!on) return;
      // the sheet's projected outline
      const sheet = desk.waiting;
      sheet.updateMatrixWorld();
      if (!sheet.geometry.boundingBox) sheet.geometry.computeBoundingBox();
      const bb = sheet.geometry.boundingBox;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const x of [bb.min.x, bb.max.x]) for (const z of [bb.min.z, bb.max.z]){
        corner.set(x, 0, z).applyMatrix4(sheet.matrixWorld);
        const q = projectPx(camera, corner, w, h, q0);
        if (!q) continue;
        x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
      }
      if (x1 < x0) return;
      const side = x1 + 20 + (root.offsetWidth || 130) < w - 12;
      const want = side ? 'side' : 'below';
      if (want !== layout){ layout = want; root.dataset.layout = want; }
      const gw = root.offsetWidth, gh = root.offsetHeight;
      const left = side ? x1 + 20 : Math.min(Math.max((x0 + x1) / 2 - gw / 2, 12), w - gw - 12);
      const top = side ? (y0 + y1) / 2 - gh / 2 : Math.min(y1 + 14, h - gh - 12);
      const t = `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px)`;
      if (t !== lastT){ lastT = t; root.style.transform = t; }
    },
  };
}
