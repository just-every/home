import { THREE, contact, cyl, group, solid } from '../kit.js';

const rake = 0.17;
const deckHeight = 0.72;
const detents = [-42, 8, 58, 108].map(THREE.MathUtils.degToRad);
const emblemHeading = 0.52;

function caseOutline() {
  const path = new THREE.Shape();
  path.moveTo(-2.62, 1.72);
  path.lineTo(0.48, 1.72);
  path.bezierCurveTo(1.32, 1.72, 1.28, 1.16, 2.37, 1.16);
  path.quadraticCurveTo(3.03, 1.16, 3.03, 0.51);
  path.lineTo(3.03, -0.43);
  path.quadraticCurveTo(3.03, -1.13, 2.38, -1.13);
  path.bezierCurveTo(1.30, -1.13, 1.34, -1.73, 0.42, -1.73);
  path.lineTo(-2.62, -1.73);
  path.quadraticCurveTo(-3.24, -1.73, -3.24, -1.11);
  path.lineTo(-3.24, 1.10);
  path.quadraticCurveTo(-3.24, 1.72, -2.62, 1.72);
  return path;
}

function moulding(parent, bottom, top, slope, inset, style) {
  const bevel = 0.10;
  const geometry = new THREE.ExtrudeGeometry(caseOutline(), {
    depth: 1, bevelThickness: bevel, bevelSize: 0.065, bevelSegments: 3, curveSegments: 14,
  });
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const height = (positions.getY(i) + bevel) / (1 + 2 * bevel);
    const z = positions.getZ(i) * inset;
    positions.setXYZ(i, positions.getX(i) * inset, bottom + height * (top - bottom - z * slope), z);
  }
  geometry.computeVertexNormals();
  solid(parent, geometry, 0, 0, 0, style);
}

function roundRect(w, h, r, x = 0, y = 0, path = new THREE.Shape()) {
  const left = x - w / 2;
  const right = x + w / 2;
  const bottom = y - h / 2;
  const top = y + h / 2;
  path.moveTo(left + r, bottom);
  path.lineTo(right - r, bottom);
  path.quadraticCurveTo(right, bottom, right, bottom + r);
  path.lineTo(right, top - r);
  path.quadraticCurveTo(right, top, right - r, top);
  path.lineTo(left + r, top);
  path.quadraticCurveTo(left, top, left, top - r);
  path.lineTo(left, bottom + r);
  path.quadraticCurveTo(left, bottom, left + r, bottom);
  return path;
}

function raised(parent, shapes, y, style, depth = 0.018, bevel = 0) {
  const geometry = new THREE.ExtrudeGeometry(shapes, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 3, curveSegments: 12,
  });
  geometry.rotateX(-Math.PI / 2);
  solid(parent, geometry, 0, y, 0, style);
}

function polygon(points) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.closePath();
  return shape;
}

function emblems() {
  const go = polygon([[-0.21, -0.045], [0.035, -0.045], [0.035, -0.142], [0.204, 0],
    [0.035, 0.142], [0.035, 0.045], [-0.21, 0.045]]);

  const almond = (path, w, h) => {
    path.moveTo(-w, 0);
    path.quadraticCurveTo(0, h, w, 0);
    path.quadraticCurveTo(0, -h, -w, 0);
    return path;
  };
  const eye = almond(new THREE.Shape(), 0.222, 0.285);
  eye.holes.push(almond(new THREE.Path(), 0.162, 0.176));
  const pupil = new THREE.Shape().absarc(0, 0, 0.060, 0, Math.PI * 2);

  const signoff = roundRect(0.365, 0.365, 0.047);
  signoff.holes.push(roundRect(0.284, 0.284, 0.022, 0, 0, new THREE.Path()));
  const check = polygon([[-0.105, -0.009], [-0.070, 0.028], [-0.028, -0.013],
    [0.075, 0.089], [0.111, 0.053], [-0.028, -0.087]]);

  const blocked = new THREE.Shape().absarc(0, 0, 0.213, 0, Math.PI * 2);
  const halfArc = Math.acos(0.025 / 0.16);
  for (const angle of [Math.PI / 4, 5 * Math.PI / 4]) {
    const opening = new THREE.Path().absarc(0, 0, 0.16, angle - halfArc, angle + halfArc);
    opening.closePath();
    blocked.holes.push(opening);
  }
  return [go, [eye, pupil], [signoff, check], blocked];
}

function turnedPart(parent, profile, style) {
  const points = profile.map(([radius, height]) => new THREE.Vector2(radius, height));
  solid(parent, new THREE.LatheGeometry(points, 48), 0, 0, 0, style);
}

export function build(root) {
  contact(root, 0, 0, 6.6, 3.5, 0.15);
  moulding(root, 0.028, 0.15, 0, 0.969, 'dark');
  moulding(root, 0.121, deckHeight, Math.tan(rake), 1, 'paper');

  const deck = group(root, 0, deckHeight, 0);
  deck.rotation.x = rake;

  const dial = group(deck, -1.22, 0, -0.48);
  cyl(dial, 0.922, 0.966, 0.095, 0, 0.045, 0, 'dark');
  cyl(dial, 0.862, 0.895, 0.068, 0, 0.115, 0, 'light');
  const selector = group(dial);
  turnedPart(selector, [[0, 0.138], [0.734, 0.138], [0.788, 0.176], [0.788, 0.276],
    [0.768, 0.345], [0.723, 0.391], [0.671, 0.406], [0, 0.406]], 'paper');
  raised(selector, roundRect(0.32, 0.67, 0.14), 0.421, 'dark', 0.09, 0.038);
  raised(selector, roundRect(0.102, 0.227, 0.050, 0, -0.534), 0.407, 'ink');

  const marks = emblems();
  detents.forEach((angle, index) => {
    const x = Math.sin(angle);
    const z = Math.cos(angle);
    const tick = group(dial, x * 1.088, 0, z * 1.088);
    tick.rotation.y = angle;
    raised(tick, roundRect(0.064, 0.168, 0.031), 0.004, 'ink', 0.016);
    const emblem = group(dial, x * 1.488, 0, z * 1.488);
    emblem.rotation.y = emblemHeading;
    raised(emblem, marks[index], 0.004, 'ink');
  });

  const pause = group(deck, 2.08, 0, -0.005);
  pause.rotation.y = emblemHeading;
  cyl(pause, 0.750, 0.793, 0.105, 0, 0.042, 0, 'dark');
  cyl(pause, 0.667, 0.701, 0.064, 0, 0.105, 0, 'light');
  const cap = group(pause);
  turnedPart(cap, [[0, 0.111], [0.545, 0.111], [0.588, 0.150], [0.588, 0.254],
    [0.570, 0.304], [0.523, 0.342], [0.476, 0.350], [0, 0.350]], 'say');
  raised(cap, [-0.093, 0.093].map(x => roundRect(0.098, 0.383, 0.03, x)), 0.35, 'light', 0.019);

  const labels = [
    {
      text: 'Your policy for each action', side: 'above',
      anchor: group(dial, -0.16, 1.32, -0.28),
      point: group(dial, -0.38, 0.37, -0.585),
    },
    {
      text: 'Pause all agents', side: 'below',
      anchor: group(deck, 2.78, -0.58, 1.33),
      point: group(cap, -0.12, 0.25, 0.565),
    },
  ];

  const duration = 8.5;
  const still = 3.4;
  function update(t) {
    const time = THREE.MathUtils.euclideanModulo(t, duration);
    const out = THREE.MathUtils.smootherstep(time, 1.55, 2.00);
    const back = THREE.MathUtils.smootherstep(time, 6.85, 7.30);
    selector.rotation.y = THREE.MathUtils.lerp(detents[1], detents[2], out - back);
    const press = THREE.MathUtils.smootherstep(time, 5.28, 5.48);
    const release = THREE.MathUtils.smootherstep(time, 5.66, 5.96);
    cap.position.y = -0.116 * (press - release);
  }
  update(still);
  return { duration, still, update, labels };
}
