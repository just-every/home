// "The books balanced. Nobody asked.": the envelope strikes the floor over Books and one event fans into three
// coloured streams that race away down three lanes (Support, Books, Billing), each lighting its column's marks in
// their own colours as it goes, while one ripple runs out from the strike across the whole hall, up the walls and
// over the vault. A badge with the tool's mark rides each stream's head.
import * as THREE from 'three';
import { W, hallPoint, hallPhi } from './world.js';
import { projectPx } from './lens.js';
import { MARK } from './flight.js';
import { clearOfCopy } from './avoid.js';

const REACH = 62;                     // m the heads run out to
const LIFE = 5.8;                      // s a fan lasts
const SEGS = 72;
const STREAM_H = 1.36;                 // m over the floor: clear of every desk top (0.87) and logo (1.29)
const STREAMS = [
  { col: -5, name: 'Support', tool: 'happytohelp', rgb: [0.27, 0.68, 0.62] },
  { col: -1, name: 'Books', tool: 'pantry', rgb: [0.5, 0.7, 0.34] },
  { col: 3, name: 'Billing', tool: 'nectar', rgb: [0.93, 0.64, 0.2] },
];

// a stream is drawn as the hall is: a narrow printed ribbon in a pastel of its district's colour, hatched, with ink
// edges and ticks that run with it (not a glow: it keeps to the engraving's palette at every size and distance)
const vert = /* glsl */ `
attribute float aT;
attribute float aX;
attribute float aL;
varying float vT;
varying float vX;
varying float vL;
void main(){ vT = aT; vX = aX; vL = aL; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }
`;
const frag = /* glsl */ `
uniform vec3 uCol;
uniform float uA;
varying float vT;   // 0 at the tail, 1 at the head
varying float vX;   // -1..1 across
varying float vL;   // m from the strike
void main(){
  const vec3 PAPER = vec3(0.95, 0.925, 0.875);
  const vec3 INK = vec3(0.09, 0.18, 0.4);
  float fx = max(fwidth(vX), 1e-4);
  // ink edges a pixel or so wide, whatever the ribbon's size on screen
  float edge = 1.0 - smoothstep(1.0 - 1.2 * fx, 1.0 - 0.2 * fx, abs(vX));
  float line = smoothstep(1.0 - 3.4 * fx, 1.0 - 2.4 * fx, abs(vX));
  // hatching across the ribbon (in screen space, like the print's own rules) and ticks every 1.5 m along it
  float h = fract((gl_FragCoord.x + gl_FragCoord.y) / 5.0);
  float hatch = smoothstep(0.55, 0.7, h) * (1.0 - smoothstep(0.85, 1.0, h));
  float lt = vL / 1.5, fl = max(fwidth(lt), 1e-4);
  float tick = 1.0 - smoothstep(0.6 * fl, 1.4 * fl, 0.5 - abs(fract(lt) - 0.5));   // a ruled line every 1.5 m
  vec3 tint = mix(uCol, PAPER, 0.56);
  vec3 c = mix(tint, mix(tint, INK, 0.45), 0.55 * hatch);
  c = mix(c, mix(INK, uCol, 0.3), max(line, 0.7 * tick * step(abs(vX), 0.7)));
  float a = uA * edge * (0.75 + 0.25 * smoothstep(0.0, 0.6, vT));
  gl_FragColor = vec4(c * a, a);
}
`;

export function setupFan(scene, { runs, ripple, layer }){
  const ribbons = STREAMS.map((st) => {
    const nv = (SEGS + 1) * 2;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(nv * 3), at = new Float32Array(nv), ax = new Float32Array(nv), al = new Float32Array(nv);
    const idx = [];
    for (let i = 0; i < SEGS; i++){ const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    for (let i = 0; i <= SEGS; i++){ at[i * 2] = at[i * 2 + 1] = i / SEGS; ax[i * 2] = -1; ax[i * 2 + 1] = 1; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aT', new THREE.BufferAttribute(at, 1));
    g.setAttribute('aX', new THREE.BufferAttribute(ax, 1));
    g.setAttribute('aL', new THREE.BufferAttribute(al, 1).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: { uCol: { value: new THREE.Vector3(...st.rgb) }, uA: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, premultipliedAlpha: true,
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    mesh.visible = false;
    scene.add(mesh);
    // the badge at the stream's head: the tool's mark and its district
    const el = document.createElement('div');
    el.className = 'fan-badge';
    el.style.setProperty('--c', `rgb(${st.rgb.map((x) => Math.round(x * 255)).join(',')})`);
    el.innerHTML = `<img src="/marks/${st.tool}.svg" alt="" width="22" height="22"><span>${st.name}</span>`;
    layer.appendChild(el);
    return { st, mesh, pos, al, el, shown: false };
  });

  let t0 = -1, origin = { s: 0, z: 0, h: 1.2 }, scoped = false;
  // the flight's fan belongs to its own stretch: streams, ripple and badges fade out as the camera leaves for your
  // desk (and if the visitor scrolls back above it), however long they still had to run
  const scopeAt = (p) => (scoped ? sm(MARK.fan - 0.05, MARK.fan - 0.03, p) * (1 - sm(0.772, 0.795, p)) : 1);
  const P = new THREE.Vector3(), Q = new THREE.Vector3(), q2 = [0, 0];
  const sm = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  // a point of stream i, x metres from the strike: it leaves the strike, swings onto its lane and runs down it
  function at(st, x, out){
    const lane = st.col * W.SPS + W.LANE_X;
    const k = sm(0, 9, x);
    const s = origin.s + (lane - origin.s) * k;
    // they settle just over the logos standing on the desks, so no stream ever runs through a desk or a mark
    const h = origin.h + (STREAM_H - origin.h) * sm(0, 5, x);
    return hallPoint(s, h, origin.z - x, out);
  }

  return {
    active: () => t0 >= 0,
    clear(){ t0 = -1; },
    // fire from where the envelope is now (a world point) at scene time `time`
    fire(time, envPos, envS, inFlight = true){
      t0 = time; scoped = inFlight;
      // from the envelope itself (on the track, or on your desk for the payoff): its height over the floor
      origin = { s: envS, z: envPos.z, h: Math.max(envPos.y + W.RW, 1.0) };
      const row = (W.Z0 - origin.z) / W.SPZ;
      ripple.fire(time, { col: envS / W.SPS, row, amp: 1.0, ink: 'sky', glow: 0.55, scoped: inFlight });
      runs.fan(STREAMS.map((st, i) => ({ c: ((st.col % W.COLS) + W.COLS) % W.COLS, t: time + 0.25 + 0.04 * i, near: Math.round(row) + 1, far: Math.round(row) + 80 })), time + LIFE + 2);
    },
    scopeAt,
    // p: the flight; copy: the box of the words on screen (badges keep clear of it)
    update(time, camera, w, h, p, copy){
      const a = t0 >= 0 ? time - t0 : -1;
      const k = scopeAt(p);
      if (a < 0 || a > LIFE){
        if (a > LIFE) t0 = -1;
        for (const r of ribbons){ if (r.mesh.visible) r.mesh.visible = false; if (r.shown){ r.shown = false; r.el.classList.remove('on'); } }
        return;
      }
      // the heads race out and ease off far down the hall; the tails stay on the strike, then let go
      const head = REACH * (1 - Math.exp(-a / 2.0)) + 3 * a;
      const tail = Math.max(0, (a - 2.6) * 22);
      const fade = sm(0, 0.15, a) * (1 - sm(LIFE - 1.2, LIFE, a)) * k;
      for (const r of ribbons){
        r.mesh.visible = true;
        r.mesh.material.uniforms.uA.value = fade;
        const x0 = Math.min(tail, head - 1);
        for (let i = 0; i <= SEGS; i++){
          const x = x0 + (head - x0) * (i / SEGS);
          at(r.st, x, P);
          // across: flat on the lane, square to the drum's normal under it
          const s = origin.s + (r.st.col * W.SPS - origin.s) * sm(0, 9, x);
          const th = hallPhi(s, P.z);
          const hw = 0.42 - 0.12 * (i / SEGS);
          Q.set(Math.cos(th), Math.sin(th), 0).multiplyScalar(hw);
          r.pos.set([P.x - Q.x, P.y - Q.y, P.z - Q.z, P.x + Q.x, P.y + Q.y, P.z + Q.z], i * 6);
          r.al[i * 2] = r.al[i * 2 + 1] = x;
        }
        r.mesh.geometry.attributes.position.needsUpdate = true;
        r.mesh.geometry.attributes.aL.needsUpdate = true;
        // the badge, over the head while it is near enough to read
        at(r.st, head, P);
        P.y += 0.9;
        const q = projectPx(camera, P, w, h, q2);
        const d = P.distanceTo(camera.position);
        r.want = !!q && d < 80 && a > 0.35 && a < LIFE - 0.8 && k > 0.6;
        r.x = q ? q[0] : 0; r.y = q ? Math.max(q[1], 0.25 * h + 24) : 0; if (r.hwW !== w){ r.hwW = w; r.hw = 0.5 * (r.el.offsetWidth || 110); r.hh = r.el.offsetHeight || 36; }
      }
      // the three badges never overlap: left to right, each keeps clear of the one before it, all inside the frame
      const row = ribbons.slice().sort((p, q) => p.x - q.x);
      const push = () => row.forEach((r, i) => { r.x = Math.max(r.x, i ? row[i - 1].x + row[i - 1].hw + r.hw + 8 : 10 + r.hw); });
      push();
      for (let i = row.length - 1; i >= 0; i--){
        const lim = i === row.length - 1 ? w - 10 - row[i].hw : row[i + 1].x - row[i + 1].hw - row[i].hw - 8;
        row[i].x = Math.min(row[i].x, lim);
      }
      push();
      for (const r of ribbons){
        // (the badge hangs above its point: its box runs from y - hh to y)
        const on = r.want && clearOfCopy(copy, r.x, r.y - r.hh / 2, r.hw, r.hh / 2);
        if (on !== r.shown){ r.shown = on; r.el.classList.toggle('on', on); }
        r.el.style.transform = `translate(${r.x.toFixed(1)}px, ${r.y.toFixed(1)}px) translate(-50%, -100%)`;
      }
    },
  };
}
