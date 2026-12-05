// One ink-drawn desk at work, as inline SVG: a top with a lit lip and thickness, a two-drawer pedestal with pulls
// and feet, legs, the shadow it sits in, and the things on it (a screen or a laptop, papers, a plant or a mug),
// with its tool's mark standing at the back. The colour is the tool's pastel. Seeded by index, so every desk in a
// field differs and the same desk is the same everywhere. The hatching patterns live once in the page (DEFS).
// Perspective: one vanishing point above the desk (80, 26), the back of everything at 0.694 of its front.
// (From the quiet-room page.)
const INK = '#243c60';
export const mix = (hex, to, k) => {
  const n = parseInt(hex.slice(1), 16), t = parseInt(to.slice(1), 16);
  const c = [16, 8, 0].map((s) => Math.round(((n >> s) & 255) * (1 - k) + ((t >> s) & 255) * k));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
};

// the shared patterns and the soft floor shadow, put in the page once
export const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
  <pattern id="qr-hatch" patternUnits="userSpaceOnUse" width="3.2" height="3.2" patternTransform="rotate(52)"><rect width="3.2" height="3.2" fill="none"/><line x1="0" y1="0" x2="0" y2="3.2" stroke="${INK}" stroke-width=".7" stroke-opacity=".42"/></pattern>
  <pattern id="qr-hatch-lg" patternUnits="userSpaceOnUse" width="5.4" height="5.4" patternTransform="rotate(52)"><line x1="0" y1="0" x2="0" y2="5.4" stroke="${INK}" stroke-width="1.1" stroke-opacity=".4"/></pattern>
  <radialGradient id="qr-floor" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${INK}" stop-opacity=".26"/><stop offset=".6" stop-color="${INK}" stop-opacity=".12"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></radialGradient>
  <linearGradient id="qr-under" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${INK}" stop-opacity=".42"/><stop offset="1" stop-color="${INK}" stop-opacity="0"/></linearGradient>
  <linearGradient id="qr-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
</defs></svg>`;

const r6 = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

function screen(i, tool){
  const a = mix(tool.pastel, INK, 0.25);
  if (r6(i, 1) < 0.62){
    // a monitor on a stand, its screen showing the tool at work
    return `<g class="prop"><ellipse cx="107" cy="64.5" rx="9" ry="2.2" fill="${INK}" opacity=".18"/>
      <path d="M100 64 H114 L112 61.5 H102 Z" fill="#e9e4d6" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M105.6 61.5 V57 H108.4 V61.5" fill="#d9d3c3" stroke="${INK}" stroke-width="1.1"/>
      <rect x="89" y="36" width="36" height="22" rx="2.2" fill="#2c4167" stroke="${INK}" stroke-width="1.4"/>
      <rect x="91.3" y="38.2" width="31.4" height="17.4" rx="1" fill="#fffdf4"/>
      <rect x="91.3" y="38.2" width="31.4" height="3.6" fill="${tool.pastel}"/>
      <path d="M94 45 H110 M94 48.4 H116 M94 51.8 H106" stroke="${a}" stroke-width="1.3" stroke-linecap="round"/>
      <rect x="112" y="44" width="7.5" height="9" rx="1" fill="${tool.pastel}" stroke="${a}" stroke-width=".8"/></g>`;
  }
  // an open laptop
  return `<g class="prop"><path d="M92 65.5 H124 L120.5 61.8 H95.5 Z" fill="#e7e2d4" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M97 63.6 H119" stroke="${INK}" stroke-width=".7" opacity=".5"/>
    <path d="M95.5 61.8 L97.5 44 H118.5 L120.5 61.8 Z" fill="#2c4167" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M98 59.8 L99.6 46 H116.4 L118 59.8 Z" fill="#fffdf4"/>
    <path d="M101.5 50 H113 M101 53.4 H115 M100.6 56.6 H109" stroke="${a}" stroke-width="1.2" stroke-linecap="round"/>
    <path d="M99.6 46 H116.4 L116.7 48.6 H99.3 Z" fill="${tool.pastel}"/></g>`;
}
function side(i){
  if (r6(i, 2) < 0.5){
    // a plant in a pot
    return `<g class="prop"><ellipse cx="136" cy="68.6" rx="6" ry="1.6" fill="${INK}" opacity=".2"/>
      <path d="M131 61 H141 L139.4 68.4 H132.6 Z" fill="#e8a27f" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M130.6 61 H141.4" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>
      <path d="M136 61 C134 55 130 53 127.5 52.5 C129 56 131.5 59 136 61 Z M136 61 C137 54 140.5 50.5 143.5 50 C142.5 54.5 139.5 58.5 136 61 Z M136 61 C135.6 55 136 51 137.4 47.5 C138.6 51.5 138 56 136 61 Z" fill="#9fd0a2" stroke="${INK}" stroke-width="1.05" stroke-linejoin="round"/></g>`;
  }
  // a mug
  return `<g class="prop"><ellipse cx="136" cy="68.4" rx="5" ry="1.4" fill="${INK}" opacity=".2"/>
    <path d="M131.5 60.5 V67 Q131.5 68.6 136 68.6 Q140.5 68.6 140.5 67 V60.5" fill="#fffdf4" stroke="${INK}" stroke-width="1.2"/>
    <ellipse cx="136" cy="60.5" rx="4.5" ry="1.4" fill="#8a6a52" stroke="${INK}" stroke-width="1.1"/>
    <path d="M140.5 62.2 Q144 62.2 144 64.3 Q144 66.4 140.5 66.2" fill="none" stroke="${INK}" stroke-width="1.2"/></g>`;
}

// tool: { slug, pastel }. i: a seed. opts.tray: an in-tray on the front left (the runs draw work into it)
export function deskMarkup(tool, i = 0, opts = {}){
  const top = mix(tool.pastel, '#fffdf4', 0.3), face = mix(tool.pastel, INK, 0.16), ped = mix(tool.pastel, INK, 0.1), dark = mix(tool.pastel, INK, 0.42);
  const tray = opts.tray ? `<g class="prop tray"><path d="M14 69.6 L18.5 62.4 H45 L46.5 69.6 Z" fill="#efe9da" stroke="${INK}" stroke-width="1.15" stroke-linejoin="round"/>
      <path d="M14 69.6 H46.5 V71.4 H14 Z" fill="${dark}" stroke="${INK}" stroke-width="1"/></g>` : '';
  // the papers: a short stack lying at an angle in front of the screen
  const papers = `<g class="sheet"><path d="M57 70 L61 61.6 L81 62.6 L79 71 Z" fill="#f4efe2" stroke="${INK}" stroke-width="1"/>
      <path d="M56 68.6 L60.4 60.4 L80.6 61.2 L78.4 69.6 Z" fill="#fffdf4" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>
      <path d="M62.5 63.6 H75 M61.6 65.6 H73.6 M60.8 67.4 H69" stroke="${INK}" stroke-width=".8" opacity=".5" stroke-linecap="round"/></g>`;
  const scuff = r6(i, 3) < 0.5 ? `<path d="M34 66.5 q6 -1 11 0 M118 69.6 q4 -.6 8 0" stroke="#fff" stroke-width=".9" opacity=".55" fill="none" stroke-linecap="round"/>`
    : `<ellipse cx="40" cy="66" rx="3.6" ry="1.1" fill="none" stroke="${INK}" stroke-width=".55" opacity=".25"/>`;
  return `<svg viewBox="0 0 160 132" aria-hidden="true" focusable="false">
  <ellipse class="floor" cx="80" cy="123" rx="78" ry="9" fill="url(#qr-floor)"/>
  <g class="body" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">
    <path class="under" d="M17 80 H101 L93.9 92.7 H34.9 Z" fill="url(#qr-under)" stroke="none"/>
    <path d="M33.6 80 V92.7 M36.4 80 V92.4" stroke-width="1.2" opacity=".75"/>
    <path class="leg" d="M12.4 80 H18.6 V121.4 H12.4 Z" style="--c:${face}"/>
    <path d="M11.4 121.4 H19.6 V123.4 H11.4 Z" fill="${INK}" stroke-width="1"/>
    <path class="side hat" d="M100 80 V122 L93.9 92.7 L93.1 80 Z" stroke-width="1.2"/>
    <path class="ped" d="M100 80 H146 V122 H100 Z" style="--c:${ped}"/>
    <path class="hat" d="M100 80 H146 V84.5 H100 Z" stroke="none" opacity=".9"/>
    <path d="M101.5 101 H144.5 M101.5 84.5 H144.5" stroke-width="1.1"/>
    <rect x="116.5" y="90.6" width="13" height="2.8" rx="1.4" fill="#fffdf4" stroke-width="1"/>
    <rect x="116.5" y="109.6" width="13" height="2.8" rx="1.4" fill="#fffdf4" stroke-width="1"/>
    <path d="M101 122 H107 V124 H101 Z M139 122 H145 V124 H139 Z" fill="${INK}" stroke-width="1"/>
    <path class="face" d="M8 72 H152 V80.4 H8 Z" style="--c:${face}"/>
    <path d="M8.8 72.9 H151.2" stroke="#fffdf4" stroke-width="1.1" opacity=".75"/>
    <path class="top" d="M30 58 H130 L152 72 H8 Z" style="--c:${top}"/>
    <path d="M30 58 H130 L152 72 H8 Z" fill="url(#qr-sheen)" stroke="none" opacity=".7"/>
  </g>
  <g class="wear">${scuff}</g>
  ${tray}${papers}${screen(i, tool)}${side(i)}
  <g class="mk"><ellipse cx="50" cy="64" rx="7" ry="1.8" fill="${INK}" opacity=".2"/><path d="M47 63.6 L48.4 58.5 H51.6 L53 63.6 Z" fill="#e9e4d6" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>
    <circle cx="50" cy="46" r="13" fill="#fffdf4" stroke="${INK}" stroke-width="1.5"/><image href="/marks/${tool.slug}.svg" x="40.5" y="36.5" width="19" height="19"/></g>
</svg>`;
}
