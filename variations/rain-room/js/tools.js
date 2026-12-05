// The real tools: names, colours and marks from the site's own data, the kind of thing each one catches, and the
// name plates the desks wear (one canvas atlas, drawn once).
import { DISTRICTS } from '/home/district-data.js';
import * as THREE from 'three';
import { PLATE } from './desk-model.js';

// what a slip is, by the tool that catches it
const WHAT = {
  uptime: 'Outage alert', happytohelp: 'Ticket', nook: 'Message', lamp: 'Status update', cradle: 'Form entry', vector: 'Issue',
  slate: 'Page edit', pencil: 'Form answer', orbit: 'Lead', mango: 'Newsletter', dial: 'Booking', penny: 'Feature request',
  oncall: 'Handover', spool: 'Error', balm: 'Appointment', beam: 'Course sign-off', cabin: 'Guest message', chest: 'File',
  coaster: 'Expense claim', coffer: 'Donation', easel: 'Forecast', gasket: 'Work order', gauge: 'Timesheet', glove: 'Job',
  larder: 'Stock order', locket: 'Contract', lodge: 'Application', nectar: 'Invoice', pantry: 'Receipt', pier: 'Order',
  purse: 'Purchase request', willow: 'Leave request', buoy: 'Renewal', lanyard: 'Shift swap', terrace: 'Repair request',
};
// which document each tool's slips are printed as (slip-print.glsl.js): 0 ticket, 1 invoice, 2 order, 3 rota, 4 letter
const DOC_OF = {
  uptime: 0, happytohelp: 0, nook: 0, vector: 0, spool: 0, penny: 0, terrace: 0, cabin: 0, lamp: 0,
  nectar: 1, pantry: 1, coaster: 1, coffer: 1, purse: 1, buoy: 1, chest: 1,
  pier: 2, larder: 2, gasket: 2, glove: 2, orbit: 2,
  lanyard: 3, willow: 3, gauge: 3, oncall: 3, dial: 3, balm: 3, beam: 3,
};
const DISTRICT_OF = Object.fromEntries(DISTRICTS.flatMap((d) => d.tools.map((t) => [t, d.name])));

const lum = (c) => (0.299 * c.r + 0.587 * c.g + 0.114 * c.b);

export async function loadTools() {
  const all = await (await fetch('/data/tools.json')).json();
  const tools = all.filter((t) => t.released).map((t) => {
    const pastel = new THREE.Color(t.colors.pastel), accent = new THREE.Color(t.colors.accent);
    const slip = pastel.clone();
    const strong = pastel.clone().lerp(accent, lum(accent) > 0.45 ? 0.42 : 0.12);   // the occasional stronger one
    return { slug: t.slug, name: t.name, pastel, accent, slip, strong, what: WHAT[t.slug] || 'Request', district: DISTRICT_OF[t.slug] || 'Team', rented: t.replaces[0] };
  });
  const at = (i) => tools[i % tools.length];
  const palette = { slip: Array.from({ length: 48 }, (_, i) => at(i).slip), strong: Array.from({ length: 48 }, (_, i) => at(i).strong), doc: Array.from({ length: 48 }, (_, i) => DOC_OF[at(i).slug] ?? 4) };
  return { tools, palette };
}

const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('mark failed: ' + src)); i.src = src; });

// 8 x 5 plates, each cut to the desk's plate (desk-model.js PLATE): a cream card with a rounded inked border, the
// tool's mark in a round pastel recess at the left, and its name
export async function makePlates(tools) {
  await document.fonts.load('700 58px Inter');
  const W = 384, H = Math.round(W * (PLATE.y1 - PLATE.y0) / (PLATE.x1 - PLATE.x0)), c = document.createElement('canvas');
  c.width = W * 8; c.height = H * 5;
  const g = c.getContext('2d');
  const imgs = await Promise.all(tools.map((t) => loadImg(`/marks/${t.slug}.svg`)));
  tools.forEach((t, i) => {
    const x = (i % 8) * W, y = Math.floor(i / 8) * H, r = H * 0.3, cx = x + 16 + r, cy = y + H / 2;
    g.fillStyle = '#f3eee2'; g.fillRect(x, y, W, H);
    g.fillStyle = '#fdfaf2'; g.beginPath(); g.roundRect(x + 5, y + 6, W - 10, H - 12, 18); g.fill();
    g.strokeStyle = '#243c60'; g.lineWidth = 3.5; g.stroke();
    g.fillStyle = '#' + t.pastel.getHexString(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.lineWidth = 3; g.stroke();
    const im = imgs[i], k = Math.min(r * 1.15 / im.width, r * 1.15 / im.height) || 1;
    const w = (im.width || 40) * k, h = (im.height || 40) * k;
    g.drawImage(im, cx - w / 2, cy - h / 2, w, h);
    // the name as large as the plate allows: never squeezed, a long name set a little smaller
    const room = W - (cx + r - x) - 30;
    let px = 58;
    g.font = `700 ${px}px Inter, sans-serif`;
    while (px > 44 && g.measureText(t.name).width > room) { px -= 2; g.font = `700 ${px}px Inter, sans-serif`; }
    g.fillStyle = '#0b2660'; g.textBaseline = 'middle';
    g.fillText(t.name, cx + r + 16, cy + 2, room);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8;
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}
