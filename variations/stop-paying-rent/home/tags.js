// Every desk to the horizon is rented: a padlock on its front and a vermilion RENTED tag hanging off it. When the
// liberation wave (liberate.js) reaches a desk the lock springs open and drops, the tag tears off and flies up
// tumbling, and a burst of scraps (vermilion, and the desk's own colour) goes up with it, so the wave front carries a
// storm of confetti out to the horizon. One instanced quad, six pieces per desk, placed on the drum from grid ids
// exactly as the desks are (shaders.js deskFrame); all motion is a function of the wave clock, so a replay is free.
import * as THREE from 'three';
import { common } from './glsl-common.js';
import { deskFrame } from './shaders.js';
import { W } from './world.js';
import { buildTagAtlas, CELL } from './tag-atlas.js';

const PIECES = 6;   // 0 tag, 1 lock, 2-5 scraps
const v4 = (a) => `vec4(${a.map((x) => x.toFixed(4)).join(', ')})`;

const vert = /* glsl */ `
${common}
${deskFrame}
uniform float uPxCut;
out vec2 vUv;
out vec3 vTint;
out float vFade;
flat out int vPiece;
float pxPerMetre(vec4 clip){ return 0.5 * uRes.y * projectionMatrix[1][1] / max(clip.w, 1e-3); }
mat3 rotAxis(vec3 a, float t){
  float c = cos(t), s = sin(t), k = 1.0 - c;
  return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s,
              a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s,
              a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k);
}
const vec4 C_TAG = ${v4(CELL.tag)};
const vec4 C_LOCK = ${v4(CELL.lock)};
const vec4 C_OPEN = ${v4(CELL.open)};
const vec4 C_FLECK = ${v4(CELL.fleck)};
void main(){
  float id = float(gl_InstanceID);
  float desk = floor((id + 0.5) / ${PIECES.toFixed(1)});
  int piece = int(id - desk * ${PIECES.toFixed(1)} + 0.5);
  float row = floor((desk + 0.5) / uCols);
  float col = desk - row * uCols;
  vPiece = piece;
  Desk F = deskFrame(col, row);
  vec4 hidden = vec4(2.0, 2.0, 2.0, 1.0);
  // no desk in the bare band, none on the wall columns that carry no shelf, none high on the walls or overhead
  if (bandCol(F.ph0) > 0.5 || F.sc < 0.5 || abs(F.ph0) > 1.2){ gl_Position = hidden; return; }
  float h1 = hash12(vec2(col, row) + float(piece) * 7.31);
  float h2 = hash12(vec2(row * 1.7, col) + float(piece) * 3.17);
  float h3 = hash12(vec2(col * 3.1 + float(piece), row * 0.7 + 11.0));
  float age = freeAge(freeDist(F.s0, F.zc));
  float back = 1.0;
  // the replay: every tag and lock grows back on its desk, the scraps are gone
  if (uFree.w > 0.0){ age = -1.0; back = smoothstep(0.0, 1.0, uFree.w); }

  float k = F.k;
  float ys = F.own ? uOwn : mix(DESK_H, 1.0, k);
  float top = uDeskTop * ys;
  float zf = 0.65 * F.foot.y + 0.012;
  float fs = F.own ? 1.3 : 1.4 * min(F.foot.x / DESK_FOOT.x, 1.6);
  // the seat: the lock hangs on the desk's front edge, right of centre; the tag hangs from it on the left.
  // Your own desk's front is out of sight below the frame: its lock and tag stand on its top, right of the sheet.
  // Your own desk's tag lies propped on its top, in front of the lamp and right of the sheet, so the first thing
  // read on arrival is the word on your own desk.
  // Other desks: the lock hangs left of centre on the front edge, so the whole tag hangs across the desk's own front
  // (never out past its side, where the next desk would hide it).
  vec3 lockAt = F.own ? vec3(0.1 * F.foot.x, top + 0.02, 0.5 * F.foot.y) : vec3(-0.36 * F.foot.x, top - 0.16 * fs, zf);
  vec2 size; vec4 cell; vec3 at; float roll;
  float swing = 0.07 * sin(uTime * (1.4 + 0.5 * h2) + 6.28 * h1);
  if (piece == 0){
    size = vec2(0.8, 0.4) * fs; cell = C_TAG;
    // hung nearly level, so the word reads at a glance
    roll = (F.own ? -0.05 : -0.16 - 0.16 * h1) + (F.own ? 0.2 : 1.0) * swing;
    // pivot at the eyelet (the tag's left end), which hangs just under the lock
    vec2 off = vec2(0.5 * size.x - 0.1 * size.x, 0.0);
    at = lockAt + (F.own ? vec3(0.04, 0.16 * fs, -0.04) : vec3(-0.02, -0.2 * fs, 0.01)) + vec3(cos(roll) * off.x, sin(roll) * off.x, 0.0);
  } else if (piece == 1){
    size = vec2(0.19, 0.25) * fs; cell = age > 0.0 ? C_OPEN : C_LOCK;
    roll = 0.5 * swing; at = lockAt + (F.own ? vec3(-0.02, 0.17 * fs, 0.0) : vec3(0.0));
  } else {
    size = vec2(0.13, 0.08) * fs * (0.7 + 0.6 * h3); cell = C_FLECK;
    roll = 6.28 * h1;
    at = lockAt + vec3(-0.3 * fs + 0.4 * h2 * fs, -0.15 * fs, 0.02);
  }
  float scale = back;
  vec3 dpos = vec3(0.0);
  mat3 tumble = mat3(1.0);
  if (age > 0.0){
    float t = age;
    if (piece == 1){
      // the lock springs open, hangs a beat, and drops to the floor
      float fall = max(t - 0.25, 0.0);
      dpos = vec3(0.15 * fall, -3.2 * fall * fall, 0.25 * fall);
      tumble = rotAxis(vec3(0.0, 0.0, 1.0), -2.5 * fall);
      scale *= 1.0 - smoothstep(0.7, 1.1, t);
    } else {
      // torn off and thrown up: a fast launch, air drag, a slow drift back down, a flutter, a tumble
      float up = piece == 0 ? 7.0 + 6.0 * h2 : 9.0 + 9.0 * h2;
      vec3 v0 = vec3((h1 - 0.5) * (piece == 0 ? 4.0 : 7.0), up, (h3 - 0.35) * 5.0);
      float c = 1.15;
      dpos = v0 * (1.0 - exp(-c * t)) / c + vec3(0.0, -0.9 * t, 0.0);
      dpos.x += 0.5 * sin(t * 2.6 + 6.28 * h3) * min(t, 1.5);
      vec3 ax = normalize(vec3(h1 - 0.5, h2 - 0.5, 0.7));
      tumble = rotAxis(ax, t * (piece == 0 ? 3.0 + 4.0 * h3 : 6.0 + 8.0 * h3));
      // gone well before the wave reaches the horizon, so the freed hall settles clean
      scale *= 1.0 - smoothstep(piece == 0 ? 2.2 : 1.5, piece == 0 ? 3.3 : 2.4, t);
      // far down the hall a torn tag simply shrinks away on its desk: thrown up there, a thousand specks would
      // gather round the vanishing point as a red smudge instead of letting the far end resolve to a clean point
      float far = smoothstep(55.0, 120.0, distance(F.C, cameraPosition));
      scale *= 1.0 - far * smoothstep(0.0, 0.35, t);
      dpos *= 1.0 - far;
    }
  } else if (piece >= 2){
    scale = 0.0;   // the scraps exist only in the burst
  }
  if (scale <= 0.001){ gl_Position = hidden; return; }
  vec3 q = vec3(position.xy * size * scale, 0.0);
  q = vec3(cos(roll) * q.x - sin(roll) * q.y, sin(roll) * q.x + cos(roll) * q.y, 0.0);
  // your desk's lock and tag lean back against the desk top (they stand on it rather than hang off an edge)
  if (F.own && age <= 0.0) q = vec3(q.x, q.y * 0.5, -q.y * 0.866);
  q = tumble * q;
  vec3 p = (at + q + dpos * vec3(1.0, 1.0, 1.0)) * F.sc;
  vec3 wp = deskPoint(F, p);
  vec4 clip = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  // nothing under a pixel or so: far tags become vermilion specks, then nothing
  float px = pxPerMetre(clip) * size.x * F.sc * max(scale, 0.3);
  if (px < uPxCut){ gl_Position = hidden; return; }
  // a piece flying right past the eye never fills the frame: it passes as a quick flick of colour
  if (age > 0.0 && px > 220.0){ gl_Position = hidden; return; }
  vUv = mix(cell.xy, cell.zw, uv);
  // the scraps: torn vermilion, and the colour the desk is taking
  vec4 w = uWash[int(markFor(col, row))];
  vec3 wc = w.w > 0.5 ? clamp((w.rgb - 0.5) * 1.6 + 0.45, 0.0, 1.0) : vec3(0.98, 0.84, 0.34);
  vTint = piece == 2 || piece == 3 ? vec3(0.88, 0.28, 0.17) : wc;
  float dist = distance(wp, cameraPosition);
  vFade = exp(-pow(dist / 520.0, 1.35));
  gl_Position = clip;
}
`;

const frag = /* glsl */ `
uniform sampler2D tTag;
uniform vec3 uPaper;
uniform vec4 uClearRect;
uniform float uClearAmt;
uniform vec2 uRes;
uniform float uNavBand;
in vec2 vUv;
in vec3 vTint;
in float vFade;
flat in int vPiece;
float clearMask(vec2 p, vec4 r, float feather){
  vec2 c = 0.5 * (r.xy + r.zw);
  vec2 hs = 0.5 * (r.zw - r.xy) * 1.22 + 12.0;
  float e = length((p - c) / hs);
  return 1.0 - smoothstep(1.0, 1.0 + feather / min(hs.x, hs.y), e);
}
void main(){
  vec4 t = texture(tTag, vUv);
  if (t.a < 0.5) discard;
  vec3 c = vPiece >= 2 ? vTint : t.rgb;
  // far away the tags settle into a light vermilion haze: a field of red down the whole rented hall
  c = mix(vec3(0.93, 0.62, 0.55), c, vFade);
  // behind the headline and under the nav the tags and scraps are much lighter, so the words stay first
  float clr = uClearAmt * clearMask(gl_FragCoord.xy, uClearRect, 160.0);
  float yTop = uRes.y - gl_FragCoord.y;
  float navM = 1.0 - smoothstep(uNavBand - 10.0, uNavBand + 60.0, yTop);
  c = mix(c, uPaper, max(0.86 * clr, 0.8 * navM));
  pc_fragColor = vec4(c, 1.0);
}
`;

export function buildTags(scene, shared){
  const atlas = buildTagAtlas();
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', quad.getAttribute('position'));
  geo.setAttribute('uv', quad.getAttribute('uv'));
  geo.setIndex(quad.getIndex());
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    vertexShader: vert, fragmentShader: frag,
    uniforms: { ...shared, tTag: { value: atlas.texture }, uPxCut: { value: 1.2 } },
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'rented-tags';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  scene.add(mesh);
  const FADE_CUT = 620;
  return {
    mesh, ready: atlas.ready, texture: atlas.texture,
    // the rows near enough to be drawn at all, as the desks are culled (world.js)
    cull(camZ, narrow){
      const rows = Math.min(Math.max(Math.ceil((W.Z0 - (camZ - FADE_CUT)) / W.SPZ), 0), W.ROWS);
      geo.instanceCount = W.COLS * rows * PIECES;
      mat.uniforms.uPxCut.value = narrow ? 1.1 : 0.8;
    },
  };
}
