// The week's sheet lying on the floor: paper, day columns, hour lines, and the day names across its far end.
import * as THREE from 'three';
import { CAL, DAYS } from './layout.js';
import { clearGlsl } from './clear-glsl.js';

const vert = /* glsl */ `
out vec3 vW;
void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }
`;
const frag = /* glsl */ `
${clearGlsl}
in vec3 vW;
uniform vec4 uGrid;      // x0, x1, colW, hourH
uniform vec4 uZ;         // header start, first hour, last hour, unused
uniform vec3 uInk;
uniform vec3 uSheetC;
uniform sampler2D tHead;
uniform vec2 uFade;
uniform float uLine;
uniform float uAlpha;
uniform float uHot;      // the day under the pointer, or -1
uniform float uHead;     // how much of the baked day names shows (the page's own chips carry them over the hero)
uniform float uStretch;  // how far the names are drawn out along the sheet, so they stand upright from where the camera is
uniform vec3 uHotC;
uniform float uHotA;
float line(float d, float w){ return 1.0 - smoothstep(w - 0.7, w + 0.5, d); }
void main(){
  vec2 p = vW.xz;
  vec2 fw = max(fwidth(p), vec2(1e-5));
  vec3 col = uSheetC;
  float colU = (p.x - uGrid.x) / uGrid.z;
  float dCol = abs(colU - floor(colU + 0.5)) * uGrid.z / fw.x;
  float inBody = step(uZ.y, p.y) * step(p.y, uZ.z);
  float hourU = (p.y - uZ.y) / uGrid.w;
  float dHour = abs(hourU - floor(hourU + 0.5)) * uGrid.w / fw.y;
  float dHalf = abs(hourU * 2.0 - floor(hourU * 2.0 + 0.5)) * uGrid.w * 0.5 / fw.y;
  float l = 0.0;
  l = max(l, 0.32 * line(dHour, 0.9) * inBody);
  l = max(l, 0.12 * line(dHalf, 0.7) * inBody * (1.0 - smoothstep(0.0, 1.0, 0.5 / max(fw.y * 0.4, 1e-3))));
  float inCols = step(uGrid.x - 0.02, p.x) * step(p.x, uGrid.y + 0.02) * step(uZ.x, p.y) * step(p.y, uZ.z);
  l = max(l, line(dCol, uLine) * inCols);
  l = max(l, line(abs(p.y - uZ.y) / fw.y, uLine) * step(uGrid.x, p.x) * step(p.x, uGrid.y));
  l = max(l, line(abs(p.y - uZ.x) / fw.y, uLine) * step(uGrid.x, p.x) * step(p.x, uGrid.y));
  l = max(l, line(abs(p.y - uZ.z) / fw.y, uLine) * step(uGrid.x, p.x) * step(p.x, uGrid.y));
  col = mix(col, uInk, l);
  // the day names, laid on the sheet's far end and upright for someone looking down the week
  vec2 hu = vec2((p.x - uGrid.x) / (uGrid.y - uGrid.x), 1.0 - (p.y - uZ.x) / (uZ.y - uZ.x));
  if (hu.x > 0.0 && hu.x < 1.0 && hu.y > 0.0 && hu.y < 1.0){
    float ty = 0.5 + (hu.y - 0.5) / uStretch;
    float t = texture(tHead, vec2(hu.x, ty)).a * step(0.0, ty) * step(ty, 1.0);
    col = mix(col, uInk, t * uHead);
  }
  // the day the pointer is over: its whole column takes a wash, so it reads as pressable
  float dayIx = floor((p.x - uGrid.x) / uGrid.z);
  float inDay = step(uZ.x, p.y) * step(p.y, uZ.z) * step(0.0, p.x - uGrid.x) * step(p.x, uGrid.y);
  col = mix(col, uHotC, uHotA * inDay * (1.0 - abs(sign(dayIx - uHot))));
  float dist = length(vW - cameraPosition);
  float a = (1.0 - smoothstep(uFade.x, uFade.y, dist)) * uAlpha * (1.0 - rectClear(gl_FragCoord.xy));
  pc_fragColor = vec4(col * a, a);
}
`;

function headTexture(){
  const c = document.createElement('canvas');
  c.width = 2048; c.height = Math.round(2048 * (CAL.zFar - CAL.zHead0) / (CAL.x1 - CAL.x0));
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.font = `700 ${Math.round(c.width / 7 * 0.4)}px Inter, system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // drawn true; the shader draws them out along the sheet by the angle it is seen from (uStretch)
  DAYS.forEach((d, i) => g.fillText(d, (i + 0.5) * c.width / 7, c.height * 0.5));
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export function buildSheet(scene, { line, fade }){
  const x0 = CAL.x0 - 0.0, x1 = CAL.x1, z0 = CAL.zHead0, z1 = CAL.zNear + 0.0, y = CAL.y + 0.012;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z0, x1, y, z1, x0, y, z1], 3));
  const uniforms = {
    uGrid: { value: new THREE.Vector4(CAL.x0, CAL.x1, CAL.colW, CAL.hourH) },
    uZ: { value: new THREE.Vector4(CAL.zHead0, CAL.zFar, CAL.zNear, 0) },
    uInk: { value: new THREE.Vector3(0.09, 0.176, 0.39) }, uSheetC: { value: new THREE.Vector3(1.0, 0.988, 0.957) },
    tHead: { value: headTexture() }, uFade: { value: new THREE.Vector2(fade[0], fade[1]) }, uLine: { value: line }, uAlpha: { value: 1 }, uHot: { value: -1 }, uHotA: { value: 0 }, uHead: { value: 0 }, uStretch: { value: 3 }, uHotC: { value: new THREE.Vector3(0.97, 0.86, 0.6) },
    uClearRect: { value: new THREE.Vector4() }, uClearAmt: { value: 0 }, uClearFeather: { value: 60 }, uClearRadius: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.name = 'sheet';
  scene.add(mesh);
  return { mesh, uniforms };
}
