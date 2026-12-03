import { THREE, contact, cyl, group, rod, solid } from '../kit.js';

const TURN = 2 * Math.PI;
const PLATE_DEPTH = 0.115;
const BEVEL = 0.018;
const FACE = PLATE_DEPTH / 2 + BEVEL + 0.008;
const PIVOT_X = -0.54;
const PIVOT_Y = 3.65;

function profile(points) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  shape.closePath();
  return shape;
}

function disc(radius) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, TURN);
  return shape;
}

function plate(parent, shape, style = 'light') {
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: PLATE_DEPTH, bevelThickness: BEVEL, bevelSize: BEVEL,
    bevelSegments: 2, curveSegments: 18,
  });
  geometry.translate(0, 0, -PLATE_DEPTH / 2);
  solid(parent, geometry, 0, 0, 0, style);
}

function path(parent, points, radius, z = FACE) {
  for (let i = 1; i < points.length; i++) {
    rod(parent, [...points[i - 1], z], [...points[i], z], radius);
  }
}

function stand(parent) {
  const foot = -2.31;
  const z = -0.13;
  const plinth = cyl(parent, 0.58, 0.61, 0.13, -2.34, 0.07, 0.27, 'paper');
  plinth.scale.set(1.08, 1, 1);
  contact(parent, -2.34, 0.27, 1.60, 1.43, 0.13);
  cyl(parent, 0.10, 0.15, 0.15, foot, 0.20, z, 'dark', 24);

  const shoulder = new THREE.Vector3(foot, 2.95, z);
  const elbow = new THREE.Vector3(-1.57, 3.65, z);
  const arch = new THREE.CurvePath();
  arch.add(new THREE.LineCurve3(new THREE.Vector3(foot, 0.27, z), shoulder));
  arch.add(new THREE.CubicBezierCurve3(
    shoulder, new THREE.Vector3(foot, 3.44, z), new THREE.Vector3(-2.03, 3.65, z), elbow,
  ));
  arch.add(new THREE.LineCurve3(elbow, new THREE.Vector3(PIVOT_X, PIVOT_Y, 0)));
  solid(parent, new THREE.TubeGeometry(arch, 40, 0.047, 10), 0, 0, 0, 'dark');
}

function compass(parent) {
  const shape = profile([
    [-0.46, -0.19], [-0.20, -0.42], [0.20, -0.42], [0.46, -0.19],
    [0.46, 0.19], [0.20, 0.42], [-0.20, 0.42], [-0.46, 0.19],
  ]);
  plate(parent, shape, 'paper');
  const rim = new THREE.TorusGeometry(0.297, 0.013, 6, 36);
  solid(parent, rim, 0, 0, FACE, 'ink');

  const north = [0.15, 0.23];
  const south = [-0.15, -0.23];
  const left = [-0.08, 0.054];
  const right = [0.08, -0.054];
  solid(parent, new THREE.ShapeGeometry(profile([north, left, right])), 0, 0, FACE + 0.01, 'ink');
  path(parent, [left, south, right], 0.013, FACE + 0.01);
}

function toolTile() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.43, -0.32);
  shape.lineTo(0.43, -0.32);
  shape.quadraticCurveTo(0.51, -0.32, 0.51, -0.24);
  shape.lineTo(0.51, 0.24);
  shape.quadraticCurveTo(0.51, 0.32, 0.43, 0.32);
  shape.lineTo(-0.43, 0.32);
  shape.quadraticCurveTo(-0.51, 0.32, -0.51, 0.24);
  shape.lineTo(-0.51, -0.24);
  shape.quadraticCurveTo(-0.51, -0.32, -0.43, -0.32);
  return shape;
}

function mail(parent) {
  path(parent, [[-0.29, -0.17], [0.29, -0.17], [0.29, 0.17], [-0.29, 0.17], [-0.29, -0.17]], 0.018);
  path(parent, [[-0.29, 0.17], [0, -0.025], [0.29, 0.17]], 0.018);
}

function calendar(parent) {
  path(parent, [[-0.26, -0.20], [0.26, -0.20], [0.26, 0.17], [-0.26, 0.17], [-0.26, -0.20]], 0.018);
  path(parent, [[-0.26, 0.045], [0.26, 0.045]], 0.018);
  for (const x of [-0.14, 0.14]) {
    path(parent, [[x, 0.11], [x, 0.225]], 0.021);
    path(parent, [[x - 0.026, -0.075], [x + 0.026, -0.075]], 0.018);
  }
}

function folder(parent) {
  path(parent, [
    [-0.29, -0.17], [0.29, -0.17], [0.29, 0.13], [0.02, 0.13], [-0.055, 0.20],
    [-0.29, 0.20], [-0.29, -0.17],
  ], 0.018);
  path(parent, [[-0.29, 0.035], [0.29, 0.035]], 0.018);
}

function clock(parent) {
  plate(parent, disc(0.28), 'blue');
  for (const [x, y] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
    path(parent, [[x * 0.205, y * 0.205], [x * 0.235, y * 0.235]], 0.013);
  }
  path(parent, [[0, 0], [-0.10, 0.068]], 0.025);
  const hand = group(parent);
  path(hand, [[0, 0], [0, 0.178]], 0.018);
  return hand;
}

export function build(root) {
  const tabletop = group(root);
  tabletop.rotation.y = 0.36;
  stand(tabletop);

  const mobile = group(tabletop, PIVOT_X, PIVOT_Y, 0);
  const strategy = group(mobile, 0, -0.60, 0);
  compass(strategy);
  rod(mobile, [0, 0, 0], [0, -1.21, 0], 0.021);

  const beamY = -1.21;
  const tileY = -1.80;
  const managerY = -2.90;
  rod(mobile, [-1.63 - PIVOT_X, beamY, 0], [2.12 - PIVOT_X, beamY, 0], 0.036, 'dark');
  const tools = [
    { x: -1.56, mark: mail, live: true },
    { x: 0, mark: calendar, live: true },
    { x: 2.05, mark: folder, live: false },
  ];
  const hands = [];
  let labelledTile;
  let labelledClock;
  for (const { x, mark, live } of tools) {
    const column = group(mobile, x - PIVOT_X);
    const tile = group(column, 0, tileY, 0);
    plate(tile, toolTile());
    mark(tile);
    rod(column, [0, beamY, 0], [0, tileY + 0.32, 0], 0.019);

    if (!live) {
      labelledTile = tile;
      continue;
    }
    const manager = group(column, 0, managerY, 0);
    hands.push(clock(manager));
    rod(column, [0, tileY - 0.32, 0], [0, managerY + 0.28, 0], 0.017);
    if (x === 0) labelledClock = manager;
  }

  const duration = 8.8;
  function update(t) {
    const pulse = 0.5 - 0.5 * Math.cos(TURN * t / duration);
    mobile.rotation.y = 0.052 * pulse ** 2;
    for (const hand of hands) hand.rotation.z = -0.44 - 0.46 * pulse ** 2;
  }

  return {
    duration,
    still: 0,
    update,
    labels: [
      {
        text: 'Company strategy agent',
        anchor: group(strategy, 0.49, 0.09, FACE),
        point: group(strategy, 0.46, 0.09, PLATE_DEPTH / 2),
        side: 'right',
      },
      {
        text: 'Product agent per tool',
        anchor: group(labelledTile, 0.62, -0.34, FACE),
        point: group(labelledTile, 0.46, -0.29, PLATE_DEPTH / 2),
        side: 'below',
      },
      {
        text: 'Manager per live tool',
        anchor: group(labelledClock, 0.55, -0.26, FACE),
        point: group(labelledClock, 0.17, -0.22, PLATE_DEPTH / 2),
        side: 'below',
      },
    ],
  };
}
