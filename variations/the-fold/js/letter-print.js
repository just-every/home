// The plane's print: the company's own sheet (the floor plan, copied from the sheet's atlas), with the visitor's email
// written on an address label in the middle as it is sent. It stays in this browser.
import * as THREE from 'three';
import { FRONT } from './prints.js';

const W = 2048, H = Math.round(W * FRONT.h / FRONT.w), INK = '#0b2660';

export function letterTexture(sheetCanvas) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  function write(email) {
    g.drawImage(sheetCanvas, FRONT.x, FRONT.y, FRONT.w, FRONT.h, 0, 0, W, H);
    if (email) {
      let size = 64;
      g.font = `600 ${size}px Inter`;
      while (g.measureText(email).width > W * 0.42 && size > 26) { size -= 2; g.font = `600 ${size}px Inter`; }
      const w = g.measureText(email).width + size * 1.6, h = size * 2.1;
      g.fillStyle = '#fffdf8'; g.strokeStyle = INK; g.lineWidth = 4;
      g.beginPath(); g.roundRect(W / 2 - w / 2, H / 2 - h / 2, w, h, 14); g.fill(); g.stroke();
      g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(email, W / 2, H / 2 + 2);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    }
    tex.needsUpdate = true;
  }
  write('');
  return { texture: tex, write };
}
