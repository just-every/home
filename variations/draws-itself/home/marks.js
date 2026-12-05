// The seed tools' real marks, rasterised once at load into one mipmapped atlas that the stamps print from.
import * as THREE from 'three';
import { MARKS, MARK_COLS, MARK_ROWS, MARK_CELL } from './district-data.js';

const BOX = 104;   // a mark's box inside its 128 px cell; the margin keeps mip levels from bleeding

function loadImage(src){
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('mark failed: ' + src));
    img.src = src;
  });
}

export function buildMarkAtlas(){
  const atlas = document.createElement('canvas');
  atlas.width = MARK_COLS * MARK_CELL; atlas.height = MARK_ROWS * MARK_CELL;
  const tex = new THREE.CanvasTexture(atlas);
  tex.premultiplyAlpha = true;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 8;
  const ready = Promise.all(MARKS.map((slug) => loadImage(`/marks/${slug}.svg`))).then((imgs) => {
    const g = atlas.getContext('2d');
    imgs.forEach((img, i) => {
      const k = Math.min(BOX / img.width, BOX / img.height);
      const w = img.width * k, h = img.height * k;
      const x = (i % MARK_COLS) * MARK_CELL + (MARK_CELL - w) / 2, y = Math.floor(i / MARK_COLS) * MARK_CELL + (MARK_CELL - h) / 2;
      g.drawImage(img, x, y, w, h);
    });
    tex.needsUpdate = true;
  });
  return { texture: tex, ready };
}
