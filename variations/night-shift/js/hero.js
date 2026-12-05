// Go home: the switch on your desk. Pressing it puts your lamp out (a short flicker, then dark), lifts the camera
// away like a plane taking off, and the whole city brightens a stop in a crest of light running out from your desk.
// Pressing it again brings you back to work.
import * as THREE from 'three';
import { W } from '../scene/world.js';
import { flicker } from '../scene/clock.js';

const ease = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
export function setupHero(root, frozen){
  const btn = root.querySelector('.switch');
  const status = root.querySelector('.switch-status');
  const st = { home: false, t0: -1e9, lamp: 1, away: 0, wave: [-1, 0], cityLift: 0 };
  let now = 0;
  function set(home){
    st.home = home; st.t0 = frozen ? now - 60 : now;
    root.classList.add('used');
  }
  btn.addEventListener('click', () => set(!st.home));
  // the anchor: the front right corner of your desk's top
  // (at 18:00 it slides in along the front edge, clear of your lamp: k = 1)
  const C0 = new THREE.Vector3(W.SOFF + 0.62 * W.OWN, -W.RW + W.DESK_TOP * W.OWN, W.Z0 + 0.5 * W.OWN);
  const C = new THREE.Vector3();
  const q = [0, 0];
  let lastT = '', lastO = '', lastReplay = null, lastLever = '';
  return {
    state: st,
    toggle: () => set(!st.home),
    update(dt, time){
      now = time;
      const a = time - st.t0;
      if (st.home){
        st.lamp = flicker(a);
        st.away = ease(clamp01((a - 0.35) / 2.6));
        st.cityLift = ease(clamp01((a - 0.3) / 0.9));
        // the crest: from your desk to the horizon in a few seconds, accelerating
        const w = a - 0.3;
        st.wave[0] = w > 0 ? 40 * w + 260 * w * w : -1;
        st.wave[1] = w > 0 ? Math.exp(-w / 2.2) * Math.min(w / 0.2, 1) : 0;
      } else {
        st.lamp = clamp01(a / 0.15);
        st.away = 1 - ease(clamp01(a / 1.6));
        st.cityLift = 1 - ease(clamp01(a / 0.8));
        st.wave[0] = -1; st.wave[1] = 0;
      }
    },
    // keep the switch on your desk; it fades out as the page scrolls on. lever: null = yours to throw; true/false =
    // the night track throws it for you at 18:00 (and it is not pressable there)
    place(scene, opacity, lever, k){
      C.copy(C0); C.x -= 0.3 * W.OWN * k * k * (3 - 2 * k);
      const replay = lever !== null;
      if (replay !== lastReplay){ lastReplay = replay; root.classList.toggle('replay', replay); btn.tabIndex = replay ? -1 : 0; }
      const shown = String(replay ? lever : st.home);
      if (shown !== lastLever){ lastLever = shown; btn.setAttribute('aria-checked', shown); status.textContent = shown === 'true' ? 'Good night.' : ''; }
      const [w, h] = scene.size;
      const p = scene.project(C, q);
      const o = p && opacity > 0.02 ? opacity : 0;
      const ok = o.toFixed(2);
      if (ok !== lastO){ lastO = ok; root.style.opacity = ok; root.style.visibility = o > 0 ? 'visible' : 'hidden'; }
      if (!p || !o) return;
      const bw = root.offsetWidth, bh = root.offsetHeight;
      const x = Math.min(Math.max(p[0] - bw / 2, 10), w - bw - 10), y = Math.min(Math.max(p[1] - bh * 0.62, 10), h - bh - 10);
      const t = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      if (t !== lastT){ lastT = t; root.style.transform = t; }
    },
  };
}
