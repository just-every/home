// The seven day heads over the hero: real buttons laid on the far end of the packed week, each as wide as its column
// looks from here. They carry the days' names (the baked ones on the sheet are for the flight), and pressing one sends
// that day away. Hovering one, or the day itself, is the same hover.
import * as THREE from 'three';
import { CAL } from './layout.js';

const v = new THREE.Vector3();
const toPx = (camera, w, h, x, z) => { v.set(x, CAL.y + 0.012, z).project(camera); return [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * h]; };

export function setupChips({ onPress, onHover }){
  const row = document.getElementById('wk-heads');
  const chips = [...row.querySelectorAll('button')];
  const zMid = 0.5 * (CAL.zHead0 + CAL.zFar);
  const last = chips.map(() => '');
  chips.forEach((c, d) => {
    c.addEventListener('click', () => onPress(d));
    c.addEventListener('pointerenter', () => onHover(d));
    c.addEventListener('pointerleave', () => onHover(-1));
    c.addEventListener('focus', () => onHover(d));
    c.addEventListener('blur', () => onHover(-1));
  });
  let shown = false;
  return {
    // lay the chips on the sheet's far end; amount 0..1 is how visible the row is, gone[d] how far each day has gone
    update(camera, w, h, amount, gone, hot){
      const on = amount > 0.01;
      if (on !== shown){ shown = on; row.style.visibility = on ? 'visible' : 'hidden'; }
      if (!on) return;
      row.style.opacity = amount.toFixed(3);
      for (let d = 0; d < 7; d++){
        const x0 = CAL.x0 + d * CAL.colW, x1 = x0 + CAL.colW;
        const [a, y] = toPx(camera, w, h, x0, zMid), [b] = toPx(camera, w, h, x1, zMid);
        const cw = Math.abs(b - a), cx = 0.5 * (a + b);
        const key = `${cx.toFixed(1)}|${y.toFixed(1)}|${cw.toFixed(1)}`;
        if (key !== last[d]){
          last[d] = key;
          const c = chips[d];
          c.style.setProperty('--w', Math.max(cw - 6, 22).toFixed(1) + 'px');
          c.style.setProperty('--fs', Math.min(Math.max(cw * 0.3, 11), 18).toFixed(1) + 'px');
          c.style.transform = `translate(${(cx).toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
        }
        chips[d].classList.toggle('is-gone', gone[d] > 0.5);
        chips[d].classList.toggle('is-hot', d === hot);
      }
    },
  };
}
