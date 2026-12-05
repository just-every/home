// The words and real tool marks printed on the blocks: one row per kind, [mark][label], drawn once into a canvas.
import * as THREE from 'three';
import { KINDS } from './layout.js';

const CW = 512, CH = 64, PAD = 6;
const font = '650 34px Inter, system-ui, sans-serif';

function loadImage(src){
  return new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('mark failed: ' + src)); i.src = src; });
}

export function buildLabelAtlas(){
  const c = document.createElement('canvas');
  c.width = CW; c.height = CH * KINDS.length;
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  tex.colorSpace = THREE.NoColorSpace;
  const aspect = new Float32Array(KINDS.length);
  const ready = Promise.all(KINDS.map((k) => loadImage(`/marks/${k.tool}.svg`))).then(async (imgs) => {
    await document.fonts.load(font);
    const g = c.getContext('2d');
    g.font = font; g.textBaseline = 'middle';
    imgs.forEach((img, i) => {
      const y = i * CH, s = CH - 2 * PAD;
      const k = Math.min(s / img.width, s / img.height);
      g.drawImage(img, PAD + (s - img.width * k) / 2, y + PAD + (s - img.height * k) / 2, img.width * k, img.height * k);
      g.fillStyle = '#10285c';
      g.fillText(KINDS[i].label, CH + 2, y + CH / 2 + 1);
      aspect[i] = (CH + 2 + g.measureText(KINDS[i].label).width + PAD) / CH;
    });
    tex.needsUpdate = true;
  });
  return { texture: tex, aspect, ready, rows: KINDS.length, cellAspect: CW / CH };
}
