// District plates: a lettered card hung over each district's aisle some way down the drum, like the section
// signs of a reading room. Ink lettering on sheet paper with a double rule, the mark of the district's lead
// seed tool in its second ink, the function's name and the tool's. They fade with distance like the engraving, and give way to the copy.
import * as THREE from 'three';
import { W, DISTRICTS, drumPoint, twistAt, wrapS, markAtlas } from './world.js';
import { TOOL_NAMES } from './district-data.js';
import { projectPx } from './lens.js';

const CW = 1024, CH = 196, PW = 7.4, PH = PW * CH / CW;
// near enough that every plate's lettering reads at both sizes (at -90 m they were specks)
const Z = -46, H = 4.2;
const QP = [0, 0];

const vert = /* glsl */ `
uniform float uRow;
out vec2 vUv; out float vDist;
void main(){
  vUv = vec2(uv.x, (uv.y + uRow) / 9.0);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDist = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const frag = /* glsl */ `
uniform sampler2D tMap; uniform float uOpacity; uniform float uFadeDist;
in vec2 vUv; in float vDist;
void main(){
  vec4 c = texture(tMap, vUv);
  float fade = exp(-pow(vDist / uFadeDist, 1.35));
  pc_fragColor = vec4(c.rgb, c.a * uOpacity * fade);
}`;

function drawAtlas(canvas){
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, canvas.width, canvas.height);
  DISTRICTS.forEach((d, i) => {
    const y = (8 - i) * CH;                  // row 0 at the bottom (uv.y up)
    g.fillStyle = '#fffcf4';
    g.fillRect(6, y + 6, CW - 12, CH - 12);
    g.strokeStyle = '#172d63';
    g.lineWidth = 5; g.strokeRect(8.5, y + 8.5, CW - 17, CH - 17);
    g.lineWidth = 2; g.strokeRect(22, y + 22, CW - 44, CH - 44);
    const m = markAtlas.masks[d.tools[0]];
    if (m){
      // the mark's ink density, printed in the district's second ink
      const t = document.createElement('canvas');
      t.width = m.width; t.height = m.height;
      const tg = t.getContext('2d');
      tg.drawImage(m, 0, 0);
      tg.globalCompositeOperation = 'source-in';
      tg.fillStyle = d.ink;
      tg.fillRect(0, 0, t.width, t.height);
      g.drawImage(t, 52, y + CH / 2 - 54, 108, 108);
    }
    g.fillStyle = '#172d63';
    g.font = '600 88px Inter, system-ui, sans-serif';
    g.textBaseline = 'middle';
    g.fillText(d.name, 186, y + CH / 2 + 4);
    const nw = g.measureText(d.name).width;
    g.fillStyle = '#50688e';
    g.font = '500 54px Inter, system-ui, sans-serif';
    g.fillText(TOOL_NAMES[d.tools[0]], 186 + nw + 30, y + CH / 2 + 10);
  });
}

export function buildDistrictPlates(scene, shared){
  const canvas = document.createElement('canvas');
  canvas.width = CW; canvas.height = CH * 9;
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  drawAtlas(canvas);
  const ready = Promise.all([document.fonts.load('600 88px Inter'), document.fonts.load('500 54px Inter'), markAtlas.ready])
    .then(() => { drawAtlas(canvas); tex.needsUpdate = true; });
  const geo = new THREE.PlaneGeometry(PW, PH);
  const plates = DISTRICTS.map((d, i) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false,
      uniforms: { tMap: { value: tex }, uOpacity: { value: 0 }, uFadeDist: shared.uFadeDist, uRow: { value: i } },
    }));
    m.name = 'plate-' + d.name;
    m.renderOrder = 3;
    m.visible = false;
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });

  return {
    ready,
    // amounts: per district, how far its plate shows (the lever lights it: lit.js)
    update(camera, w, h, amounts, twist, copyRect){
      plates.forEach((m, i) => {
        const s = wrapS(i * W.DCOLS * W.SPS);
        drumPoint(s + twistAt(twist, Z), H, Z, m.position);
        let o = amounts[i];
        // a plate never sits on the copy
        if (o > 0.01){
          const q = projectPx(camera, m.position, w, h, QP);
          if (q && q[1] < 120) o = 0;      // nor under the nav
          else if (q && (q[0] < 0.07 * w + 50 || q[0] > 0.93 * w - 50)) o = 0;   // nor cut by the frame's edge
          else if (q && copyRect && q[0] > copyRect.left - 140 && q[0] < copyRect.right + 140 && q[1] > copyRect.top - 40 && q[1] < copyRect.bottom + 40) o = 0;
        }
        const cur = m.material.uniforms.uOpacity.value;
        m.material.uniforms.uOpacity.value = cur + (o - cur) * 0.15;
        m.visible = m.material.uniforms.uOpacity.value > 0.01;
      });
    },
  };
}
