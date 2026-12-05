// The rows of desks: one desk model (desk-model.js) instanced once per near desk, and a plain one for the far field,
// both drawn through the room's camera with the same shaders.
import * as THREE from 'three';
import { buildDesk } from './desk-model.js';
import { DESK_VERT } from './shaders/desk-vert.glsl.js';
import { DESK_FRAG } from './shaders/desk.glsl.js';
import { DESK, TRAY } from './config.js';
import { TWIST, TWIST_R } from './camera.js';

// what each desk keeps beside its tray (bits: 1 pencil cup, 2 books, 4 mug, 8 monitor, 16 plant)
const KEEPS = [9, 18, 28, 19, 12, 25, 6, 21];

export function makeDesks(layout, palette, plates, W, H, dpr) {
  const { desks, cam } = layout;
  const uniforms = {
    uRes: { value: new THREE.Vector2(W, H) }, uDpr: { value: dpr },
    uFocal: { value: cam.focal }, uEye: { value: cam.eye }, uHorizon: { value: cam.horizon }, uAB: { value: new THREE.Vector2(cam.A, cam.B) },
    uTwist: { value: new THREE.Vector3(TWIST, cam.twist0, cam.twist1) }, uTwistR: { value: new THREE.Vector2(TWIST_R[0] * W, TWIST_R[1] * W) }, uFog: { value: new THREE.Vector2(...layout.fog) },
    uPlates: { value: plates }, uPal: { value: palette.slip },
    uPaper: { value: new THREE.Color(0xf2ecdf) }, uInk: { value: new THREE.Color(0x243c60) }, uTime: { value: 0 },
    uTray: { value: new THREE.Vector4(TRAY.x, (TRAY.z0 + TRAY.z1) / 2, TRAY.w / 2, (TRAY.z1 - TRAY.z0) / 2) },
    uDeskH: { value: DESK.h },
  };
  const material = new THREE.ShaderMaterial({ vertexShader: DESK_VERT, fragmentShader: DESK_FRAG, uniforms, side: THREE.DoubleSide });
  // each desk's place in its mesh, so a desk can be lit up by its index in the layout
  const slot = new Int32Array(desks.length);
  const meshFor = (far) => {
    const list = [];
    desks.forEach((d, i) => { if (d.far === far) { slot[i] = list.length; list.push(d); } });
    const base = buildDesk({ far });
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    for (const k of Object.keys(base.attributes)) geo.setAttribute(k, base.attributes[k]);
    const inst = new Float32Array(list.length * 4), inst2 = new Float32Array(list.length * 4);
    list.forEach((d, i) => {
      inst.set([d.X, d.Z, d.tool, d.seed], i * 4);
      inst2.set([d.m, far ? 0 : KEEPS[Math.floor(d.seed * 997) % KEEPS.length], d.depth, 0], i * 4);
    });
    geo.setAttribute('aInst', new THREE.InstancedBufferAttribute(inst, 4));
    geo.setAttribute('aInst2', new THREE.InstancedBufferAttribute(inst2, 4));
    const hot = new THREE.InstancedBufferAttribute(new Float32Array(list.length), 1);
    hot.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aHot', hot);
    geo.instanceCount = list.length;
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    return { mesh, hot };
  };
  const near = meshFor(false), far = meshFor(true);
  const group = new THREE.Group();
  group.add(far.mesh, near.mesh);
  // light up the desks that caught the slips being looked at
  const setHot = (indices) => {
    for (const m of [near, far]) m.hot.array.fill(0);
    indices.forEach((i) => { (desks[i].far ? far : near).hot.array[slot[i]] = 1; });
    near.hot.needsUpdate = true; far.hot.needsUpdate = true;
  };
  return { mesh: group, uniforms, hot: setHot };
}
