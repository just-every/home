// The one texture the rented tags draw from: a vermilion RENTED tag, a padlock shut, the same padlock sprung open,
// and a plain white cell the confetti flecks tint. Drawn once on a canvas after Inter has loaded.
import * as THREE from 'three';

export const CELL = {
  // u0, v0, u1, v1 of each cell (v up), and the quad's width : height
  tag: [0, 0, 0.5, 1], lock: [0.5, 0, 0.6875, 1], open: [0.6875, 0, 0.875, 1], fleck: [0.875, 0, 1, 1],
};

const VERM = '#e0482b', INK = '#0c2152', SHEET = '#fffcf4';

function tagShape(g){
  // a luggage tag: a clipped point at the left with the eyelet, square at the right
  const x0 = 26, x1 = 500, y0 = 40, y1 = 216, cut = 70, r = 18;
  g.beginPath();
  g.moveTo(x0 + cut, y0);
  g.lineTo(x1 - r, y0); g.quadraticCurveTo(x1, y0, x1, y0 + r);
  g.lineTo(x1, y1 - r); g.quadraticCurveTo(x1, y1, x1 - r, y1);
  g.lineTo(x0 + cut, y1);
  g.lineTo(x0, (y0 + y1) / 2 + 30); g.lineTo(x0, (y0 + y1) / 2 - 30);
  g.closePath();
}

function lock(g, ox, open){
  // the body
  g.lineWidth = 12; g.strokeStyle = INK; g.fillStyle = SHEET;
  g.beginPath(); g.roundRect(ox + 22, 118, 148, 120, 16); g.fill(); g.stroke();
  // keyhole
  g.fillStyle = INK;
  g.beginPath(); g.arc(ox + 96, 166, 15, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(ox + 88, 170); g.lineTo(ox + 104, 170); g.lineTo(ox + 108, 210); g.lineTo(ox + 84, 210); g.closePath(); g.fill();
  // the shackle: shut, both legs in the body; open, raised and swung about its right leg
  g.lineWidth = 16; g.lineCap = 'round';
  g.beginPath();
  if (!open){
    g.moveTo(ox + 52, 118); g.lineTo(ox + 52, 74); g.arc(ox + 96, 74, 44, Math.PI, 0); g.lineTo(ox + 140, 118);
  } else {
    g.moveTo(ox + 140, 112); g.lineTo(ox + 140, 56); g.arc(ox + 96, 56, 44, 0, Math.PI, true); g.lineTo(ox + 52, 84);
  }
  g.stroke();
}

export function buildTagAtlas(){
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  const ready = document.fonts.load('800 120px Inter').catch(() => null).then(() => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, 1024, 256);
    // the tag
    g.fillStyle = VERM; tagShape(g); g.fill();
    g.strokeStyle = 'rgba(12, 33, 82, 0.55)'; g.lineWidth = 5; tagShape(g); g.stroke();
    // eyelet
    g.save(); g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(74, 128, 17, 0, Math.PI * 2); g.fill(); g.restore();
    g.strokeStyle = SHEET; g.lineWidth = 7; g.beginPath(); g.arc(74, 128, 21, 0, Math.PI * 2); g.stroke();
    // the word
    g.fillStyle = SHEET; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '800 104px Inter, system-ui, sans-serif';
    g.save(); g.translate(300, 134); g.scale(0.92, 1); g.fillText('RENTED', 0, 0); g.restore();
    lock(g, 512, false);
    lock(g, 704, true);
    g.fillStyle = '#ffffff'; g.fillRect(904, 8, 112, 240);
    tex.needsUpdate = true;
  });
  return { texture: tex, ready };
}
