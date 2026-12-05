// "Your desk stays clear.": the close. A quiet room at the end of the day, its desk bare in the window light
// (art/clear-room.svg, inlined so its parts can be reached), beside the waitlist form. When the form really
// succeeds (or the review strip replays it), the desk lamp clicks on over the bare desk: your place is kept.
const SVG_NS = 'http://www.w3.org/2000/svg';

export function setupClose(){
  const art = document.getElementById('close-art');
  let t = 0, ready = null;
  async function load(){
    const text = await fetch(new URL('../art/clear-room.svg', import.meta.url)).then((r) => { if (!r.ok) throw new Error('clear-room.svg ' + r.status); return r.text(); });
    art.innerHTML = text;
    const svg = art.querySelector('svg');
    svg.removeAttribute('role'); svg.removeAttribute('aria-labelledby'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg.querySelectorAll('title, desc').forEach((n) => n.remove());
    // the whole room, nothing cut: every line at full ink. Only the room's own floor-and-wall wash (and the steep right
    // wall's fills) melts into the paper at its edges, so no hard polygon shows and the drawing stays strong
    svg.setAttribute('viewBox', '40 10 740 610');
    const defs = document.createElementNS(SVG_NS, 'defs');
    defs.innerHTML = `<radialGradient id="cl-fade" gradientUnits="userSpaceOnUse" cx="420" cy="330" r="330" gradientTransform="translate(420 330) scale(1.1 0.98) translate(-420 -330)">
        <stop offset=".62" stop-color="#fff"/><stop offset="1" stop-color="#000"/></radialGradient>
      <mask id="cl-wash" maskUnits="userSpaceOnUse" x="0" y="0" width="800" height="640"><rect width="800" height="640" fill="url(#cl-fade)"/></mask>`;
    svg.prepend(defs);
    svg.getElementById('scene-room').setAttribute('mask', 'url(#cl-wash)');
    svg.querySelectorAll('#window-and-view > path[fill="#e6dece"]').forEach((p) => p.setAttribute('mask', 'url(#cl-wash)'));
    // the lamp's light, drawn under the lamp and over the desk: a warm pool where the shade points, and the bulb
    const lamp = svg.getElementById('desk-lamp').getBBox(), desk = svg.getElementById('desk').getBBox();
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'lamp-light');
    g.innerHTML = `<defs><radialGradient id="cl-pool"><stop offset="0" stop-color="#ffe39a" stop-opacity=".85"/><stop offset=".55" stop-color="#ffe39a" stop-opacity=".35"/><stop offset="1" stop-color="#ffe39a" stop-opacity="0"/></radialGradient></defs>
      <ellipse cx="${(lamp.x + lamp.width * 0.35).toFixed(1)}" cy="${(desk.y + desk.height * 0.22).toFixed(1)}" rx="${(desk.width * 0.26).toFixed(1)}" ry="${(desk.height * 0.12).toFixed(1)}" fill="url(#cl-pool)"/>
      <ellipse cx="${(lamp.x + lamp.width * 0.42).toFixed(1)}" cy="${(lamp.y + lamp.height * 0.38).toFixed(1)}" rx="${(lamp.width * 0.5).toFixed(1)}" ry="${(lamp.height * 0.4).toFixed(1)}" fill="url(#cl-pool)"/>`;
    svg.getElementById('desk-lamp').before(g);
  }
  ready = load();
  function reset(){ clearTimeout(t); art.classList.remove('lit', 'click'); }
  function play(){
    reset();
    void art.offsetWidth;
    art.classList.add('click');
    t = setTimeout(() => art.classList.add('lit'), 180);
  }
  // the form's real success: the kit replaces the form with .waitlist-done
  new MutationObserver((list) => { for (const m of list) for (const n of m.addedNodes) if (n.classList && n.classList.contains('waitlist-done')) play(); })
    .observe(document.querySelector('.close-copy'), { childList: true, subtree: true });
  return { play, reset, ready };
}
