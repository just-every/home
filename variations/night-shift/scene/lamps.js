// The city's lamps: one point of warm light over every desk to the horizon, in its tool's colour, drawn additively
// over the finished picture (after post.js). Your own lamp is point 0. They burn only where it is night (night-glsl.js),
// brighten with the colour runs (the streams of work), with the Go home wave (uCity, uCityWave) and turn red, then
// green, round the 3:00 flare (uFlare).
import * as THREE from 'three';
import { W } from './world.js';
import { common } from './glsl-common.js';
import { colourGlsl } from './colour-glsl.js';
import { deskFrame } from './shaders.js';
import { laneCommon } from './lanes-glsl.js';

// a lamp behind the copy dims, so no bright point crosses a headline (the same clearing inkfrag.js makes)
const copyClear = /* glsl */ `
uniform float uNavBand;
uniform float uDpr;
// how far a light looks, in m at the desktop's lens: its true distance on a 1440 x 900 screen, further on a narrow one
// (a phone's wider lens packs the same rows into fewer pixels), from its scale on screen (device px per m)
float seenFar(float pxm){ return 840.0 * uDpr / max(pxm, 1e-3); }
// a light's share at that distance: it dims as the drawing fades into the far end (inkfrag.js fade)
float lampFar(float d, float far){ return exp(-pow(d / far, 1.5)); }
// and its glow narrows, so the far rows stay separate grains rather than overlapping into rays
float farSize(float d){ return mix(1.0, 0.4, smoothstep(25.0, 150.0, d)); }
// a light drawn as a fixed minimum grain of which it really covers k (< 1) across: its light by the area it covers,
// eased, so a column of far grains thins to nothing instead of summing to a bright ray
float grainLight(float k){ return pow(k, 1.6); }
float copyClear(vec2 p){
  float nav = smoothstep(uRes.y - 1.6 * uNavBand, uRes.y - 0.7 * uNavBand, p.y);   // and none under the header
  return (1.0 - uClearAmt * (1.0 - smoothstep(0.85, 1.35, copyDist(p, uClearRect)))) * (1.0 - nav);
}
`;

const vert = /* glsl */ `
${common}
${deskFrame}
${colourGlsl}
${copyClear}
uniform float uCity;
uniform vec2 uCityWave;    // front (m from your desk), amount
uniform float uCone;
out vec3 vC;
out float vCore;
out float vBig;
void main(){
  float id = float(gl_VertexID);
  vBig = 0.0;
  float row = floor((id + 0.5) / uCols);
  float col = id - row * uCols;
  Desk F = deskFrame(col, row);
  vec3 wp, wpLow = vec3(0.0);
  vec3 c;
  float a, size, flareK = 0.0;
  if (F.own){
    // your lamp: a warm white globe over your desk
    wp = deskPoint(F, vec3(OWN_LAMP.x, 1.02, OWN_LAMP.y) * uOwn);
    c = vec3(1.0, 0.8, 0.55);
    a = 1.3 * uOwnLamp;
  } else {
    // in the shade of the lamp standing on the desk's top (deskVert), in the desk's own frame wherever it stands
    vec2 at = vec2(0.6, -0.32) * F.foot;
    wp = deskPoint(F, vec3(at.x, LAMP_GLOW_Y, at.y) * F.sc) + F.N * (0.45 * waveAt(col, row));
    wpLow = wp - F.N * ((LAMP_GLOW_Y - LAMP_MOUTH_Y) * F.sc);   // just under the shade's mouth
    vec4 w = uWash[int(markFor(col, row))];
    c = mix(vec3(1.0, 0.8, 0.52), w.rgb, 0.72 * w.w);
    float dist = distance(wp, cameraPosition);
    // a stream of work lights its column's lamps as it passes (the colour runs)
    float run = runColour(col, row, dist);
    a = 0.62 + 1.1 * run;
    c = mix(c, w.rgb * 1.15, 0.5 * run * w.w);
    // Go home: the whole city a stop brighter, a crest of light running out from your desk to the horizon
    float dm = length(vec2(wrapS(colS(col)), row * uSpZ));
    float crest = uCityWave.y * exp(-pow((dm - uCityWave.x) / max(4.0, 0.08 * uCityWave.x), 2.0));
    a *= uCity + 1.6 * crest;
    // the lights switch, and on arrival the lamps coming on outward from your desk
    a *= lampsOnAt(dm);
    if (uReveal < 5e3) a *= 1.0 - smoothstep(uReveal - 12.0, uReveal, dm);
    // the 3:00 flare: a ring of desks round the broken one burns red, then settles green
    float near = flareNear(col, row);
    float pulse = 0.65 + 0.35 * sin(uTime * 7.0);
    c = mix(c, vec3(1.0, 0.1, 0.05), clamp(uFlare.z * near * 1.6, 0.0, 1.0));
    c = mix(c, vec3(0.45, 1.0, 0.55), clamp(uFlare.w * near * 1.4, 0.0, 1.0));
    a *= 1.0 + near * (3.5 * uFlare.z * pulse + 1.6 * uFlare.w);
    flareK = near * (uFlare.z * (1.0 + pulse) + 0.6 * uFlare.w);
    a *= wallNear(F);
    if (bandCol(F.ph0) > 0.5 || F.sc < 0.5 || abs(F.ph0) > uSkyPh) a = 0.0;
  }
  vec4 clip = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vec2 px = (clip.xy / clip.w * 0.5 + 0.5) * uRes;
  a *= F.own ? mix(0.6, 1.0, nightAt(px)) : nightAt(px) * copyClear(px);   // your lamp glows by day too (18:00)
  // the vault over the headline stays dark sky (inkfrag.js clears the same cone)
  vec2 dv = (px - (uVP * 0.5 + 0.5) * uRes) / uFocal;
  float cx = abs(dv.x + 0.55 * dv.y);
  a *= 1.0 - uCone * smoothstep(0.85 * dv.y + 0.1, 0.62 * dv.y + 0.03, cx) * smoothstep(0.0, 0.12, dv.y);
  float pxm = 0.5 * uRes.y * projectionMatrix[1][1] / max(clip.w, 1e-3);
  // the far city settles into a fine dust of light and then into the haze (post.js draws the far end's one calm
  // point): each lamp dims and narrows with distance as the drawing fades, so thousands never sum to a glare
  float far = seenFar(pxm);
  if (!F.own) a *= lampFar(far, 170.0);
  size = (F.own ? 2.6 * pxm : 1.05 * F.sc * pxm * farSize(far)) * (0.75 + 0.25 * uCity) * (1.0 + 1.4 * flareK);
  if (!F.own){
    // a lamp near the eye: its glow shrinks to the light under the shade, so the shade's own shape (lit in its
    // colour by inkfrag.js) stands over it rather than drowning in it
    float big = smoothstep(16.0 * uDpr, 70.0 * uDpr, size) * (1.0 - flareK / (1.0 + flareK));
    size *= 1.0 - 0.6 * big;
    a *= 1.0 - 0.5 * big;
    vBig = big;
    clip = projectionMatrix * viewMatrix * vec4(mix(wp, wpLow, big), 1.0);
  }
  // under ~2 px a lamp is a single grain: its light is spread over the grain, falling with the area it covers
  float minS = 2.0 * uDpr;
  if (size < minS){ a *= grainLight(size / minS) * 1.3; size = minS; }
  vCore = smoothstep(3.0, 18.0, size);
  vC = c * a;
  gl_PointSize = min(size, 180.0 * uDpr);
  gl_Position = clip;
  if (a < 0.004 || clip.w < 0.3) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

const frag = /* glsl */ `
in vec3 vC;
in float vCore;
in float vBig;
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  // a small bright flame and a wide soft halo; a far grain is just its flat light
  float core = exp(-r2 * 38.0);
  float halo = exp(-r2 * 4.5) * (1.0 - r2);
  float k = mix(1.0 - r2 * r2, 1.6 * core + 0.42 * halo, vCore);
  k = mix(k, 0.2 * core + 0.6 * halo, vBig);   // near the eye: a soft light under the shade, no hot core over it
  pc_fragColor = vec4(vC * k, 1.0);
}
`;

// the streams of work at night: a small warm light riding every sheet on the lanes, so each aisle is a trail of
// light running to the horizon (the lanes' own geometry, shaders.js laneVert, without the hops' yaw or your lane)
const trailVert = /* glsl */ `
${common}
${laneCommon}
${copyClear}
uniform float uCity;
out vec3 vC;
out float vCore;
out float vBig;
void main(){
  float id = float(gl_VertexID);
  vBig = 0.0;
  float k = floor((id + 0.5) / uCols);
  float lane = id - k * uCols;
  float dir = mod(lane, 2.0) < 0.5 ? 1.0 : -1.0;
  float lt = laneClock(lane, uLaneT) * (chainLane(lane) > 0.5 ? 1.5 : 1.0);
  float ph = hash12(vec2(lane, 5.0)) * uSp;
  float dist = mod(k * uSp + ph - dir * lt * uSpeed, uLaneLen);
  float z = uZStart - dist;
  float zz = -z;
  float grp = step(0.5, hash12(vec2(k, lane + 2.0)));
  float seg = floor(zz / uSegLen);
  float e = smoothstep(0.0, 0.28, fract(zz / uSegLen));
  float col = lane + mix(hopAt(lane, seg - 1.0, grp), hopAt(lane, seg, grp), e);
  vec3 wp = lanePoint(col, z, laneHAt(col) + 0.04);
  float d = distance(wp, cameraPosition);
  vec3 dI = DINK[int(districtOf(lane))];
  vC = mix(vec3(1.0, 0.86, 0.62), mix(dI, vec3(1.0), 0.45), 0.35);
  // far trails thin out, so the aisles run into one clean point at the vanishing point rather than a glare
  float a = 0.5 * smoothstep(5.0, 12.0, d) * uCity;
  if (lane < 0.5 || laneShown(lane) < 0.5 || abs(phiOf(colS(lane))) > uSkyPh) a = 0.0;
  float dm = length(vec2(wrapS(colS(lane)), z - uZ0));
  a *= lampsOnAt(dm);
  if (uReveal < 5e3) a *= 1.0 - smoothstep(uReveal - 12.0, uReveal, dm);
  vec4 clip = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  vec2 px = (clip.xy / clip.w * 0.5 + 0.5) * uRes;
  a *= nightAt(px) * copyClear(px);
  float pxm = 0.5 * uRes.y * projectionMatrix[1][1] / max(clip.w, 1e-3);
  float far = seenFar(pxm);
  a *= lampFar(far, 80.0);
  float size = 0.75 * pxm * farSize(far);
  float minS = 1.5 * uDpr;
  if (size < minS){ a *= grainLight(size / minS); size = minS; }
  vCore = smoothstep(3.0, 18.0, size);
  vC *= a;
  gl_PointSize = min(size, 60.0 * uDpr);
  gl_Position = clip;
  if (a < 0.004 || clip.w < 0.3) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;

export function buildLamps(shared){
  const N = W.COLS * W.ROWS;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const uniforms = {
    ...shared,
    uDpr: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag, uniforms,
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(pts);
  const tN = W.COLS * W.PER_LANE;
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tN * 3), 3));
  const segs = Math.ceil((W.LANE_LEN + W.Z_START) / W.SEG_LEN) + 1;
  const trails = new THREE.Points(tGeo, new THREE.ShaderMaterial({
    vertexShader: trailVert, fragmentShader: frag,
    uniforms: { ...uniforms, uPerLane: { value: W.PER_LANE }, uSegLen: { value: W.SEG_LEN }, uSegs: { value: segs } },
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  trails.frustumCulled = false;
  scene.add(trails);
  // lamps to ~2.4 km out: further than that they have all run together at the vanishing point
  const CUT = 2400;
  return {
    scene, uniforms,
    cull(camZ){
      const rows = Math.min(Math.max(Math.ceil((W.Z0 - (camZ - CUT)) / W.SPZ), 1), W.ROWS);
      geo.setDrawRange(0, rows * W.COLS);
    },
  };
}
