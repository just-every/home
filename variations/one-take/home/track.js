// The track the request rides: a drawn coaster line through the hall from the Support desk to yours (track-geo.js),
// navy rails and spine on cream sleepers, posts down to the drum. Ahead of the envelope a vermilion dash marks the
// centre of every sleeper, a pulse running out along them, so the eye always knows where the flight goes next;
// behind it the line is plain. Inked like the hall: crisp edges on every face, thinned and faded with distance,
// cleared behind the words, and never thinner than a pixel.
import * as THREE from 'three';
import { buildTrackGeometry, KIND, TIE, TIE_HW, TIE_W, GAUGE, BOLT_R } from './track-geo.js';

// where the rails cross a sleeper, in its top face's uv across its length, and the bolts' offset from them
const RAIL_V = 0.5 - GAUGE / (2 * TIE_HW), BOLT_OFF_V = 0.05 / (2 * TIE_HW);
import { trackArc, envelopeQ } from './flight.js';

const vert = /* glsl */ `
attribute vec3 aCtr;
attribute float aW;
attribute float aKind;
attribute float aArc;
attribute vec3 aUp;
uniform vec2 uRes;
varying vec3 vN;
varying vec3 vUpL;
varying vec2 vUv;
varying vec3 vWorld;
varying float vKind;
varying float vArc;
varying float vCov;
varying float vPxM;
void main(){
  // a piece under ~1.2 px across is drawn 1.2 px wide at its true coverage, so far rails never break up
  vec4 cv = viewMatrix * vec4(aCtr, 1.0);
  float pxm = 0.5 * uRes.y * projectionMatrix[1][1] / max(-cv.z, 1e-3);
  float k = max(1.0, 1.2 / max(aW * pxm, 1e-4));
  vec3 p = aCtr + (position - aCtr) * k;
  vCov = 1.0 / k;
  vPxM = pxm;
  vN = normal; vUpL = aUp; vUv = uv; vWorld = p; vKind = aKind; vArc = aArc;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
const frag = /* glsl */ `
uniform vec3 uPaper;
uniform vec3 uInk;
uniform vec3 uInkDeep;
uniform vec3 uVerm;
uniform float uFadeDist;
uniform float uHead;       // the envelope's distance along the track
uniform float uDir;        // +1 on the ride, -1 while the answer flies back (the route ahead is then behind)
uniform float uTime;
uniform float uShow;
uniform vec2 uRes;
uniform vec4 uClearRect;
uniform float uClearAmt;
uniform float uCopyClear;  // how far the words clear the line (0 in the hero, little at the close)
uniform float uNavBand;
uniform float uRailPx;
varying vec3 vN;
varying vec3 vUpL;
varying vec2 vUv;
varying vec3 vWorld;
varying float vKind;
varying float vArc;
varying float vCov;
varying float vPxM;
float clearMask(vec2 p, vec4 r, float feather){
  vec2 c = 0.5 * (r.xy + r.zw);
  vec2 hs = 0.5 * (r.zw - r.xy) * 1.22 + 12.0;
  hs.y = max(hs.y, 0.24 * hs.x);
  float e = length((p - c) / hs);
  return 1.0 - smoothstep(1.0, 1.0 + feather / min(hs.x, hs.y), e);
}
void main(){
  int kind = int(vKind + 0.5);
  vec3 N = normalize(vN);
  // lit from the rider's own up: tops bright, sides mid, undersides dark, wherever on the drum the track runs
  float up = dot(N, normalize(vUpL));
  float side = 0.5 + 0.5 * dot(N, normalize(vec3(-0.35, 0.25, 0.9)));
  // the hall's own inks, held a little grey so the post pass's print boost leaves them ink, not plastic
  vec3 navy = vec3(0.1, 0.16, 0.31), deep = vec3(0.05, 0.1, 0.24), cream = vec3(1.0, 0.988, 0.957);
  vec3 timber = vec3(0.94, 0.885, 0.79);
  vec2 fw = max(fwidth(vUv), vec2(1e-5));
  // a face's size on screen (px across its smaller side): the timber's detail only where it can be seen
  float facePx = min(1.0 / fw.x, 1.0 / fw.y);
  vec3 c;
  if (kind == ${KIND.tie} || kind == ${KIND.stop}){
    // a timber sleeper: a pale top with the grain running its length, mid sides, dark end grain
    c = up > 0.5 ? timber : up < -0.5 ? mix(timber, navy, 0.5) : mix(timber, navy, 0.24);
    // the buffer stop's faces carry the warning stripes of the end of a line
    if (kind == ${KIND.stop} && abs(up) < 0.5) c = mix(c, uVerm, step(0.5, fract((vUv.x + vUv.y) * 3.0)) * 0.9);
    if (kind == ${KIND.tie} && up > 0.5){
      float det = smoothstep(14.0, 34.0, facePx);
      // grain: four fine lines along the sleeper, gently wavering
      float g = vUv.x * 4.0 + 0.18 * sin(vUv.y * 9.0 + floor(vArc / ${TIE.toFixed(2)}) * 1.7);
      float gd = abs(fract(g) - 0.5) / max(fwidth(g), 1e-4);
      c = mix(c, navy, 0.32 * det * (1.0 - smoothstep(0.3, 1.1, gd)));
      // under each rail a soft shadow on the timber, and a bolt either side of the rail's foot
      for (int i = 0; i < 2; i++){
        float ry = i == 0 ? ${RAIL_V.toFixed(4)} : ${(1 - RAIL_V).toFixed(4)};
        float dy = vUv.y - ry;
        float sh = 1.0 - smoothstep(0.05, 0.1, abs(dy - 0.012));
        c = mix(c, navy, 0.28 * sh * det);
        for (int j = 0; j < 2; j++){
          // a bolt head (BOLT_R m) either side of the rail's foot, an ellipse in the face's own uv
          vec2 b = vec2(0.5, ry + (j == 0 ? -1.0 : 1.0) * ${BOLT_OFF_V.toFixed(4)});
          float e = length((vUv - b) / vec2(${(BOLT_R / (2 * TIE_W)).toFixed(4)}, ${(BOLT_R / (2 * TIE_HW)).toFixed(4)}));
          float aa = max(fwidth(e), 1e-4);
          c = mix(c, deep, 0.85 * (1.0 - smoothstep(1.0 - aa, 1.0 + aa, e)) * det);
        }
      }
    }
  }
  else if (kind == ${KIND.tieEnd}) c = mix(timber, deep, 0.6);   // the sawn ends
  else if (kind == ${KIND.foot}) c = up > 0.5 ? mix(navy, cream, 0.3) : deep;
  else {
    // rails, spine, posts: ink, a soft highlight along their tops and on the lit side of the posts
    c = up > 0.5 ? mix(navy, vec3(0.42, 0.48, 0.62), 0.55) : up < -0.5 ? deep : mix(navy, deep, 0.55 - 0.45 * side);
  }
  // the route ahead: from the envelope out to ~80 m a narrow vermilion stripe is painted across the middle of every
  // sleeper, a brighter pulse running out along them; behind the envelope the line is plain (in the replay the
  // route home is the other way, and the stripes run back toward the customer)
  if (kind == ${KIND.tie} && up > 0.5){
    float ahead = (vArc - uHead) * uDir;
    float on = smoothstep(0.2, 1.2, ahead) * (1.0 - smoothstep(55.0, 80.0, ahead));
    float pulse = pow(0.5 + 0.5 * cos((ahead - uTime * 9.0) * 0.16), 8.0);
    float hw = max(0.075, 2.4 * fw.y);   // never thinner than a few px: far off the stripe fills the sleeper
    float stripe = 1.0 - smoothstep(hw - 0.6 * fw.y, hw + 0.6 * fw.y, abs(vUv.y - 0.5));
    c = mix(c, mix(uVerm, vec3(1.0, 0.72, 0.6), 0.55 * pulse), on * stripe * (0.85 + 0.15 * pulse));
  }
  // ink edges round every face of the boxes; along the swept beams only their long edges
  vec2 ed = min(vUv, 1.0 - vUv) / fw;
  if (kind == ${KIND.rail} || kind == ${KIND.spine}) ed.y = 1e3;
  float big = smoothstep(4.0, 12.0, min(1.0 / fw.x, kind == ${KIND.rail} || kind == ${KIND.spine} ? 1e3 : 1.0 / fw.y));
  float edge = (1.0 - smoothstep(0.35, 1.25, min(ed.x, ed.y))) * big;
  c = mix(c, deep, 0.9 * edge * (kind == ${KIND.tie} || kind == ${KIND.tieEnd} || kind == ${KIND.stop} ? 1.0 : 0.6));
  // distance: fade into the paper like the hall, sleepers dropping out before they crowd into a moire
  float dist = length(vWorld - cameraPosition);
  float a = vCov * exp(-pow(dist / (0.9 * uFadeDist), 1.35));
  // the pieces right under the eye (spine, saddles, posts) give way, so the track runs out from under the frame clean
  if (kind == ${KIND.spine} || kind == ${KIND.post} || kind == ${KIND.foot}) a *= smoothstep(2.0, 4.5, dist);
  if (kind == ${KIND.tie} || kind == ${KIND.tieEnd}) a *= smoothstep(2.5, 6.0, vPxM * ${TIE.toFixed(2)});
  // and give way to the words and the nav, as the engraving does
  float clr = uCopyClear * uClearAmt * clearMask(gl_FragCoord.xy, uClearRect, 120.0 * uRailPx / 1.25);
  float yTop = uRes.y - gl_FragCoord.y;
  float nav = 1.0 - smoothstep(uNavBand - 20.0 * uRailPx / 1.25, uNavBand + 160.0 * uRailPx / 1.25, yTop);
  a *= (1.0 - 0.92 * clr) * (1.0 - 0.6 * nav) * uShow;
  if (a < 0.003) discard;
  gl_FragColor = vec4(c * a, a);
}
`;

export function buildTrack(scene, shared){
  const built = buildTrackGeometry();
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: {
      uRes: shared.uRes, uPaper: shared.uPaper, uInk: shared.uInk, uInkDeep: shared.uInkDeep, uVerm: shared.uVerm,
      uFadeDist: shared.uFadeDist, uTime: shared.uTime, uClearRect: shared.uClearRect, uClearAmt: shared.uClearAmt,
      uNavBand: shared.uNavBand, uRailPx: shared.uRailPx, uHead: { value: 0 }, uDir: { value: 1 }, uShow: { value: 1 }, uCopyClear: { value: 1 },
    },
    side: THREE.DoubleSide, transparent: true, depthWrite: true, premultipliedAlpha: true,
  });
  const mesh = new THREE.Mesh(built.geometry, mat);
  mesh.name = 'track';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  return {
    mesh, length: built.length, posts: built.posts,
    // p: the flight (the envelope's place on the line); dir: +1 forward, -1 in the replay; show: 0..1
    update(p, dir = 1, show = 1){
      mat.uniforms.uHead.value = trackArc(envelopeQ(p)) - built.start;
      mat.uniforms.uDir.value = dir;
      mat.uniforms.uShow.value = show;
      // the line is never cleared behind the hero's words (it runs on into the hall) and hardly behind the close's
      // card (its end and its buffer stop are the picture there)
      const k = Math.min(Math.max((p - 0.01) / 0.03, 0), 1), c = Math.min(Math.max((p - 0.94) / 0.035, 0), 1);
      mat.uniforms.uCopyClear.value = k * k * (3 - 2 * k) * (1 - 0.8 * c * c * (3 - 2 * c));
    },
  };
}
