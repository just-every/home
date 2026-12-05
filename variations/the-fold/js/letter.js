// The close. The folded company waits where it folded until the close, scrolling up from below, reaches it; then the
// page carries it to its place above the form, opening flat on the way: the same sheet, floor plan up, that held the
// whole company. When the form goes through, that sheet folds itself into a paper plane
// and flies off the page, carrying the email the visitor typed (written on it here, in this browser only). The swap
// from the sheet's twelve panels to the plane's pieces happens while both lie flat in the same place, with the same
// print, so nothing on screen changes. The Review strip replays the flight.
import * as THREE from 'three';
import { buildPlane, LW } from './plane-fold.js';
import { letterTexture } from './letter-print.js';
import { smooth, lerp } from './spring.js';
import { inkMaterial } from './ink-material.js';

const FOLD = 1.25, FLY = 2.1;   // seconds
const F = LW / 1.6;              // the flight path is drawn for a sheet 1.6 long

export function createLetter({ scene, camera, sheet, sheetCanvas, still, go }) {
  const print = letterTexture(sheetCanvas);
  const front = inkMaterial({ map: print.texture });
  const back = inkMaterial({ color: '#f1ebde', side: THREE.BackSide });
  const ink = new THREE.LineBasicMaterial({ color: '#0b2660', transparent: true, opacity: 0.25 });
  const plane = buildPlane(front, back, ink);
  const holder = new THREE.Group();
  holder.add(plane.group);
  holder.visible = false;
  scene.add(holder);
  plane.set(0, 0, 0);

  const form = document.getElementById('waitlist');
  const close = document.querySelector('.beat-close');
  const slot = document.querySelector('.letter-paper');
  const trail = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineDashedMaterial({ color: '#0b2660', dashSize: 0.05, gapSize: 0.04, transparent: true }));
  trail.frustumCulled = false;
  trail.visible = false;
  scene.add(trail);
  const pts = [];

  let flight = null;   // { at, replay }
  let sent = false;
  let caught = 0, lead = 0;
  const FOLD_AT = new THREE.Vector3(-0.8, 0.05, 1.1);   // the folded stack's middle (the root panel) when nothing moves it
  const FOLD_W = 1.6;                                    // and its width
  const v = new THREE.Vector3();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.04), hit = new THREE.Vector3();
  const to = new THREE.Vector3();

  function onScreen(x, y) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(pl, hit) ? hit.clone() : null;
  }
  // the sheet's place over the form: its centre and its scale, from the slot on screen
  function slotPose() {
    const r = slot.getBoundingClientRect();
    const c = onScreen(r.left + r.width / 2, r.top + r.height / 2), a = onScreen(r.left, r.top + r.height / 2), b = onScreen(r.right, r.top + r.height / 2);
    if (!c || !a || !b) return null;
    return { at: c, k: a.distanceTo(b) / LW };
  }

  // the form went through: fold and fly, then show the answer
  new MutationObserver(() => { if (form.hidden && !flight) fly(false); }).observe(form, { attributes: true, attributeFilter: ['hidden'] });

  function fly(replay) {
    if (flight) return;
    if (replay) go(5.6);
    print.write(form.elements.email.value.trim());
    close.classList.add('is-sending');
    flight = { at: performance.now() + (replay ? 350 : 0), replay };
    pts.length = 0;
  }

  return {
    foldAt: FOLD_AT,
    fly,
    caught: () => caught,
    update(t, dt, now) {
      const g = sheet.group;
      // caught: 0 until the slot above the form, scrolling up, reaches the folded sheet; 1 once the close has settled.
      // From the meeting on the sheet rides in the slot, opening and taking the slot's size as it goes.
      if (t > 4.9) {
        const r = slot.getBoundingClientRect(), cr = close.getBoundingClientRect();
        const y = r.top + r.height / 2, end = y - cr.top;
        v.copy(FOLD_AT).project(camera);
        const meet = Math.max((1 - v.y) / 2 * innerHeight, end + 120);
        caught = smooth(meet, end + 1, y);
        // (and as the close comes up the window, the folded sheet slides across to stand over the slot, so on a wide
        // screen, where the words stand beside the slot, it never passes over them)
        lead = Math.max(caught, smooth(innerHeight, innerHeight * 0.6, cr.top));
      } else caught = lead = 0;
      const pose = lead > 0 ? slotPose() : null;
      if (pose) {
        to.copy(pose.at);
        // the paper's middle and size in its own frame (they change as the sheet opens), from last frame's pose; a
        // panel standing up on its way open counts double, as it rises toward the camera
        const sp = sheet.span(), s0 = g.scale.x;
        const mx = (sp.cx - g.position.x) / s0, mz = (sp.cz - g.position.z) / s0;
        const s = lerp(FOLD_W, LW * pose.k, caught) / (Math.max(sp.w, 2 * sp.h) / s0);
        g.scale.setScalar(s);
        g.position.set(lerp(FOLD_AT.x, to.x, lead) - s * mx, lerp(g.position.y, to.y, caught), Math.min(FOLD_AT.z, to.z) - s * mz);
      } else {
        g.position.x = g.position.z = 0;
        g.scale.setScalar(1);
      }
      const settled = caught > 0.98 && sheet.flatness() > 0.97;
      close.classList.toggle('is-ready', settled);
      g.visible = !(flight || (sent && t > 5.05));
      holder.visible = Boolean(flight);
      if (!flight) { trail.visible = false; return; }

      // the flight: the plane's pieces take the sheet's place exactly, then fold and fly
      holder.position.copy(to);
      holder.scale.setScalar(pose ? pose.k : g.scale.x);
      const s = Math.max(0, (now - flight.at) / 1000);
      if (still) { finish(); return; }
      plane.set(smooth(0, 0.4, s), smooth(0.38, 0.8, s), smooth(0.78, 1.15, s));
      ink.opacity = 0.25 + 0.75 * smooth(0, 0.3, s);
      const f = Math.max(0, s - FOLD) / FLY;
      const e = f * f;
      // flying off the page: a dip, then across and up the screen, shrinking into the distance, banking as it turns
      plane.group.position.set(F * (e * 7.5 - Math.sin(Math.min(1, f * 2.5) * Math.PI) * 0.25), F * (0.12 + Math.sin(Math.min(1, f * 1.4) * Math.PI) * 0.35), -F * e * 4.6);
      plane.group.rotation.set(Math.sin(f * 7) * 0.4 * smooth(0, 0.3, f), Math.atan2(4.6, 7.5) * smooth(0, 0.35, f), smooth(0, 0.25, f) * 0.22);
      plane.group.scale.setScalar(1 - 0.72 * smooth(0, 1, f));
      if (f > 0) {
        pts.push(plane.group.localToWorld(new THREE.Vector3(-0.4 * F, 0.05 * F, 0)));
        trail.geometry.dispose();
        trail.geometry = new THREE.BufferGeometry().setFromPoints(pts);
        trail.computeLineDistances();
        trail.visible = true;
        trail.material.opacity = 1 - smooth(0.7, 1, f);
      }
      if (f >= 1) finish();
      function finish() {
        const replay = flight.replay;
        flight = null;
        trail.visible = false;
        holder.visible = false;
        plane.set(0, 0, 0); plane.group.position.set(0, 0, 0); plane.group.rotation.set(0, 0, 0); plane.group.scale.setScalar(1);
        ink.opacity = 0.25;
        close.classList.remove('is-sending');
        if (replay) print.write('');
        else { sent = true; close.classList.add('is-sent'); }
      }
    },
  };
}
