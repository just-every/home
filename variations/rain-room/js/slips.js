// The rain itself: one instanced mesh, one draw call, every slip's place read from the simulation texture in the
// vertex shader. Nothing about a slip is computed on the CPU after the first frame.
import * as THREE from 'three';
import { SLIP_VERT, SLIP_FRAG, SLIP_SHADOW_FRAG, SIP_SEGMENTS } from './shaders/slip.glsl.js';

// the inked forms of art/slips.svg (a 4 x 4 sheet of 96 x 128 cells), drawn at twice their size
export async function loadSprites() {
  const img = new Image();
  img.src = new URL('../art/slips.svg', import.meta.url).href;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 768; c.height = 1024;
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

export function makeSlips(sim, seeds, palette, W, H, sizeScale, sprites) {
  const n = sim.n, count = n * n;
  const geo = new THREE.InstancedBufferGeometry();
  // a strip of segments along the slip's length, so it can bend
  const S = SIP_SEGMENTS, corner = [], index = [];
  for (let i = 0; i <= S; i++) { const t = (i / S) * 2 - 1; corner.push(-1, t, 1, t); }
  for (let i = 0; i < S; i++) { const a = i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((S + 1) * 6), 3));   // unused, keeps three happy
  geo.setAttribute('aCorner', new THREE.BufferAttribute(new Float32Array(corner), 2));
  geo.setIndex(index);
  const ref = new Float32Array(count * 2), aA = new Float32Array(count * 4), aZ = new Float32Array(count);
  seeds.forEach((s, i) => {
    ref.set([((i % n) + 0.5) / n, (Math.floor(i / n) + 0.5) / n], i * 2);
    const k = s.d.s / seeds.sNear, sz = 1.05 + 2.6 * Math.pow(k, 1.45), hl = (4.4 + 3.4 * s.r1) * sz;
    aA.set([hl, hl * (0.52 + 0.1 * s.r2), s.col + (s.strong ? 64 : 0), s.d.depth], i * 4);
    aZ[i] = s.d.ndc;
  });
  geo.setAttribute('aRef', new THREE.InstancedBufferAttribute(ref, 2));
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 4));
  geo.setAttribute('aZ', new THREE.InstancedBufferAttribute(aZ, 1));
  const hotArr = new Float32Array(count), hot = new THREE.InstancedBufferAttribute(hotArr, 1);
  hot.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aHot', hot);
  geo.instanceCount = count;
  const uniforms = {
    uState: { value: null }, uP0: { value: sim.p0 }, uP1: { value: sim.p1 }, uC: sim.uniforms.uC, uK: sim.uniforms.uK, uLeak: sim.uniforms.uLeak,
    uRes: { value: new THREE.Vector2(W, H) }, uTime: { value: 0 }, uDensity: { value: 1 }, uSizeScale: { value: sizeScale },
    uSprites: { value: sprites }, uSpriteMin: { value: W < 760 ? 12.5 : 15 },
    uPal: { value: palette.slip }, uStr: { value: palette.strong }, uDoc: { value: palette.doc }, uPaper: { value: new THREE.Color(0xf2ecdf) }, uInk: { value: new THREE.Color(0x243c60) },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: SLIP_VERT, fragmentShader: SLIP_FRAG, uniforms, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  // the same sheets again as soft shadows (only the large ones draw), after everything opaque
  const shadow = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    vertexShader: SLIP_VERT, fragmentShader: SLIP_SHADOW_FRAG, uniforms, defines: { SHADOW: '' },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }));
  shadow.frustumCulled = false;
  shadow.renderOrder = 3;
  // ease the named slips up to full emphasis and the rest back down; returns true while anything is still moving
  const live = new Map();
  const emphasise = (indices, dt) => {
    for (const i of indices) if (!live.has(i)) live.set(i, hotArr[i]);
    let moving = false;
    for (const [i, v] of live) {
      const to = indices.includes(i) ? 1 : 0, nv = v + (to - v) * (1 - Math.exp(-dt * 7));
      const done = Math.abs(to - nv) < 0.01;
      hotArr[i] = done ? to : nv; live.set(i, hotArr[i]);
      if (done && to === 0) live.delete(i); else moving = true;
    }
    if (live.size || moving) hot.needsUpdate = true;
    return moving;
  };
  return { mesh, shadow, uniforms, emphasise };
}
