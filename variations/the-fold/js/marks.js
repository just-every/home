// The tools' real marks and the wordmark, as images for the prints. Inter is waited for too, so the first print is
// set in it.
import { DISTRICTS } from '/home/district-data.js';

function load(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image failed: ' + src));
    img.src = src;
  });
}

export async function loadArt() {
  const slugs = DISTRICTS.flatMap((d) => d.tools);
  const [imgs, logo] = await Promise.all([
    Promise.all(slugs.map((s) => load(`/marks/${s}.svg`))),
    load('/kit/logo.svg'),
    document.fonts.load('600 40px Inter'),
    document.fonts.load('500 20px Inter'),
  ]);
  return { marks: Object.fromEntries(slugs.map((s, i) => [s, imgs[i]])), logo };
}

// a mark drawn into a square box, keeping its proportions
export function drawMark(g, img, x, y, size) {
  const k = Math.min(size / img.width, size / img.height);
  const w = img.width * k, h = img.height * k;
  g.drawImage(img, x + (size - w) / 2, y + (size - h) / 2, w, h);
}
