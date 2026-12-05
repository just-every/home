// The empty week the camera turns round to: a wide white sheet standing in the hall, sized to fill the screen once
// the camera has swung round to face it, so the words typed over it line up with its grid.
import * as THREE from 'three';
import { DAYS } from './layout.js';
import { FLOOR, FINAL } from './camera.js';

// the grid, as fractions of the screen from the top left (the typed event is laid over the body in week.css)
// wide screens give the week the lower two thirds under the headline; a tall phone gives it more
export const GRID = { x0: 0.03, x1: 0.97, head0: 0.3, head1: 0.375, body1: 0.95, hours: 14 };
export function gridFor(aspect){
  if (aspect < 1) Object.assign(GRID, { x0: 0.025, x1: 0.975, head0: 0.27, head1: 0.315, body1: 0.965 });
  else Object.assign(GRID, { x0: 0.03, x1: 0.97, head0: 0.3, head1: 0.375, body1: 0.95 });
  return GRID;
}

const vert = /* glsl */ `
out vec2 vS;
// the sheet's own coordinates as fractions of the screen it fills from the top left: seen from the front its right is world -x
void main(){ vS = vec2(0.5 - position.x * 0.75, 0.5 - position.y * 0.75); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }
`;
const frag = /* glsl */ `
in vec2 vS;
uniform vec4 uGrid;      // x0, x1, head0, head1
uniform vec2 uBody;      // body1, hours
uniform vec3 uInk;
uniform vec3 uSheetC;
uniform vec3 uBand;
uniform sampler2D tHead;
uniform float uLine;
float line(float d, float w){ return 1.0 - smoothstep(w - 0.7, w + 0.5, d); }
void main(){
  vec2 s = vS;
  vec2 fw = max(fwidth(s), vec2(1e-6));
  vec3 col = uSheetC;
  float inX = step(uGrid.x, s.x) * step(s.x, uGrid.y);
  float inY = step(uGrid.z, s.y) * step(s.y, uBody.x);
  float colU = (s.x - uGrid.x) / (uGrid.y - uGrid.x) * 7.0;
  float dCol = abs(colU - floor(colU + 0.5)) / 7.0 * (uGrid.y - uGrid.x) / fw.x;
  float l = 0.62 * line(dCol, uLine) * inY * step(uGrid.x - 0.002, s.x) * step(s.x, uGrid.y + 0.002);
  float hourU = (s.y - uGrid.w) / (uBody.x - uGrid.w) * uBody.y;
  float dHour = abs(hourU - floor(hourU + 0.5)) / uBody.y * (uBody.x - uGrid.w) / fw.y;
  l = max(l, 0.16 * line(dHour, 0.8) * inX * step(uGrid.w, s.y) * step(s.y, uBody.x));
  l = max(l, line(abs(s.y - uGrid.z) / fw.y, uLine) * inX);
  l = max(l, line(abs(s.y - uGrid.w) / fw.y, uLine) * inX);
  l = max(l, line(abs(s.y - uBody.x) / fw.y, uLine) * inX);
  float band = step(uGrid.z, s.y) * step(s.y, uGrid.w) * inX;
  col = mix(col, uBand, 0.5 * band);
  col = mix(col, uInk, l);
  vec2 hu = vec2((s.x - uGrid.x) / (uGrid.y - uGrid.x), (s.y - uGrid.z) / (uGrid.w - uGrid.z));
  if (hu.x > 0.0 && hu.x < 1.0 && hu.y > 0.0 && hu.y < 1.0) col = mix(col, uInk, texture(tHead, vec2(hu.x, 1.0 - hu.y)).a);
  // the paper's own edge, drawn as the sheet slides or sweeps into the frame
  float eb = min(min(vS.x + 0.25, 1.25 - vS.x) / fw.x, min(vS.y + 0.25, 1.25 - vS.y) / fw.y);
  col = mix(col, uInk, line(eb, uLine * 1.15));
  pc_fragColor = vec4(col, 1.0);
}
`;

// the day names, drawn to the band's own proportions so the letters are not stretched
function drawHead(canvas, aspect){
  const bandW = (GRID.x1 - GRID.x0) * aspect, bandH = GRID.head1 - GRID.head0;
  canvas.width = 2048; canvas.height = Math.max(64, Math.round(2048 * bandH / bandW));
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = '#000'; g.font = `700 ${Math.min(canvas.height * 0.56, canvas.width / 7 * 0.3)}px Inter, system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  DAYS.forEach((d, i) => g.fillText(d, (i + 0.5) * canvas.width / 7, canvas.height * 0.55));
}

export function buildWeekB(scene, { line }){
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const uniforms = {
    uGrid: { value: new THREE.Vector4(GRID.x0, GRID.x1, GRID.head0, GRID.head1) }, uBody: { value: new THREE.Vector2(GRID.body1, GRID.hours) },
    uInk: { value: new THREE.Vector3(0.09, 0.176, 0.39) }, uSheetC: { value: new THREE.Vector3(1.0, 0.995, 0.975) }, uBand: { value: new THREE.Vector3(0.93, 0.905, 0.84) },
    tHead: { value: null }, uLine: { value: line },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.visible = false; mesh.name = 'week-b';
  scene.add(mesh);
  const canvas = document.createElement('canvas');
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  uniforms.tHead.value = tex;
  // fix the sheet to the camera's final pose: FINAL.d metres ahead of it, filling the frustum there
  const cy = FLOOR + FINAL.h, cz = FINAL.z + FINAL.d;
  const fwd = new THREE.Vector3(), up = new THREE.Vector3(), flip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);
  return {
    mesh,
    // on a phone the sheet rides with the camera through the turn (close to it, so nothing of the hall stands in front), filling the frame and rising into it from below, so
    // all seven columns are inside the screen from the first moment it is seen (there is no room for it to sweep in)
    follow(camera, arrive){
      const d = 3, H = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), W = H * camera.aspect;
      camera.getWorldDirection(fwd); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      mesh.position.copy(camera.position).addScaledVector(fwd, d).addScaledVector(up, -1.5 * H * (1 - arrive));
      mesh.quaternion.copy(camera.quaternion).multiply(flip);
      mesh.scale.set(W * 0.75, H * 0.75, 1);
    },
    fit(aspect){
      const H = 2 * FINAL.d * Math.tan(THREE.MathUtils.degToRad(FINAL.fov / 2)), W = H * aspect;
      mesh.position.set(FINAL.x, cy, cz); mesh.quaternion.identity();
      mesh.scale.set(W * 0.75, H * 0.75, 1);
      gridFor(aspect);
      uniforms.uGrid.value.set(GRID.x0, GRID.x1, GRID.head0, GRID.head1); uniforms.uBody.value.set(GRID.body1, GRID.hours);
      drawHead(canvas, aspect); tex.needsUpdate = true;
      // the typed week lies exactly on the sheet's body: the page's CSS reads these
      const st = document.documentElement.style;
      st.setProperty('--wk-x0', (GRID.x0 * 100).toFixed(2) + '%'); st.setProperty('--wk-x1', ((1 - GRID.x1) * 100).toFixed(2) + '%');
      st.setProperty('--wk-head0', (GRID.head0 * 100).toFixed(2) + '%'); st.setProperty('--wk-body0', (GRID.head1 * 100).toFixed(2) + '%'); st.setProperty('--wk-body1', ((1 - GRID.body1) * 100).toFixed(2) + '%');
    },
  };
}
