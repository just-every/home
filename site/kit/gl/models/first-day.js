import { THREE, contact, cyl, group, solid } from '../kit.js';
import { makeMouse } from './first-day-mouse.js';

const right = new THREE.Vector3(3, 0, -2).normalize();
const front = new THREE.Vector3(2, 0, 3).normalize();
const viewAngle = Math.atan2(front.x, front.z);

const mail = [
  [[-0.25, -0.16], [0.25, -0.16], [0.25, 0.16], [-0.25, 0.16], [-0.25, -0.16]],
  [[-0.24, -0.15], [0, 0.015], [0.24, -0.15]],
];
const ledger = [
  [[-0.20, -0.24], [0.20, -0.24], [0.20, 0.24], [-0.20, 0.24], [-0.20, -0.24]],
  [[-0.109, -0.24], [-0.109, 0.24]],
  [[-0.035, -0.135], [0.126, -0.135]],
  [[-0.035, -0.032], [0.126, -0.032]],
  [[-0.035, 0.071], [0.092, 0.071]],
];
const stock = [
  [[0, -0.23], [0.25, -0.112], [0.25, 0.13], [0, 0.245], [-0.25, 0.13], [-0.25, -0.112], [0, -0.23]],
  [[-0.25, -0.112], [0, 0.01], [0.25, -0.112]],
  [[0, 0.01], [0, 0.245]],
  [[-0.126, -0.17], [0.125, -0.054]],
];
const check = [[[-0.135, -0.015], [-0.045, 0.080], [0.140, -0.105]]];

function tabletop(across, forward) {
  return right.clone().multiplyScalar(across).addScaledVector(front, forward);
}

function slab(parent, width, length, thickness, x, y, z, radius, style) {
  const w = width / 2;
  const l = length / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-w + radius, -l);
  shape.lineTo(w - radius, -l);
  shape.quadraticCurveTo(w, -l, w, -l + radius);
  shape.lineTo(w, l - radius);
  shape.quadraticCurveTo(w, l, w - radius, l);
  shape.lineTo(-w + radius, l);
  shape.quadraticCurveTo(-w, l, -w, l - radius);
  shape.lineTo(-w, -l + radius);
  shape.quadraticCurveTo(-w, -l, -w + radius, -l);

  const bevel = Math.min(0.018, thickness * 0.23);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 5,
  });
  geometry.rotateX(-Math.PI / 2);
  return solid(parent, geometry, x, y + bevel, z, style);
}

function inkMark(parent, lines, x, y) {
  const quads = lines.flatMap(path => path.slice(1).map(([x2, z2], i) => {
    const [x1, z1] = path[i];
    const run = new THREE.Vector2(x2 - x1, z1 - z2).normalize().multiplyScalar(0.015);
    const along = new THREE.Vector2(run.x, run.y).multiplyScalar(0.62);
    const side = new THREE.Vector2(-run.y, run.x);
    const a = new THREE.Vector2(x1, -z1).sub(along);
    const b = new THREE.Vector2(x2, -z2).add(along);
    return new THREE.Shape([
      a.clone().add(side), b.clone().add(side), b.clone().sub(side), a.clone().sub(side),
    ]);
  }));
  const mark = new THREE.ShapeGeometry(quads);
  mark.rotateX(-Math.PI / 2);
  solid(parent, mark, x, y, -0.030, 'ink');
}

function makeFolio(root, across, forward, yaw, width, length, opening, mark, name) {
  const { x, z } = tabletop(across, forward);
  const facing = viewAngle + yaw;
  const shadow = contact(root, x, z, width + 0.62, length + 0.66, 0.19);
  shadow.rotateZ(facing);
  const folio = group(root, x, 0, z);
  folio.name = name;
  folio.rotation.y = facing;

  slab(folio, width, length, 0.073, 0, 0.012, 0, 0.095, 'dark');
  slab(folio, width - 0.12, length - 0.12, 0.083, 0.015, 0.085, 0, 0.071, 'paper');
  slab(folio, width - 0.16, length - 0.15, 0.026, 0.016, 0.169, 0, 0.064, 'light');

  const pinX = -width / 2 + 0.060;
  const pinY = 0.239;
  const spine = cyl(folio, 0.067, 0.067, length - 0.087, pinX, pinY - 0.019, 0, 'dark', 16);
  spine.rotation.x = Math.PI / 2;
  for (const offset of [-0.30, 0.30]) {
    const collar = cyl(folio, 0.076, 0.076, 0.125, pinX, pinY - 0.019, offset * length, 'paper', 16);
    collar.rotation.x = Math.PI / 2;
  }

  const lid = group(folio, pinX, pinY, 0);
  lid.name = 'Hinged cover';
  const lidWidth = width - 0.125;
  const lidCenter = lidWidth / 2 + 0.029;
  slab(lid, lidWidth, length - 0.025, 0.058, lidCenter, -0.027, 0, 0.087, 'light');
  inkMark(lid, mark, lidCenter, 0.035);

  const slip = group(folio, 0, 0.201, 0.095);
  slip.name = 'Tool ready';
  slab(slip, 0.46 * width, 0.64 * length, 0.011, 0, 0, 0, 0.044, 'accent');
  inkMark(slip, check, 0, 0.013);
  function pose(open, ready) {
    lid.rotation.z = THREE.MathUtils.lerp(opening, 0.62, ready) + 0.30 * open;
    slip.position.x = width * (0.025 + 0.234 * ready);
    slip.position.z = 0.055 + 0.19 * ready;
    slip.visible = ready > 0.04;
  }

  return { lid, pose };
}

function addCable(root, mouse) {
  const cord = new THREE.CatmullRomCurve3([
    mouse.nose,
    mouse.nose.clone().addScaledVector(mouse.forward, 0.11).setY(0.088),
    tabletop(-0.51, 1.35).setY(0.033),
    tabletop(-0.40, 1.15).setY(0.026),
    tabletop(-0.49, 0.94).setY(0.026),
    tabletop(-0.62, 0.70).setY(0.030),
  ]);
  const cable = solid(root, new THREE.TubeGeometry(cord, 44, 0.0175, 8, false), 0, 0, 0, 'ink');
  cable.name = 'Relaxed cable';

  const boot = new THREE.CatmullRomCurve3([0, 0.05, 0.10].map(t => cord.getPointAt(t)));
  solid(root, new THREE.TubeGeometry(boot, 8, 0.030, 8, false), 0, 0, 0, 'dark');
}

function heldPulse(time, begin, rise, hold, fall) {
  const elapsed = time - begin;
  return THREE.MathUtils.smoothstep(elapsed, 0, rise)
    * (1 - THREE.MathUtils.smoothstep(elapsed, rise + hold, rise + hold + fall));
}

export function build(root) {
  const mouse = makeMouse(root, tabletop(-1.71, 1.00), viewAngle + 1.19);
  addCable(root, mouse);

  const folios = [
    makeFolio(root, 0.05, -0.08, 0.28, 1.23, 1.55, 0.38, mail, 'Mail folio'),
    makeFolio(root, 1.48, -1.85, -0.16, 1.19, 1.73, 0.26, ledger, 'Ledger folio'),
    makeFolio(root, 2.96, -3.31, 0.17, 1.31, 1.45, 0.13, stock, 'Stock folio'),
  ];
  const tools = tabletop(1.15, -1.85);
  const labels = [
    { text: 'Sign in', anchor: mouse.labelAnchor, side: 'below' },
    {
      text: 'Agents set up tools', side: 'above',
      anchor: group(root, tools.x, 2.02, tools.z),
      point: group(folios[1].lid, 0.72, 0.029, -0.835),
    },
  ];

  const duration = 9.1;
  const still = 3.58;
  function update(time) {
    const t = THREE.MathUtils.euclideanModulo(time, duration);
    const reset = 1 - THREE.MathUtils.smootherstep(t, 8.23, 8.96);
    mouse.click(heldPulse(t, 0.22, 0.07, 0.035, 0.12));
    folios.forEach(({ pose }, i) => {
      const start = 0.67 + 1.15 * i;
      const open = heldPulse(t, start, 0.43, 0.20, 0.41);
      const ready = THREE.MathUtils.smootherstep(t, start + 0.25, start + 0.67) * reset;
      pose(open, ready);
    });
  }

  update(still);
  return { duration, still, update, labels };
}
