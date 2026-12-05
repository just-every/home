// The name lettered across the hall's floor, the way a painted floor marking is: stretched along the hall so it reads
// in perspective from the landing. Before anything is typed it says "Your company" in pencil; the first keystroke
// overwrites it with the typed letters in ink. Drawn into a canvas the floor shader samples (inkfrag.js, uWord):
// red the letters, green their outline, blue the vermilion underscore.
import * as THREE from 'three';

const CW = 2048, CH = 1024;
const PAD = 90;

export function setupWord(shared, renderer){
  const cv = document.createElement('canvas');
  cv.width = CW; cv.height = CH;
  const g = cv.getContext('2d');
  // each channel is drawn here first and tinted by its coverage, so a colour glyph (an emoji in the name) prints as a
  // solid silhouette in the floor's ink like every letter, never as its own colours read as ink and outline
  const tmp = document.createElement('canvas');
  tmp.width = CW; tmp.height = CH;
  const t = tmp.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  tex.colorSpace = THREE.NoColorSpace;
  shared.uWord.value = tex;
  let drawn = null, stretch = 2.2, cap = 640;

  function channel(colour, paint){
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.globalCompositeOperation = 'source-over';
    t.clearRect(0, 0, CW, CH);
    paint(t);
    t.setTransform(1, 0, 0, 1, 0, 0);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = colour;
    t.fillRect(0, 0, CW, CH);
    g.drawImage(tmp, 0, 0);
  }

  function draw(text, inked){
    const key = text + '|' + inked;
    if (key === drawn) return;
    drawn = key;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000';
    g.fillRect(0, 0, CW, CH);
    const font = `750 400px Inter, system-ui, sans-serif`;
    g.font = font; g.letterSpacing = '-12px';
    const bar = 0.5 * 400;                      // the underscore after the letters
    const tw = g.measureText(text).width;
    const w = tw + 0.12 * 400 + bar;
    const fs = Math.min(400 * (CW - 2 * PAD) / w, cap);
    const k = fs / 400;
    // stretch along the hall (canvas y) so the letters hold their shape seen at a glancing angle
    const ky = Math.min((CH - 2 * PAD) / (0.78 * fs), stretch);
    const x0 = (CW - w * k) / 2, base = CH / 2 + 0.39 * fs * ky;
    const place = (c) => { c.setTransform(k, 0, 0, k * ky, x0, base); c.font = font; c.letterSpacing = '-12px'; };
    g.globalCompositeOperation = 'lighter';
    channel('#f00', (c) => { place(c); c.fillStyle = '#fff'; c.fillText(text, 0, 0); });
    if (!inked){
      channel('#0f0', (c) => { place(c); c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineJoin = 'round'; c.strokeText(text, 0, 0); });
    }
    place(g);
    g.fillStyle = '#00f';
    g.fillRect(tw + 0.12 * 400, -0.11 * 400, bar, 0.11 * 400);
    tex.needsUpdate = true;
  }

  return {
    // text: what was typed ('' for the pencil invitation)
    set(text){ draw(text || 'Your company', !!text); shared.uWordInk.value.x = text ? 1 : 0; },
    flash(a){ shared.uWordInk.value.y = a; },
    stretch(k){ if (k !== stretch){ stretch = k; drawn = null; } },
    // the largest letter size: a short name on a phone stops growing before it runs off the floor it can see
    cap(px){ if (px !== cap){ cap = px; drawn = null; } },
  };
}
