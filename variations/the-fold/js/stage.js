// The renderer, the camera, the light and the table. One canvas for the whole page. The light is a low warm sun from
// the right, so the pop-ups throw long soft shadows across the paper; the table is the page's own paper (the
// canvas is transparent) with the shadows laid on it.
import * as THREE from 'three';
import { shared, tableMaterial } from './ink-material.js';

const AMBIENT = 1.1, SUN = 2.1;

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);

  scene.add(new THREE.AmbientLight(0xfff8ee, AMBIENT));
  const sun = new THREE.DirectionalLight(0xfff4e2, SUN);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 5;
  const sc = sun.shadow.camera;
  sc.left = -6.5; sc.right = 6.5; sc.top = 5.5; sc.bottom = -5.5; sc.near = 1; sc.far = 30;
  scene.add(sun, sun.target);
  shared.uLightNorm.value = (AMBIENT + SUN) / Math.PI;

  const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), tableMaterial());
  table.rotation.x = -Math.PI / 2;
  table.position.y = -0.0052;
  table.receiveShadow = true;
  scene.add(table);

  const state = { w: 1, h: 1, dpr: 1, lite: false };
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    state.lite = w < 700;
    state.dpr = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(state.dpr);
    renderer.setSize(w, h, false);
    state.w = w; state.h = h;
    camera.aspect = w / h;
    // a tall screen sees more of the paper by widening the lens a little
    camera.fov = w / h < 0.8 ? 46 : 32;
    shared.uPx.value = state.dpr;
    const size = state.lite ? 1024 : 2048;
    if (sun.shadow.mapSize.x !== size) {
      sun.shadow.mapSize.set(size, size);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    }
  }
  resize();

  // the sun follows what the camera looks at, so the shadow map always covers the paper in view
  function aim(at) {
    sun.target.position.set(at[0], 0, at[2]);
    sun.position.set(at[0] + 6.0, 3.8, at[2] + 1.6);
  }

  return { renderer, scene, camera, sun, table, state, resize, aim };
}

// put the camera on its orbit: at, dist, polar (degrees from straight down), az, anchor (target this far below the
// screen centre, as a fraction of the height); px, py nudge it with the pointer
export function placeCamera(camera, key, px = 0, py = 0, w = 1, h = 1) {
  const aspect = w / h;
  // (frames are composed at 16:10; a narrower window stands back so the same width of paper stays in view, and a
  // phone, which has frames of its own, only a little)
  const fit = aspect < 0.8 ? Math.pow(1.2 / aspect, 0.22) : aspect < 1.6 ? Math.min(1.45, Math.pow(1.6 / aspect, 0.8)) : 1;
  // a tall screen puts the paper lower, so it runs off the bottom edge instead of leaving empty paper under it
  const anchor = aspect < 0.8 ? key.anchor + 0.08 : key.anchor;
  const polar = THREE.MathUtils.degToRad(key.polar + py * 2.2);
  const az = THREE.MathUtils.degToRad(key.az + px * 3.5);
  const d = key.dist * fit;
  const [x, y, z] = key.at;
  camera.position.set(x + d * Math.sin(polar) * Math.sin(az), y + d * Math.cos(polar), z + d * Math.sin(polar) * Math.cos(az));
  camera.up.set(0, 1, 0);
  if (key.polar < 4) camera.up.set(0, 0, -1);
  camera.lookAt(x, y, z);
  camera.setViewOffset(w, h, 0, -anchor * h, w, h);
  camera.updateProjectionMatrix();
}
