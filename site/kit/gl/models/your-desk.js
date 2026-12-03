import { THREE, box, cyl, contact, group, softEllipse, solid } from '../kit.js';

const surface = 2.42;
const paperHeight = surface + 0.023;
const halfLoop = 4.8;
const intakeZ = -0.865;
const reviewZ = 0.39;
const trayX = 1.85;
const slotHeight = 0.085;

function roundedSlab(parent, width, height, depth, x, y, z, corner, style) {
  const left = -width / 2;
  const right = width / 2;
  const bottom = -depth / 2;
  const top = depth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(left + corner, bottom);
  shape.lineTo(right - corner, bottom);
  shape.quadraticCurveTo(right, bottom, right, bottom + corner);
  shape.lineTo(right, top - corner);
  shape.quadraticCurveTo(right, top, right - corner, top);
  shape.lineTo(left + corner, top);
  shape.quadraticCurveTo(left, top, left, top - corner);
  shape.lineTo(left, bottom + corner);
  shape.quadraticCurveTo(left, bottom, left + corner, bottom);
  const bevel = Math.min(0.018, height * 0.18);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: height - 2 * bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 4,
  });
  geometry.rotateX(-Math.PI / 2);
  return solid(parent, geometry, x, y + bevel, z, style);
}

function horizontalShape(parent, points, x, y, z, style, thickness = 0) {
  const shape = new THREE.Shape(points.map(([px, pz]) => new THREE.Vector2(px, -pz)));
  const geometry = thickness
    ? new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false })
    : new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  return solid(parent, geometry, x, y, z, style);
}

function makeDesk(root) {
  const desk = group(root);
  contact(desk, 0.12, 0.10, 4.65, 2.34, 0.045);

  for (const xSign of [-1, 1]) {
    for (const zSign of [-1, 1]) {
      const foot = new THREE.Vector3(2.28 * xSign, 0.035, 1.19 * zSign);
      const joint = new THREE.Vector3(2.06 * xSign, surface - 0.26, 0.97 * zSign);
      const legMiddle = foot.clone().lerp(joint, 0.5);
      const direction = joint.clone().sub(foot);
      const leg = cyl(desk, 0.127, 0.061, direction.length(), legMiddle.x, legMiddle.y, legMiddle.z, 'dark', 16);
      leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
      cyl(desk, 0.066, 0.058, 0.042, foot.x, 0.026, foot.z, 'ink', 16);
      contact(desk, foot.x, foot.z, 0.30, 0.24, 0.13);
    }
  }

  roundedSlab(desk, 4.48, 0.25, 2.08, 0, surface - 0.36, -0.05, 0.075, 'dark');
  roundedSlab(desk, 5.32, 0.195, 2.98, 0, surface - 0.195, 0, 0.18, 'paper');

  roundedSlab(desk, 1.37, 0.37, 2.39, 1.28, surface - 0.61, 0.05, 0.06, 'dark');
  box(desk, 1.23, 0.180, 0.061, 1.28, surface - 0.356, 1.264, 'paper');
  box(desk, 1.23, 0.120, 0.061, 1.28, surface - 0.516, 1.264, 'paper');
  box(desk, 0.34, 0.025, 0.035, 1.28, surface - 0.356, 1.306, 'ink');
  box(desk, 0.34, 0.022, 0.035, 1.28, surface - 0.516, 1.306, 'ink');

  return desk;
}

function makeLamp(desk) {
  const baseX = -1.74;
  const baseZ = -0.91;
  const shadeX = -0.37;
  const shadeY = 3.75;
  const shadeZ = -0.23;
  cyl(desk, 0.27, 0.315, 0.08, baseX, surface + 0.04, baseZ, 'dark', 32);
  cyl(desk, 0.076, 0.095, 0.14, baseX, surface + 0.11, baseZ, 'ink', 16);

  const neck = new THREE.CubicBezierCurve3(
    new THREE.Vector3(baseX, surface + 0.13, baseZ),
    new THREE.Vector3(-1.96, 4.09, -0.94),
    new THREE.Vector3(-1.13, 4.12, -0.50),
    new THREE.Vector3(shadeX, 3.88, shadeZ),
  );
  solid(desk, new THREE.TubeGeometry(neck, 28, 0.04, 8, false), 0, 0, 0, 'ink');
  const shade = group(desk, shadeX, shadeY, shadeZ);
  const axis = new THREE.Vector3(-0.30, 1, -0.42).normalize();
  shade.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis);
  const profile = [
    [0.307, -0.144], [0.328, -0.137], [0.325, -0.110], [0.296, -0.058],
    [0.241, 0.032], [0.172, 0.107], [0.112, 0.151], [0.082, 0.153],
    [0.082, 0.127], [0.110, 0.124], [0.154, 0.090], [0.218, 0.018],
    [0.272, -0.064], [0.303, -0.121], [0.307, -0.144],
  ].map(([radius, height]) => new THREE.Vector2(radius, height));
  solid(shade, new THREE.LatheGeometry(profile, 32), 0, 0, 0, 'dark');
  cyl(shade, 0.273, 0.273, 0.018, 0, -0.085, 0, 'light', 32);

  softEllipse(desk, -0.04, surface + 0.005, 0.31, 2.55, 1.90, 0.44, 0xffefd3);
}

function makeSlot(desk, x, z, facing, width, depth) {
  const slot = group(desk, x, surface, z);
  slot.rotation.y = facing;
  const side = width / 2;
  const rim = 0.022;
  const profile = new THREE.Shape();
  profile.moveTo(-side, 0);
  profile.lineTo(-side + rim, 0);
  profile.lineTo(-side + rim, slotHeight - rim);
  profile.lineTo(side - rim, slotHeight - rim);
  profile.lineTo(side - rim, 0);
  profile.lineTo(side, 0);
  profile.lineTo(side, slotHeight - rim);
  profile.quadraticCurveTo(side, slotHeight, side - rim, slotHeight);
  profile.lineTo(-side + rim, slotHeight);
  profile.quadraticCurveTo(-side, slotHeight, -side, slotHeight - rim);
  profile.closePath();
  const hood = new THREE.ExtrudeGeometry(profile, { depth, bevelEnabled: false, curveSegments: 3 });
  solid(slot, hood, 0, 0, -depth / 2, 'light');
  box(slot, width - 2 * rim, slotHeight - rim, rim, 0, (slotHeight - rim) / 2, -depth / 2 + rim / 2, 'light');
}

const forwardMark = [
  [-0.205, -0.028], [0.071, -0.028], [0.071, -0.114],
  [0.219, 0], [0.071, 0.114], [0.071, 0.028], [-0.205, 0.028],
];
const returnMark = [
  [0.203, -0.142], [0.203, 0.039], [0.191, 0.091], [0.155, 0.124],
  [0.103, 0.137], [-0.082, 0.137], [-0.082, 0.210], [-0.220, 0.108],
  [-0.082, 0.006], [-0.082, 0.080], [0.102, 0.080], [0.132, 0.069],
  [0.146, 0.038], [0.146, -0.142],
];

function makePaper(desk) {
  const sheet = group(desk);
  horizontalShape(sheet, [
    [-0.73, -0.31], [-0.55, -0.51], [0.73, -0.51], [0.73, 0.51], [-0.73, 0.51],
  ], 0, 0, 0, 'light', 0.012);
  horizontalShape(sheet, [
    [-0.73, -0.31], [-0.55, -0.51], [-0.55, -0.30],
  ], 0, 0.014, 0, 'paper', 0.004);
  roundedSlab(sheet, 0.28, 0.018, 0.31, 0.57, 0.012, -0.406, 0.018, 'say');

  const linePositions = [
    [-0.48, -0.20], [0.10, -0.20],
    [-0.48, 0.01], [0.48, 0.01],
    [-0.48, 0.15], [0.38, 0.15],
    [-0.48, 0.29], [0.12, 0.29],
  ].map(([x, z]) => new THREE.Vector3(x, 0.015, z));
  const rules = new THREE.BufferGeometry().setFromPoints(linePositions);
  const ink = new THREE.LineBasicMaterial({ color: 0x334974, transparent: true, opacity: 0.49, depthWrite: false });
  sheet.add(new THREE.LineSegments(rules, ink));
  return sheet;
}

export function build(root) {
  const desk = makeDesk(root);
  makeLamp(desk);
  makeSlot(desk, 0, intakeZ, 0, 1.61, 1.24);
  makeSlot(desk, -trayX, reviewZ, Math.PI / 2, 1.24, 1.61);
  makeSlot(desk, trayX, reviewZ, -Math.PI / 2, 1.24, 1.61);
  const reviseAnchor = horizontalShape(desk, returnMark, -trayX, surface + slotHeight + 0.002, reviewZ - 0.02, 'ink');
  const approveAnchor = horizontalShape(desk, forwardMark, trayX, surface + slotHeight + 0.002, reviewZ, 'ink');
  const sheet = makePaper(desk);
  const decisionLabel = group(desk, 0.90, surface + 1.57, 0.20);
  const decisionPoint = group(desk, 0.57, paperHeight + 0.03, reviewZ - 0.406);
  const reviseLabel = group(desk, -2.62, surface + 0.20, reviewZ - 0.02);
  const approveLabel = group(desk, 3.47, surface + 0.20, reviewZ);

  const labels = [
    { text: 'Your say', anchor: decisionLabel, point: decisionPoint, side: 'above' },
    { text: 'Revise', anchor: reviseLabel, point: reviseAnchor, side: 'left' },
    { text: 'Approve', anchor: approveLabel, point: approveAnchor, side: 'right' },
  ];

  return {
    duration: 2 * halfLoop,
    still: 2.25,
    labels,
    update(t) {
      const phase = t % halfLoop;
      const direction = t < halfLoop ? 1 : -1;
      const arrival = THREE.MathUtils.smoothstep(phase, 0.10, 1.35);
      const departure = THREE.MathUtils.smoothstep(phase, 3.35, 4.52);
      const rotation = THREE.MathUtils.smoothstep(phase, 0.68, 1.35)
        * (1 - THREE.MathUtils.smoothstep(phase, 3.35, 3.77));

      // Reset while the paper is fully covered, then repeat down the other route.
      sheet.position.set(trayX * direction * departure, paperHeight, THREE.MathUtils.lerp(intakeZ, reviewZ, arrival));
      sheet.rotation.y = -0.065 * rotation;
    },
  };
}
