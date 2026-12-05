// The slips' motion on the GPU: a ping-pong pair of float textures (x, y, vx, vy per slip) stepped by sim.glsl.js,
// with the static facts about each slip (where it lands, how fast it falls, its desk) in two more textures.
import * as THREE from 'three';
import { SIM_VERT, SIM_FRAG, COPY_FRAG } from './shaders/sim.glsl.js';
import { CIRCLES, SLANT } from './config.js';

const dataTex = (arr, n) => {
  const t = new THREE.DataTexture(arr, n, n, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
};
const targetOf = (n) => new THREE.WebGLRenderTarget(n, n, {
  type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
  depthBuffer: false, stencilBuffer: false,
});

export class Sim {
  constructor(renderer, n, seeds) {
    this.renderer = renderer;
    this.n = n;
    const count = n * n;
    const p0 = new Float32Array(count * 4), p1 = new Float32Array(count * 4), st = new Float32Array(count * 4);
    seeds.forEach((s, i) => {
      const d = s.d;
      const speed = (66 + 52 * (0.55 + 0.45 * s.r1)) * (0.5 + 0.8 * d.s / Math.max(0.5, seeds.sNear));
      p0.set([s.landX, d.trayY, speed, s.ph], i * 4);
      p1.set([d.cx, d.s, s.rank, SLANT * (0.7 + 0.6 * s.r2)], i * 4);
      const y = -10 + s.r2 * (d.trayY + 10);
      const slant = SLANT * (0.7 + 0.6 * s.r2);
      st.set([s.landX - slant * (d.trayY - y), y, slant * speed, speed], i * 4);
    });
    this.p0 = dataTex(p0, n);
    this.p1 = dataTex(p1, n);
    this.rt = [targetOf(n), targetOf(n)];
    this.cur = 0;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.uniforms = {
      uState: { value: null }, uP0: { value: this.p0 }, uP1: { value: this.p1 },
      uDt: { value: 0.016 }, uTime: { value: 0 }, uSeed: { value: 0 }, uSpread: { value: innerWidth * 0.2 },
      uC: { value: Array.from({ length: CIRCLES }, () => new THREE.Vector4(0, 0, 0, 0)) },
      uB: { value: Array.from({ length: CIRCLES }, () => new THREE.Vector2()) },
      uK: { value: new Array(CIRCLES).fill(1) },
      uLeak: { value: new THREE.Vector4(-999, -999, -999, 16) },
    };
    this.stepMat = new THREE.ShaderMaterial({ vertexShader: SIM_VERT, fragmentShader: SIM_FRAG, uniforms: this.uniforms, depthTest: false, depthWrite: false });

    // load the starting state into the first target
    const copy = new THREE.ShaderMaterial({ vertexShader: SIM_VERT, fragmentShader: COPY_FRAG, uniforms: { uTex: { value: dataTex(st, n) } }, depthTest: false, depthWrite: false });
    this.quad.material = copy;
    renderer.setRenderTarget(this.rt[0]);
    renderer.render(this.scene, this.cam);
    renderer.setRenderTarget(null);
    copy.uniforms.uTex.value.dispose();
    copy.dispose();
    this.quad.material = this.stepMat;
  }

  get state() { return this.rt[this.cur].texture; }

  step(dt, time, circles) {
    const u = this.uniforms;
    circles.forEach((c, i) => { u.uC.value[i].set(c.x, c.y, c.r, c.leak || 0); u.uB.value[i].set(c.vx, c.vy); u.uK.value[i] = c.k; });
    u.uDt.value = dt; u.uTime.value = time; u.uSeed.value = (u.uSeed.value + 0.6180339) % 1;
    u.uState.value = this.rt[this.cur].texture;
    const next = 1 - this.cur;
    this.renderer.setRenderTarget(this.rt[next]);
    this.renderer.render(this.scene, this.cam);
    this.renderer.setRenderTarget(null);
    this.cur = next;
  }

  // the current x, y, vx, vy of every slip, for picking one under the pointer
  read(out) {
    this.renderer.readRenderTargetPixels(this.rt[this.cur], 0, 0, this.n, this.n, out);
    return out;
  }
}
