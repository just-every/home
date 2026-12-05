// The one request: a vermilion envelope the camera chases the whole way. It drops onto a Support desk on arrival,
// rides the path a few metres ahead of the camera, trails a vermilion streak as fast as it is going, and comes down
// onto your desk, where it becomes the sheet waiting for your yes.
import * as THREE from 'three';
import { envelopeAt, envelopeFrame, MARK } from './flight.js';

const VERM = new THREE.Vector3(0.878, 0.282, 0.169);

const envFrag = /* glsl */ `
uniform vec3 uVerm;
uniform float uFade;
varying vec2 vUv;
void main(){
  vec2 uv = vUv;
  vec2 fw = max(fwidth(uv), vec2(1e-5));
  // the flap: two rules from the top corners to the middle, and an ink outline round the edge
  float flap = abs(uv.y - (1.0 - 0.62 * (1.0 - abs(uv.x - 0.5) * 2.0)));
  float flapLine = 1.0 - smoothstep(0.5, 1.6, flap / fw.y);
  flapLine *= step(0.38, uv.y);
  vec2 e = min(uv, 1.0 - uv) / fw;
  float edge = 1.0 - smoothstep(0.6, 1.8, min(e.x, e.y));
  vec3 col = uVerm;
  col = mix(col, vec3(1.0, 0.93, 0.86), 0.85 * flapLine);
  col = mix(col, vec3(0.42, 0.08, 0.04), 0.7 * edge);
  if (uFade < 0.01) discard;
  gl_FragColor = vec4(col * uFade, uFade);
}
`;
const envVert = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const trailVert = /* glsl */ `
attribute float aA;
varying float vA;
void main(){ vA = aA; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }
`;
const trailFrag = /* glsl */ `
uniform vec3 uVerm;
varying float vA;
void main(){ gl_FragColor = vec4(uVerm * vA, vA); }
`;

const INTRO = { delay: 0.35, fly: 1.25 };
const HIST = 18, MAXLEN = 1.8;                       // positions remembered for the streak (about a third of a second)
const STRIPS = [[0, 0.05, 0.35], [-0.12, 0.009, 0.8], [0.12, 0.009, 0.8]];  // offset, half width, alpha

export function buildEnvelope(scene, desk){
  const geo = new THREE.PlaneGeometry(0.6, 0.4);
  geo.rotateX(-Math.PI / 2);           // lies in x/z, normal +y
  const mat = new THREE.ShaderMaterial({
    vertexShader: envVert, fragmentShader: envFrag,
    uniforms: { uVerm: { value: VERM }, uFade: { value: 1 } },
    side: THREE.DoubleSide, transparent: true, depthWrite: true, premultipliedAlpha: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'envelope';
  mesh.renderOrder = 5;
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  scene.add(mesh);

  // the streak: five strips behind it, rebuilt each frame from where it has been
  const nv = STRIPS.length * HIST * 2;
  const pos = new Float32Array(nv * 3), alpha = new Float32Array(nv);
  const idx = [];
  for (let k = 0; k < STRIPS.length; k++){
    for (let i = 0; i < HIST - 1; i++){
      const a = (k * HIST + i) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  tg.setAttribute('aA', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  tg.setIndex(idx);
  const tm = new THREE.ShaderMaterial({
    vertexShader: trailVert, fragmentShader: trailFrag, uniforms: { uVerm: { value: VERM } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
  });
  const trail = new THREE.Mesh(tg, tm);
  trail.frustumCulled = false;
  trail.renderOrder = 4;
  scene.add(trail);

  const hist = Array.from({ length: HIST }, () => new THREE.Vector3());
  let filled = 0;
  const P = new THREE.Vector3(), fwd = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3();
  const back = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(1, 1, 1);
  const from = new THREE.Vector3(), ctrl = new THREE.Vector3();
  const deskP = new THREE.Vector3(), tmp = new THREE.Vector3(), view = new THREE.Vector3(), side = new THREE.Vector3();
  const sm = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };

  const api = {
    mesh, position: P, intro: 0,
    // p: the flight; time: scene clock (the arrival drop on load); speed: m/s the camera is going
    update(p, time, speed, camera, opts = {}){
      envelopeAt(p, P);
      envelopeFrame(p, fwd, up);
      // on arrival it comes in over the camera's shoulder, fast, and lands on the Support desk with a small bounce
      const t = opts.still ? 9 : time - INTRO.delay;
      const atRest = 1 - sm(0, 0.03, p);
      api.intro = 0;
      if (t < INTRO.fly && atRest > 0){
        const a = Math.max(t, 0) / INTRO.fly, e = 1 - Math.pow(1 - a, 2.6);
        from.copy(camera.position).addScaledVector(up, 0.9).add(tmp.set(0.5, 0, 3.0));
        ctrl.copy(from).lerp(P, 0.5).addScaledVector(up, 1.4);
        // quadratic Bezier from over the shoulder to the desk
        tmp.copy(from).multiplyScalar((1 - e) * (1 - e)).addScaledVector(ctrl, 2 * e * (1 - e)).addScaledVector(P, e * e);
        P.lerp(tmp, atRest);
        api.intro = (1 - a) * atRest;
      } else if (t < INTRO.fly + 0.7){
        const b = (t - INTRO.fly) / 0.7;
        P.addScaledVector(up, Math.abs(Math.sin(b * Math.PI * 2)) * 0.14 * (1 - b) * atRest);
      }
      // waiting to go: every couple of seconds it tugs up off the desk and leans down the lane, then settles
      let lean = 0;
      const wt = t - INTRO.fly - 0.9;
      if (wt > 0 && atRest > 0 && !opts.still){
        const c = (wt % 2.2) / 0.62;
        if (c < 1){ lean = Math.sin(Math.PI * c) * atRest; P.addScaledVector(up, 0.2 * lean).addScaledVector(fwd, 0.12 * lean); }
      }
      // at rest it trembles, ready to go; at speed it flutters
      const tremble = 0.015 * Math.sin(time * 9.1) * (1 - Math.min(speed / 4, 1));
      P.addScaledVector(up, 0.03 * Math.sin(time * 2.1) * sm(0.01, 0.06, p) * (1 - sm(0.76, 0.8, p)));
      // landing: from the path down onto your desk, in one hop
      const k = sm(MARK.land[0], MARK.land[1], p);
      if (k > 0){
        deskP.copy(desk.waiting.position);
        deskP.y += 0.04;
        const arc = Math.sin(Math.PI * k) * 0.8;
        P.lerp(deskP, k).y += arc * (1 - k);
      }
      // in flight it turns its face toward the chasing camera (a letter, not an edge); on a desk it lies flat
      const face = (0.38 + 0.24 * sm(0.004, 0.035, p)) * (1 - k);
      view.copy(camera.position).sub(P).normalize();
      up.lerp(view, face).normalize();
      fwd.addScaledVector(up, -fwd.dot(up)).normalize();
      right.crossVectors(fwd, up).normalize();
      back.copy(fwd).negate();
      m.makeBasis(right, up, back);
      q.setFromRotationMatrix(m);
      const flutter = Math.min(speed / 30, 1);
      tmp.set(
        -0.18 * flutter + 0.12 * Math.sin(time * 1.3) * (1 - k) + tremble * 4 - 0.45 * lean,
        0.0,
        0.2 * flutter * Math.sin(time * 11.0) + 0.05 * Math.sin(time * 1.7) * (1 - k));
      q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(tmp.x, tmp.y, tmp.z, 'XYZ')));
      // it grows a little toward the desk so it reads as a sheet, and is gone once the waiting sheet takes over
      const gone = sm(MARK.land[1] - 0.012, MARK.land[1] + 0.004, p);
      sc.setScalar(1 + 0.35 * k);
      mat.uniforms.uFade.value = 1 - gone;
      mesh.visible = gone < 0.999 && !opts.hidden;
      mesh.matrix.compose(P, q, sc);
      mesh.matrixWorldNeedsUpdate = true;

      // the streak
      if (filled === 0 || opts.reset){ for (const h of hist) h.copy(P); filled = HIST; }
      for (let i = HIST - 1; i > 0; i--) hist[i].copy(hist[i - 1]);
      hist[0].copy(P);
      view.copy(camera.position);
      const fade = Math.min(Math.max((Math.max(speed, 40 * api.intro) - 2) / 10, 0), 1) * (mesh.visible ? 1 : 0);
      // cut the remembered path at MAXLEN metres
      let run = 0, cut = HIST - 1;
      for (let i = 1; i < HIST; i++){ run += hist[i].distanceTo(hist[i - 1]); if (run > MAXLEN){ cut = i; break; } }
      for (let i = cut + 1; i < HIST; i++) hist[i].copy(hist[cut]);
      for (let s = 0; s < STRIPS.length; s++){
        const [off, hw, a0] = STRIPS[s];
        for (let i = 0; i < HIST; i++){
          const a = hist[i], b = hist[Math.min(i + 1, HIST - 1)], c = hist[Math.max(i - 1, 0)];
          tmp.copy(c).sub(b);
          if (tmp.lengthSq() < 1e-10) tmp.copy(fwd);
          tmp.normalize();
          side.copy(tmp).cross(tmp.clone().copy(a).sub(view).normalize()).normalize();
          const f = 1 - i / (HIST - 1);
          const w = hw * (0.3 + 0.7 * f);
          const o = (s * HIST + i) * 2;
          for (let j = 0; j < 2; j++){
            const sg = j === 0 ? -1 : 1;
            pos[(o + j) * 3] = a.x + side.x * (off * 0.5 + sg * w);
            pos[(o + j) * 3 + 1] = a.y + side.y * (off * 0.5 + sg * w);
            pos[(o + j) * 3 + 2] = a.z + side.z * (off * 0.5 + sg * w);
            alpha[o + j] = a0 * f * f * fade * sm(1.2, 3.5, a.distanceTo(view));
          }
        }
      }
      tg.attributes.position.needsUpdate = true;
      tg.attributes.aA.needsUpdate = true;
    },
  };
  return api;
}
