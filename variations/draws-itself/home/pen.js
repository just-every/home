// The pen: a modern technical pen in navy ink with a vermilion nib, drawn over the scene with its point exactly where
// the drawing is happening. It lays the horizon, waits at the right vanishing point while the fans run out, rides the
// drawing front, and once the visitor moves over the hall it is their cursor.
export function penSvg(id = "pen-glow"){
  // the pen along +x from its point at (0, 0); turned up and to the right by the wrapper
  return `<svg class="pen-svg" width="1" height="1" viewBox="0 0 1 1" overflow="visible" aria-hidden="true" focusable="false">
  <defs><radialGradient id="${id}"><stop offset="0" stop-color="#ff7a4d" stop-opacity=".75"/><stop offset="1" stop-color="#ff7a4d" stop-opacity="0"/></radialGradient></defs>
  <circle class="pen-glow" r="16" fill="url(#${id})"/>
  <g transform="rotate(-38)">
    <path d="M0 0 L16 -1.1 L16 1.1 Z" fill="#e0482b"/>
    <path d="M16 -1.6 H24 V1.6 H16 Z" fill="#c8ccd4" stroke="#172d63" stroke-width="1"/>
    <path d="M24 -2.2 L52 -6.5 L52 6.5 L24 2.2 Z" fill="#e7e9ee" stroke="#172d63" stroke-width="1.2"/>
    <path d="M30 -2.6 L52 -5.8" stroke="#fff" stroke-width="1.2"/>
    <path d="M52 -7.5 H112 V7.5 H52 Z" fill="#fbf7ee" stroke="#172d63" stroke-width="1.3"/>
    <path d="M58 -7.5 V7.5 M64 -7.5 V7.5 M70 -7.5 V7.5 M76 -7.5 V7.5 M82 -7.5 V7.5 M88 -7.5 V7.5 M94 -7.5 V7.5 M100 -7.5 V7.5 M106 -7.5 V7.5" stroke="#4a5f8c" stroke-width=".8"/>
    <path d="M112 -8.6 H330 Q336 -8.6 336 -2.5 V2.5 Q336 8.6 330 8.6 H112 Z" fill="#1b3068" stroke="#0c2152" stroke-width="1.2"/>
    <path d="M118 -5.2 H326" stroke="#5e78b4" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M112 -8.6 H124 V8.6 H112 Z" fill="#e0482b"/>
    <path d="M250 -8.6 V8.6" stroke="#0c2152" stroke-width="1"/>
  </g></svg>`;
}

export function makePen(host){
  const el = document.createElement('div');
  el.className = 'pen';
  el.innerHTML = penSvg();
  host.append(el);
  const st = { x: -400, y: -400, tx: -400, ty: -400, snap: true, scale: 1, rot: -38, rotTo: -38 };
  return {
    el, st,
    // aim the point at (x, y) CSS px; snap: put it there now (the cursor, the horizon)
    aim(x, y, snap = false){ st.tx = x; st.ty = y; if (snap){ st.x = x; st.y = y; } },
    update(dt){
      const k = 1 - Math.exp(-dt * 14);
      st.x += (st.tx - st.x) * k; st.y += (st.ty - st.y) * k;
      st.rot += (st.rotTo - st.rot) * (1 - Math.exp(-dt * 6));
      el.style.transform = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0) rotate(${(st.rot + 38).toFixed(2)}deg) scale(${st.scale})`;
    },
    show(on){ el.classList.toggle('is-on', on); },
  };
}

// the pen leans away from the words: the first angle (degrees, screen; negative points the barrel up) whose barrel,
// len px long from its point at (x, y), stays clear of the text block rect
const ANGLES = [-38, -14, 22, 48];
export function clearAngle(x, y, rect, len){
  const pad = 16;
  for (const a of ANGLES){
    const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
    let hit = false;
    for (let k = 0; k <= 12 && !hit; k++){
      const qx = x + c * len * k / 12, qy = y + s * len * k / 12;
      hit = qx > rect.left - pad && qx < rect.right + pad && qy > rect.top - pad && qy < rect.bottom + pad;
    }
    if (!hit) return a;
  }
  return ANGLES[ANGLES.length - 1];
}
