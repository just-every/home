// The name plates: one card hung over each district's aisle, "{Name} · Billing", with the mark of the district's lead
// tool. They are DOM over the canvas so the typed name is crisp type, and it is only ever set with textContent. A
// plate drops in as its district inks and scales with its distance. Each hangs where its district projects, but is
// composed for reading: tilted at most a few degrees toward the drum's local up, pulled inside the frame rather than
// cut by it, and nudged apart so no two plates, and no plate and the copy, ever overlap (plate-layout.js).
import * as THREE from 'three';
import { W, drumPoint, twistAt, wrapS, phiOf, DISTRICTS } from './world.js';
import { composePlates, touchesCopy } from './plate-layout.js';

const _p = new THREE.Vector3(), _u = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3();
const STRING = 52;      // px above the card its two hanging strings take (css/hero.css)

export function setupPlates(layer){
  const plates = DISTRICTS.map((d) => {
    const el = document.createElement('div');
    el.className = 'plate';
    el.style.setProperty('--pl-ink', d.ink);
    const card = document.createElement('div');
    card.className = 'plate-card';
    const img = document.createElement('img');
    img.src = `/marks/${d.tools[0]}.svg`;
    img.alt = '';
    img.width = 40; img.height = 40;
    const name = document.createElement('b');
    const dot = document.createElement('i');
    dot.textContent = '·';
    const dist = document.createElement('span');
    dist.textContent = d.name;
    card.append(img, name, dot, dist);
    el.append(card);
    layer.append(el);
    return { el, name, o: -1, tf: '', w: 0, h: 0, dx: 0, dy: 0, seen: false };
  });
  let natural = 0, last = performance.now();
  const measure = () => plates.forEach((p) => { p.w = p.el.offsetWidth; p.h = p.el.offsetHeight; });
  const nav = document.querySelector('.nav');
  return {
    setName(text){
      let changed = false;
      // a long name hangs on two lines, the name over its district, so the plate stays narrow enough to place
      const stacked = Array.from(text).length > 13;
      plates.forEach((p) => {
        if (p.name.textContent !== text){ p.name.textContent = text; changed = true; }
        if (p.el.classList.contains('stacked') !== stacked){ p.el.classList.toggle('stacked', stacked); changed = true; }
      });
      if (changed) measure();
    },
    // st (story.js): plateZ, plateH where the plates hang (down the axis, and above the surface along its normal) and
    // plateM their height in metres; arrival(d): 0..1 drop-in; avoid: the copy's rect; since(d): when d inked (-1: not)
    update(camera, w, h, twist, st, arrival, avoid, since){
      if (!plates[0].w) measure();
      const now = performance.now(), dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      const phone = w < 600;
      // a phone while typing: the keyboard covers the hall, so the newest plates hang in a slot under the field
      const slot = phone && st.lift < 0.5 && avoid;
      const newest = slot ? plates.map((p, i) => i).filter((i) => since(i) > -1e2).sort((a, b) => since(b) - since(a)) : null;
      const z = st.plateZ, H = st.plateH, PLATE_M = st.plateM;
      if (!natural) natural = plates[0].el.offsetHeight || 48;
      const f = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      // the layer scrolls away with the hall's stage once the track lets go, and the nav stays: measure against the layer
      const top = nav.getBoundingClientRect().bottom - layer.getBoundingClientRect().top + 14;
      const items = [];
      plates.forEach((p, i) => {
        const s = wrapS(i * W.DCOLS * W.SPS) + twistAt(twist, z);
        drumPoint(s, H, z, _p);
        const ph = phiOf(s);
        _u.set(-Math.sin(ph), Math.cos(ph), 0);
        const k = arrival(i);
        let o = k;
        const dist = _p.distanceTo(camera.position);
        _a.copy(_p).project(camera);
        _b.copy(_p).addScaledVector(_u, 1).project(camera);
        if (_a.z > 1 || _a.z < -1 || o < 0.01) o = 0;
        const x = (_a.x + 1) / 2 * w, y = (1 - _a.y) / 2 * h;
        // no plate takes more than about a fifth of a wide frame, however long the name
        const scale = Math.min(Math.max(PLATE_M * f / dist / natural, phone ? 0.52 : 0.5), phone ? 0.8 : 0.95, phone ? 1 : Math.max(0.55, 0.165 * w / (p.w || 1)));
        if (o && (x < -w * 0.6 || x > w * 1.6 || y < -h * 0.5 || y > h * 1.5)) o = 0;
        o *= Math.exp(-Math.pow(dist / 160, 2));
        // the drum's local up as it lands on screen, folded so no plate is upside down, then eased toward level:
        // every plate reads left to right, tilted only enough to say which way its aisle runs
        let ang = Math.atan2(-((_b.y - _a.y) * h), (_b.x - _a.x) * w) * 180 / Math.PI + 90;
        if (ang > 180) ang -= 360;
        if (ang > 95) ang -= 180; else if (ang < -95) ang += 180;
        const tilt = Math.max(Math.min(ang * 0.3, 9), -9);
        if (slot){
          const at = newest.indexOf(i);
          o = at < 0 || at > 1 ? 0 : k;
          items.push({ p, o, x: w / 2, y: avoid.bottom + 84 + at * 62, ang: 0, scale: at === 0 ? 0.9 : 0.74, k, fixed: true });
        } else items.push({ p, o, x, y, ang: tilt, scale, k, fixed: false });
      });
      if (!slot) composePlates(items, { w, h, top, avoid, string: STRING });
      // the composed offset eases in, so a plate nudged aside glides there instead of jumping
      const ease = 1 - Math.exp(-dt * 10);
      items.forEach((it) => {
        const { p, x, y, ang, scale, k, lx, ly } = it;
        let { o } = it, px = x, py = y;
        if (o && lx !== undefined){
          const tx = lx - x, ty = ly - y;
          if (!p.seen){ p.dx = tx; p.dy = ty; } else { p.dx += (tx - p.dx) * ease; p.dy += (ty - p.dy) * ease; }
          px = x + p.dx; py = y + p.dy;
          // a plate never crosses the copy on its way: while the glide would carry it over the words it is not shown,
          // and it comes back at its place once clear
          // (and while it drops in on arrival, from where it is in its drop)
          if (touchesCopy(it, px, py + (1 - k) * -90 * scale, avoid)){ o = 0; p.dx = tx; p.dy = ty; }
        }
        p.seen = o > 0;
        const drop = (1 - k) * -90;
        const tf = o ? `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${ang.toFixed(1)}deg) scale(${scale.toFixed(3)}) translate(-50%, -50%) translateY(${drop.toFixed(1)}px)` : p.tf;
        if (tf !== p.tf){ p.tf = tf; p.el.style.transform = tf; }
        // the second plate in the phone's slot hangs from the first on short strings, never across its card
        const chained = slot && newest.indexOf(plates.indexOf(p)) === 1;
        if (chained !== p.chained){ p.chained = chained; p.el.classList.toggle('chained', chained); }
        const oo = Math.round(o * 100) / 100;
        if (oo !== p.o){ p.o = oo; p.el.style.opacity = String(oo); p.el.style.visibility = oo > 0 ? 'visible' : 'hidden'; }
      });
    },
  };
}
