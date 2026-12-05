// The stop label: at the two stops the headline names (Support found the bug; Billing sent the refund), a label
// with that department's mark rides just above the envelope, so the words at the side point at the picture.
import { projectPx } from './lens.js';
import { clearOfCopy } from './avoid.js';

const STOPS = [
  { a: 0.085, b: 0.215, name: 'Support', tool: 'happytohelp', ink: '#3d876e' },
  { a: 0.585, b: 0.675, name: 'Billing', tool: 'nectar', ink: '#b08739' },
];

export function setupStopTag(layer){
  const el = document.createElement('div');
  el.className = 'stop-tag';
  el.innerHTML = '<img alt="" width="24" height="24"><span></span>';
  layer.appendChild(el);
  const img = el.querySelector('img'), label = el.querySelector('span');
  let cur = -1, shown = false;
  const q2 = [0, 0];
  const box = { left: 0, right: 0, top: 0, bottom: 0 };
  return {
    // the label's box on screen while it shows (the district tags keep clear of it), else null
    rect: null,
    update(p, camera, envPos, w, h, hide, copy){
      const i = hide ? -1 : STOPS.findIndex((s) => p >= s.a && p < s.b);
      if (i !== cur && i >= 0){
        img.src = `/marks/${STOPS[i].tool}.svg`;
        label.textContent = STOPS[i].name;
        el.style.setProperty('--c', STOPS[i].ink);
      }
      cur = i;
      const q = i >= 0 ? projectPx(camera, envPos, w, h, q2) : null;
      const hw = 0.5 * (el.offsetWidth || 110), hh = el.offsetHeight || 40;
      const on = !!q && q[0] > 60 && q[0] < w - 60 && q[1] > 110 && q[1] < h - 20 && clearOfCopy(copy, q[0], q[1] - 26 - hh / 2, hw, hh / 2);
      if (on !== shown){ shown = on; el.classList.toggle('on', on); }
      if (on) el.style.transform = `translate(${q[0].toFixed(1)}px, ${(q[1] - 26).toFixed(1)}px) translate(-50%, -100%)`;
      if (on){ box.left = q[0] - hw; box.right = q[0] + hw; box.top = q[1] - 26 - hh; box.bottom = q[1] - 26; }
      this.rect = on ? box : null;
      return i >= 0 ? STOPS[i].name : null;
    },
  };
}
