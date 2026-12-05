// The hand on the paper: the pointer tilts the view a touch, and lifts the department cards in "Under every fold"
// (a click or tap opens one).
import * as THREE from 'three';

export function createPointer(canvas, camera, { lidMeshes, onLidClick, active }) {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const state = { x: 0, y: 0, sx: 0, sy: 0, overLid: -1 };

  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = active() ? ray.intersectObjects(lidMeshes(), false)[0] : null;
    state.overLid = hit ? hit.object.userData.lid : -1;
    canvas.style.cursor = state.overLid >= 0 ? 'pointer' : '';
  }
  addEventListener('pointermove', (e) => {
    state.x = (e.clientX / innerWidth) * 2 - 1;
    state.y = (e.clientY / innerHeight) * 2 - 1;
    if (e.target === canvas) pick(e); else state.overLid = -1;
  }, { passive: true });
  canvas.addEventListener('pointerleave', () => { state.overLid = -1; });
  canvas.addEventListener('click', (e) => {
    pick(e);
    if (state.overLid >= 0) onLidClick(state.overLid);
  });
  return {
    state,
    // eased pointer position for the parallax
    step(dt) {
      const k = 1 - Math.exp(-dt * 3);
      state.sx += (state.x - state.sx) * k; state.sy += (state.y - state.sy) * k;
    },
  };
}
