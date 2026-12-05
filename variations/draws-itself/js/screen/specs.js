// Three tool screens as drawings, in a 1280 x 720 frame, laid out from a few guides (L): a = sidebar width,
// b = list width, r = row height. Each function returns the screen's parts in drawing order; render.js draws them.
// Parts: rect, circle, line, text, mark. `fill` names a colour (palette below); `ink` outlines it.
export const W = 1280, H = 720;
export const PALETTE = {
  paper: '#fffdf6', sheet: '#ffffff', navy: '#172d63', line: '#c9d0dc', muted: '#7b879c',
  lilac: '#e3dcfb', butter: '#fbeec2', mint: '#d4f0e4', peach: '#fde0cf', sky: '#d9e8fb',
};

export const R = (x, y, w, h, o = {}) => ({ k: 'rect', x, y, w, h, r: o.r ?? 8, fill: o.fill, ink: o.ink ?? true, ...o });
export const T = (x, y, s, o = {}) => ({ k: 'text', x, y, s, size: o.size ?? 15, weight: o.weight ?? 500, color: o.color ?? 'navy', anchor: o.anchor ?? 'start' });
export const C = (cx, cy, r, fill) => ({ k: 'circle', cx, cy, r, fill, ink: true });
export const Ln = (x1, y1, x2, y2) => ({ k: 'line', x1, y1, x2, y2 });
export const M = (x, y, size, slug) => ({ k: 'mark', x, y, size, slug });

// the frame, title bar and sidebar every tool shares
function chrome(L, slug, name, nav, sel){
  const out = [R(0, 0, W, H, { r: 16, fill: 'paper' }), Ln(0, 44, W, 44), C(24, 22, 6, 'line'), C(44, 22, 6, 'line'), C(64, 22, 6, 'line')];
  out.push(R(0, 44, L.a, H - 44, { r: 0, fill: 'tool', ink: false }), Ln(L.a, 44, L.a, H));
  out.push(M(22, 64, 36, slug), T(68, 89, name, { size: 18, weight: 680 }));
  nav.forEach((n, i) => {
    const y = 136 + i * 50;
    if (i === sel) out.push(R(12, y - 4, L.a - 24, 42, { r: 10, fill: 'sheet' }));
    out.push(C(36, y + 17, 9, i === sel ? 'navy' : undefined), T(56, y + 23, n, { size: 15, weight: i === sel ? 650 : 500 }));
  });
  return out;
}

export function support(L){
  const x = L.a, bw = L.b, dx = L.a + L.b, dw = W - dx, rh = L.r;
  const out = chrome(L, 'happytohelp', 'HappyToHelp', ['Inbox', 'Customers', 'Knowledge base', 'Settings'], 0);
  out.push(T(x + 24, 92, 'Inbox', { size: 26, weight: 700 }), R(x + 20, 112, bw - 40, 40, { r: 10, fill: 'sheet' }), T(x + 44, 138, 'Search conversations', { size: 14, color: 'muted' }));
  const rows = [['Refund for a double charge', 'Charged twice for the March plan', '9:41'], ['Cannot log in', 'The reset link has expired', '9:17'],
    ['Change of address', 'Please send to the new office', '8:52'], ['Export my data', 'Need a copy of all invoices', '8:20'], ['Add two seats', 'Two people joining next week', 'Mon']];
  const avatars = ['mint', 'lilac', 'butter', 'peach', 'sky'];
  rows.forEach(([t, s, tm], i) => {
    const y = 168 + i * rh;
    if (y + rh > H) return;
    if (i === 0) out.push(R(x + 10, y + 2, bw - 20, rh - 6, { r: 10, fill: 'tool' }));
    out.push(C(x + 40, y + rh / 2, 17, avatars[i]), T(x + 70, y + rh / 2 - 4, t, { size: 15, weight: 650 }), T(x + 70, y + rh / 2 + 17, s, { size: 13, color: 'muted' }));
    out.push(T(x + bw - 22, y + rh / 2 - 4, tm, { size: 12, color: 'muted', anchor: 'end' }), Ln(x + 20, y + rh - 2, x + bw - 20, y + rh - 2));
  });
  out.push(C(dx + 40, 88, 20, 'mint'), T(dx + 72, 84, 'Refund for a double charge', { size: 17, weight: 680 }), T(dx + 72, 104, 'From a customer on the March plan', { size: 13, color: 'muted' }), Ln(dx, 126, W, 126));
  out.push(R(dx + 28, 150, Math.min(420, dw - 60), 74, { r: 14, fill: 'sheet' }), T(dx + 48, 182, 'I was charged twice for March.', { size: 14 }), T(dx + 48, 204, 'Can you refund one of them?', { size: 14 }));
  const dw2 = Math.min(560, dw - 56);
  out.push(R(dx + 28, 258, dw2, 230, { r: 14, fill: 'lilac' }), T(dx + 50, 292, 'Draft reply', { size: 13, weight: 680 }));
  ['Sorry about that. The second March charge is', 'refunded to your card and shows in 3 to 5 days.', 'Your receipt is attached.'].forEach((s, i) => out.push(T(dx + 50, 330 + i * 26, s, { size: 15 })));
  out.push(R(dx + 28 + dw2 - 120, 430, 100, 40, { r: 20, fill: 'navy' }), T(dx + 28 + dw2 - 70, 456, 'Send', { size: 14, weight: 650, color: 'sheet', anchor: 'middle' }));
  out.push(R(dx + 28, 520, dw2, 150, { r: 14, fill: 'butter' }), T(dx + 50, 554, 'What the agent did', { size: 13, weight: 680 }));
  ['Found both charges in Nectar', 'Refunded the second one', 'Drafted this reply for you to send'].forEach((s, i) => out.push(C(dx + 58, 584 + i * 28, 5, 'navy'), T(dx + 74, 589 + i * 28, s, { size: 14 })));
  return out;
}

export function invoices(L){
  const x = L.a, bw = L.b, dx = L.a + L.b, dw = W - dx, rh = L.r;
  const out = chrome(L, 'nectar', 'Nectar', ['Invoices', 'Customers', 'Plans', 'Usage', 'Settings'], 0);
  out.push(T(x + 24, 92, 'Invoices', { size: 26, weight: 700 }));
  ['All', 'Draft', 'Sent', 'Paid'].forEach((s, i) => out.push(R(x + 20 + i * 74, 110, 66, 32, { r: 16, fill: i === 0 ? 'navy' : 'sheet' }), T(x + 53 + i * 74, 131, s, { size: 13, weight: 600, anchor: 'middle', color: i === 0 ? 'sheet' : 'navy' })));
  const rows = [['INV-0142', 'Studio plan, 12 seats', '$1,140', 'Draft'], ['INV-0141', 'Team plan, 5 seats', '$475', 'Sent'], ['INV-0140', 'Usage, March', '$212', 'Paid'],
    ['INV-0139', 'Studio plan, 9 seats', '$855', 'Paid'], ['INV-0138', 'Team plan, 3 seats', '$285', 'Paid']];
  const pill = { Draft: 'butter', Sent: 'sky', Paid: 'mint' };
  rows.forEach(([n, s, a, st], i) => {
    const y = 160 + i * rh;
    if (y + rh > H) return;
    if (i === 0) out.push(R(x + 10, y + 2, bw - 20, rh - 6, { r: 10, fill: 'tool' }));
    out.push(T(x + 28, y + rh / 2 - 4, n, { size: 15, weight: 650 }), T(x + 28, y + rh / 2 + 17, s, { size: 13, color: 'muted' }));
    out.push(T(x + bw - 26, y + rh / 2 - 4, a, { size: 15, weight: 650, anchor: 'end' }), R(x + bw - 86, y + rh / 2 + 4, 60, 22, { r: 11, fill: pill[st] }), T(x + bw - 56, y + rh / 2 + 19, st, { size: 11, weight: 600, anchor: 'middle' }));
    out.push(Ln(x + 20, y + rh - 2, x + bw - 20, y + rh - 2));
  });
  const pw = Math.min(520, dw - 70), px = dx + (dw - pw) / 2;
  out.push(R(px, 78, pw, 600, { r: 6, fill: 'sheet' }), M(px + 32, 106, 40, 'nectar'), T(px + pw - 32, 128, 'Invoice INV-0142', { size: 20, weight: 700, anchor: 'end' }));
  out.push(T(px + pw - 32, 152, 'Due in 14 days', { size: 13, color: 'muted', anchor: 'end' }), Ln(px + 32, 190, px + pw - 32, 190));
  [['Studio plan', '12 seats', '$1,080'], ['Usage', '3,400 calls', '$60']].forEach(([a, b, c], i) => {
    const y = 232 + i * 56;
    out.push(T(px + 32, y, a, { size: 15, weight: 600 }), T(px + 32, y + 20, b, { size: 13, color: 'muted' }), T(px + pw - 32, y, c, { size: 15, weight: 600, anchor: 'end' }), Ln(px + 32, y + 34, px + pw - 32, y + 34));
  });
  out.push(R(px + 32, 372, pw - 64, 64, { r: 10, fill: 'tool' }), T(px + 52, 411, 'Total', { size: 16, weight: 650 }), T(px + pw - 52, 412, '$1,140', { size: 22, weight: 720, anchor: 'end' }));
  out.push(R(px + 32, 470, pw - 64, 120, { r: 10, fill: 'butter' }), T(px + 52, 502, 'Why this amount', { size: 13, weight: 680 }));
  ['12 seats from 1 March, 2 added on the 9th', 'Usage over the plan, billed at the plan rate'].forEach((s, i) => out.push(T(px + 52, 530 + i * 26, s, { size: 14 })));
  out.push(R(px + pw - 182, 612, 150, 42, { r: 21, fill: 'navy' }), T(px + pw - 107, 639, 'Send invoice', { size: 14, weight: 650, color: 'sheet', anchor: 'middle' }));
  return out;
}

export function hiring(L){
  const x = L.a, cw = (W - L.a - 24) / 4;
  const out = chrome(L, 'lodge', 'Lodge', ['Vacancies', 'Candidates', 'Interviews', 'Offers'], 1);
  out.push(T(x + 24, 92, 'Support engineer', { size: 26, weight: 700 }), T(x + 24, 118, 'Approved vacancy, two openings', { size: 14, color: 'muted' }));
  const cols = [['Applied', 4, 'sky'], ['Screen', 3, 'lilac'], ['Interview', 2, 'butter'], ['Offer', 1, 'tool']];
  const roles = ['Six years in support', 'Led a help desk', 'Writes clear docs', 'Night shift, EU', 'Knows billing', 'Two languages'];
  cols.forEach(([name, n, fill], c) => {
    const cx = x + 12 + c * cw;
    out.push(R(cx, 140, cw - 12, H - 160, { r: 12, fill: 'sheet' }), T(cx + 18, 172, name, { size: 15, weight: 680 }), T(cx + cw - 30, 172, String(n), { size: 13, color: 'muted', anchor: 'end' }));
    for (let i = 0; i < n; i++){
      const y = 192 + i * 118;
      out.push(R(cx + 12, y, cw - 36, 104, { r: 10, fill }), C(cx + 40, y + 32, 15, 'paper'));
      out.push(T(cx + 64, y + 30, `Candidate ${String.fromCharCode(65 + c * 4 + i)}`, { size: 14, weight: 650 }), T(cx + 64, y + 50, roles[(c * 2 + i) % roles.length], { size: 12, color: 'muted' }));
      if (c === 3) out.push(R(cx + 28, y + 64, cw - 68, 28, { r: 14, fill: 'navy' }), T(cx + 28 + (cw - 68) / 2, y + 83, 'Offer ready', { size: 12, weight: 650, color: 'sheet', anchor: 'middle' }));
      else out.push(Ln(cx + 28, y + 80, cx + cw - 52, y + 80));
    }
  });
  return out;
}

export const TOOLS = {
  support: { build: support, pastel: '#a9e5ed', name: 'HappyToHelp' },
  invoices: { build: invoices, pastel: '#ffc6c0', name: 'Nectar' },
  hiring: { build: hiring, pastel: '#ffc6bd', name: 'Lodge', board: true },
};
export const LAYOUT = { a: 240, b: 420, r: 92 };

// the guides and dimension lines for a layout: columns at 0, a, a + b, W
function guides(L, tool){
  const xs = tool.board ? [0, L.a, W] : [0, L.a, L.a + L.b, W];
  const g = [];
  for (const x of xs) g.push({ x1: x, y1: -90, x2: x, y2: H + 120 });
  for (const y of [0, 44, H]) g.push({ x1: -120, y1: y, x2: W + 120, y2: y });
  const dims = [];
  for (let i = 0; i < xs.length - 1; i++) dims.push({ x1: xs[i], x2: xs[i + 1], y: H + 70, label: String(Math.round(xs[i + 1] - xs[i])) });
  dims.push({ x1: 0, x2: W, y: -52, label: String(W) });
  return { g, dims };
}

// the wide screen: three columns from two column guides and a row guide, dragged on "Change anything"
export const WIDE = {
  W, H, pad: [170, 120, 130, 130], tools: TOOLS, layout: LAYOUT, guides,
  handles: [
    { key: 'a', axis: 'x', label: 'Sidebar width', at: (L) => [L.a, H + 34], from: (lx, ly, L) => lx },
    { key: 'b', axis: 'x', label: 'List width', at: (L) => [L.a + L.b, H + 34], from: (lx, ly, L) => lx - L.a },
    { key: 'r', axis: 'y', label: 'Row height', at: (L) => [L.a + 8, 168 + L.r], from: (lx, ly) => ly - 168 },
  ],
  limits: { a: [150, 420], b: [300, 640], r: [68, 128] },
  clamp(k, x, L){ if (k === 'a') x = Math.min(x, W - 360 - L.b); if (k === 'b') x = Math.min(x, W - 360 - L.a); return x; },
  hint: 1,
};
