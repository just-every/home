// The rain room: one fixed canvas under the whole page, a GPU simulation of tens of thousands of slips, and the
// stages (stages/*.js) that say, as you scroll, where the dry circle is and what the rain is doing.
import * as THREE from 'three';
import { slipSide, STILL } from './config.js';
import { layoutDesks, seedSlips } from './layout.js';
import { loadTools, makePlates } from './tools.js';
import { Sim } from './sim.js';
import { makeSlips, loadSprites } from './slips.js';
import { makeDesks } from './desks.js';
import { makeFloor } from './floor.js';
import { Circles } from './circles.js';
import { Pointer } from './pointer.js';
import { Director } from './director.js';

// colours are given as the page's own hex values and drawn as they are: no conversion to linear light
THREE.ColorManagement.enabled = false;
const canvas = document.getElementById('rain');
const params = new URLSearchParams(location.search);

async function boot() {
  const W = innerWidth, H = innerHeight;
  const dpr = Math.min(devicePixelRatio || 1, W < 760 ? 1.5 : 2);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: dpr < 2, alpha: false, powerPreference: 'high-performance' });
  if (!renderer.extensions.has('EXT_color_buffer_float')) throw new Error('float targets unavailable');
  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H, false);
  renderer.setClearColor(0xf2ecdf, 1);

  const { tools, palette } = await loadTools();
  const [plates, sprites] = await Promise.all([makePlates(tools), loadSprites()]);
  const layout = layoutDesks(W, H, tools.length);
  const n = slipSide(W, H);
  const seeds = seedSlips(n * n, layout, tools.length);
  seeds.sNear = layout.sNear;
  const sim = new Sim(renderer, n, seeds);
  const sizeScale = W < 760 ? 0.9 : Math.min(1.25, 0.8 + W / 4000);
  const slips = makeSlips(sim, seeds, palette, W, H, sizeScale, sprites);
  const desks = makeDesks(layout, palette, plates, W, H, dpr);
  const floor = makeFloor(layout, W, H, dpr);
  const scene = new THREE.Scene();
  scene.add(floor.mesh, desks.mesh, slips.mesh, slips.shadow);
  const camera = new THREE.Camera();

  const circles = new Circles();
  const pointer = new Pointer();
  const director = new Director({ W, H, sim, seeds, layout, tools, desks, slips, circles, pointer });
  director.init();

  // let the rain find its streamlines round the opening circle before the first frame
  const steps = STILL ? 480 : 300;
  for (let i = 0; i < steps; i++) { director.advance(1 / 30, 1 / 30, true); sim.step(1 / 30, director.simTime, circles.c); }
  const draw = () => {
    slips.uniforms.uState.value = sim.state;
    slips.uniforms.uTime.value = director.simTime;
    slips.uniforms.uDensity.value = director.density;
    desks.uniforms.uTime.value = director.simTime;
    renderer.render(scene, camera);
  };
  draw();
  document.documentElement.classList.add('is-live');
  window.__ready = true;
  window.__rain = { renderer, sim, director, n };

  if (STILL) return;
  let prev = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    director.advance(dt, dt, false);
    sim.step(dt * director.timeScale, director.simTime, circles.c);
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (Math.abs(innerWidth - W) > 40 || Math.abs(innerHeight - H) > 120) location.reload(); }, 400); });
}

boot().catch((err) => { console.error(err); document.documentElement.classList.add('no-webgl'); window.__ready = true; });
