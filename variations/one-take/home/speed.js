// How fast the ride is going, and where it is heading on screen: drives the post pass's smear and the speed-lines
// raking in from the frame's corners (post.js), the camera's rail rattle (flight.js), the lens's rush and the
// envelope's streak. Scroll is the throttle, so all of it is zero the moment the scroll rests, and nothing of it
// runs under reduced motion or ?still=1.
import * as THREE from 'three';

// how much of the ride's speed the stretch at p is allowed to show: the launch down the aisle some, the lift and
// the held breath over the vault almost none, the drop all of it, the run out a little, the desk and the close none
const THRILL = [[0, 0], [0.03, 0.45], [0.2, 0.45], [0.245, 0.08], [0.5, 0.12], [0.53, 1], [0.64, 1], [0.7, 0.35], [0.76, 0], [1, 0]];
export function thrillAt(p){
  let i = 0;
  while (i < THRILL.length - 2 && p > THRILL[i + 1][0]) i++;
  const [a, va] = THRILL[i], [b, vb] = THRILL[i + 1];
  const t = Math.min(Math.max((p - a) / (b - a), 0), 1);
  return va + (vb - va) * t * t * (3 - 2 * t);
}
// metres per second of camera travel where the speed effects begin, and where they are full: a wheel or a finger
// at an ordinary pace puts the drop well past the start (it is the page's fastest stretch, ~1,250 m of track per
// unit of scroll)
const V0 = 20, V1 = 110;

export function setupSpeed(u){
  const prev = new THREE.Vector3(), vel = new THREE.Vector3(), fwd = new THREE.Vector3(), tmp = new THREE.Vector3();
  let has = false, v = 0, kick = 0, rattle = 0;
  return {
    get kick(){ return kick; },
    get rattle(){ return rattle; },
    update(camera, dt, dir, frozen, boost = 0, p = 0){
      if (!has){ prev.copy(camera.position); has = true; }
      const raw = dt > 1e-4 ? tmp.copy(camera.position).sub(prev).length() / dt : 0;
      if (dt > 1e-4) vel.copy(camera.position).sub(prev);
      prev.copy(camera.position);
      v += (raw - v) * Math.min(dt * 7, 1);
      const s = frozen ? 0 : Math.min(Math.max((v - V0) / (V1 - V0), 0), 1) * thrillAt(p);
      u.uSpeed.value = Math.max(s, 0.32 * boost);
      u.uDir.value = dir;
      // the heading: where the camera's motion points (or, in reverse, where it came from), else straight ahead
      camera.getWorldDirection(fwd);
      if (vel.lengthSq() > 1e-8){
        tmp.copy(vel).normalize().multiplyScalar(dir);
        if (tmp.dot(fwd) > 0.2) fwd.copy(tmp);
      }
      tmp.copy(camera.position).addScaledVector(fwd, 100).project(camera);
      u.uFlow.value.set(tmp.x * 0.5 + 0.5, tmp.y * 0.5 + 0.5);
      kick += (s - kick) * Math.min(dt * 3, 1);
      rattle += (s - rattle) * Math.min(dt * 10, 1);
      return v;
    },
  };
}
