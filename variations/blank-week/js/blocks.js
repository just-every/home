// The blocks as one instanced mesh: the packed week, and the streams it becomes.
import * as THREE from 'three';
import { blockVert } from './block-vert.js';
import { blockFrag } from './block-frag.js';
import { buildWeek } from './calendar-data.js';
import { buildLabelAtlas } from './label-atlas.js';
import { CAL, KINDS, STREAM } from './layout.js';

const hex = (h) => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

function boxGeometry(){
  const pos = [], nor = [];
  const face = (n, u, v) => {
    const c = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [a, b] of c){
      pos.push(n[0] * 0.5 + u[0] * a * 0.5 + v[0] * b * 0.5, n[1] * 0.5 + u[1] * a * 0.5 + v[1] * b * 0.5, n[2] * 0.5 + u[2] * a * 0.5 + v[2] * b * 0.5);
      nor.push(...n);
    }
  };
  face([0, 1, 0], [1, 0, 0], [0, 0, -1]);
  face([0, -1, 0], [1, 0, 0], [0, 0, 1]);
  face([1, 0, 0], [0, 0, 1], [0, 1, 0]);
  face([-1, 0, 0], [0, 0, -1], [0, 1, 0]);
  face([0, 0, 1], [1, 0, 0], [0, 1, 0]);
  face([0, 0, -1], [-1, 0, 0], [0, 1, 0]);
  return { pos, nor };
}

export function buildBlocks(scene, { perDay, line, inkFade, shared }){
  const blocks = buildWeek(perDay);
  const K = STREAM.followers + 1, n = blocks.length * K;
  const centre = new Float32Array(n * 3), size = new Float32Array(n * 3), rnd = new Float32Array(n * 4), kind = new Float32Array(n * 4), tilt = new Float32Array(n * 3);
  let o = 0;
  for (let f = 0; f < K; f++){
    for (const b of blocks){
      centre.set([b.x, b.y, b.z], o * 3); size.set([b.w, b.thick, b.dd], o * 3);
      rnd.set([b.d, b.r1, b.r2, b.r3], o * 4); kind.set([b.kind, f, b.lane, 0], o * 4); tilt.set([b.yaw, b.pitch, b.roll], o * 3);
      o++;
    }
  }
  const { pos, nor } = boxGeometry();
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aCentre', new THREE.InstancedBufferAttribute(centre, 3));
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3));
  geo.setAttribute('aRand', new THREE.InstancedBufferAttribute(rnd, 4));
  geo.setAttribute('aKind', new THREE.InstancedBufferAttribute(kind, 4));
  geo.setAttribute('aTilt', new THREE.InstancedBufferAttribute(tilt, 3));
  geo.instanceCount = n;

  const atlas = buildLabelAtlas();
  const uniforms = {
    uL: { value: new Float32Array(7) }, uHov: { value: new Float32Array(7) }, uOrigin: { value: new Float32Array(7) }, uTime: { value: 0 },
    uSheet: { value: new THREE.Vector4(CAL.zFar, CAL.zNear, CAL.roomZ, CAL.y) },
    uStream: { value: new THREE.Vector4(STREAM.lanes, STREAM.loop, STREAM.speed, STREAM.gap) },
    uLane: { value: new THREE.Vector4(STREAM.laneX0, STREAM.laneX1, STREAM.height, STREAM.followers) },
    uTwist: shared.uTwist, uF: shared.uF, uRw: shared.uRw, uPer: shared.uPer, uSOff: shared.uSOff,
    uRoomScale: { value: 0.62 }, uHole: { value: new THREE.Vector3(-52, -26, 0) },
    uFill: { value: KINDS.map((k) => hex(k.fill)) },
    uAspect: { value: atlas.aspect }, tLabels: { value: atlas.texture }, uRows: { value: atlas.rows }, uCell: { value: atlas.cellAspect },
    uInk: { value: new THREE.Vector3(0.09, 0.176, 0.39) }, uFade: { value: new THREE.Vector2(inkFade[0], inkFade[1]) }, uLine: { value: line },
    uClearRect: { value: new THREE.Vector4() }, uClearAmt: { value: 0 }, uClearFeather: { value: 60 }, uClearRadius: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: blockVert, fragmentShader: blockFrag, uniforms, side: THREE.FrontSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.name = 'blocks';
  scene.add(mesh);
  return { mesh, uniforms, count: n, leaders: blocks.length, ready: atlas.ready };
}
