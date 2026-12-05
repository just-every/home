// The same three tool screens as phone screens, one column at full width, for narrow viewports: the tool's name and
// mark, its sections as pills, a list laid out from one row guide (r), and the work the agent did below it.
import { R, T, C, Ln, M } from './specs.js';

export const PW = 360, PH = 540;
const TOP = 176;   // where the list starts

function chrome(slug, name, nav, sel){
  const out = [R(0, 0, PW, PH, { r: 18, fill: 'paper' }), Ln(0, 40, PW, 40), C(20, 20, 5, 'line'), C(37, 20, 5, 'line'), C(54, 20, 5, 'line')];
  out.push(R(0, 40, PW, 58, { r: 0, fill: 'tool', ink: false }), M(16, 52, 32, slug), T(58, 75, name, { size: 18, weight: 700 }));
  let x = 16;
  nav.forEach((n, i) => {
    const w = n.length * 7.6 + 26;
    out.push(R(x, 110, w, 30, { r: 15, fill: i === sel ? 'navy' : 'sheet' }), T(x + w / 2, 130, n, { size: 13, weight: 600, anchor: 'middle', color: i === sel ? 'sheet' : 'navy' }));
    x += w + 8;
  });
  return out;
}

function support(L){
  const r = L.r, out = chrome('happytohelp', 'HappyToHelp', ['Inbox', 'Customers', 'Help'], 0);
  out.push(T(16, 166, 'Inbox', { size: 13, weight: 650, color: 'muted' }));
  [['Refund for a double charge', 'Charged twice for March', '9:41', 'mint'], ['Cannot log in', 'The reset link has expired', '9:17', 'lilac'], ['Change of address', 'Please send to the new office', '8:52', 'butter']].forEach(([t, s, tm, av], i) => {
    const y = TOP + i * r;
    if (i === 0) out.push(R(8, y + 3, PW - 16, r - 6, { r: 12, fill: 'tool' }));
    out.push(C(36, y + r / 2, 15, av), T(62, y + r / 2 - 3, t, { size: 15, weight: 650 }), T(62, y + r / 2 + 16, s, { size: 13, color: 'muted' }), T(PW - 18, y + r / 2 - 3, tm, { size: 12, color: 'muted', anchor: 'end' }));
    if (i < 2) out.push(Ln(62, y + r - 1, PW - 16, y + r - 1));
  });
  const y = TOP + 3 * r + 14;
  out.push(R(16, y, PW - 32, PH - y - 16, { r: 14, fill: 'lilac' }), T(32, y + 28, 'Draft reply', { size: 13, weight: 700 }));
  ['Sorry about that. The second March', 'charge is refunded to your card.'].forEach((s, i) => out.push(T(32, y + 56 + i * 22, s, { size: 14 })));
  out.push(R(PW - 118, y + 10, 86, 30, { r: 15, fill: 'navy' }), T(PW - 75, y + 30, 'Send', { size: 13, weight: 650, color: 'sheet', anchor: 'middle' }));
  return out;
}

function invoices(L){
  const r = L.r, out = chrome('nectar', 'Nectar', ['Invoices', 'Customers', 'Plans'], 0);
  out.push(T(16, 166, 'Invoices', { size: 13, weight: 650, color: 'muted' }));
  const pill = { Draft: 'butter', Sent: 'sky', Paid: 'mint' };
  [['INV-0142', 'Studio plan, 12 seats', '$1,140', 'Draft'], ['INV-0141', 'Team plan, 5 seats', '$475', 'Sent'], ['INV-0140', 'Usage, March', '$212', 'Paid']].forEach(([n, s, a, st], i) => {
    const y = TOP + i * r;
    if (i === 0) out.push(R(8, y + 3, PW - 16, r - 6, { r: 12, fill: 'tool' }));
    out.push(T(24, y + r / 2 - 3, n, { size: 15, weight: 650 }), T(24, y + r / 2 + 16, s, { size: 13, color: 'muted' }));
    out.push(T(PW - 24, y + r / 2 - 3, a, { size: 15, weight: 650, anchor: 'end' }), R(PW - 82, y + r / 2 + 5, 58, 20, { r: 10, fill: pill[st] }), T(PW - 53, y + r / 2 + 19, st, { size: 11, weight: 600, anchor: 'middle' }));
    if (i < 2) out.push(Ln(24, y + r - 1, PW - 24, y + r - 1));
  });
  const y = TOP + 3 * r + 14;
  out.push(R(16, y, PW - 32, PH - y - 16, { r: 14, fill: 'butter' }), T(32, y + 28, 'Why this amount', { size: 13, weight: 700 }));
  ['12 seats from 1 March, 2 added', 'on the 9th. Total $1,140.'].forEach((s, i) => out.push(T(32, y + 56 + i * 22, s, { size: 14 })));
  out.push(R(PW - 158, y + 10, 126, 30, { r: 15, fill: 'navy' }), T(PW - 95, y + 30, 'Send invoice', { size: 13, weight: 650, color: 'sheet', anchor: 'middle' }));
  return out;
}

function hiring(L){
  const r = L.r, out = chrome('lodge', 'Lodge', ['Vacancies', 'Candidates', 'Offers'], 1);
  out.push(T(16, 166, 'Support engineer · two openings', { size: 13, weight: 650, color: 'muted' }));
  [['Candidate A', 'Six years in support', 'Applied', 'sky'], ['Candidate E', 'Writes clear docs', 'Screen', 'lilac'], ['Candidate I', 'Knows billing', 'Interview', 'butter']].forEach(([n, s, st, fill], i) => {
    const y = TOP + i * r;
    if (i === 0) out.push(R(8, y + 3, PW - 16, r - 6, { r: 12, fill: 'tool' }));
    out.push(C(36, y + r / 2, 15, fill), T(62, y + r / 2 - 3, n, { size: 15, weight: 650 }), T(62, y + r / 2 + 16, s, { size: 13, color: 'muted' }));
    out.push(R(PW - 98, y + r / 2 - 12, 80, 24, { r: 12, fill: 'sheet' }), T(PW - 58, y + r / 2 + 4, st, { size: 12, weight: 600, anchor: 'middle' }));
    if (i < 2) out.push(Ln(62, y + r - 1, PW - 16, y + r - 1));
  });
  const y = TOP + 3 * r + 14;
  out.push(R(16, y, PW - 32, PH - y - 16, { r: 14, fill: 'tool' }), T(32, y + 28, 'Offer ready', { size: 13, weight: 700 }));
  ['Candidate M, six years in support.', 'References checked, salary agreed.'].forEach((s, i) => out.push(T(32, y + 56 + i * 22, s, { size: 14 })));
  out.push(R(PW - 150, y + 10, 118, 30, { r: 15, fill: 'navy' }), T(PW - 91, y + 30, 'Send offer', { size: 13, weight: 650, color: 'sheet', anchor: 'middle' }));
  return out;
}

// guides: the screen's edges, its margins, and the row guide; one dimension line over the top
function guides(L){
  const g = [];
  for (const x of [0, 16, PW - 16, PW]) g.push({ x1: x, y1: -40, x2: x, y2: PH + 30 });
  for (const y of [0, 40, TOP, TOP + L.r, PH]) g.push({ x1: -24, y1: y, x2: PW + 24, y2: y });
  return { g, dims: [{ x1: 0, x2: PW, y: -24, label: String(PW) }] };
}

export const PHONE = {
  W: PW, H: PH, pad: [26, 52, 26, 26], guides,
  tools: {
    support: { build: support, pastel: '#a9e5ed', name: 'HappyToHelp' },
    invoices: { build: invoices, pastel: '#ffc6c0', name: 'Nectar' },
    hiring: { build: hiring, pastel: '#ffc6bd', name: 'Lodge' },
  },
  layout: { r: 66 },
  handles: [{ key: 'r', axis: 'y', label: 'Row height', at: (L) => [PW - 30, TOP + L.r], from: (lx, ly) => ly - TOP }],
  limits: { r: [52, 76] },
  clamp: (k, x) => x,
  hint: 0,
};
