import { THREE, box, contact, cyl, group, solid } from '../kit.js';

const countdown = 6.4;
const rearm = 7.85;
const duration = 9.2;
const still = 1.1;
const fullAngle = -Math.PI * 0.75;
const expiredAngle = Math.PI * 0.75;

function cut(shape, depth, bevel, curveSegments = 16) {
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 4,
    bevelSize: bevel,
    bevelThickness: bevel,
    curveSegments,
  });
}

function addCase(lock) {
  const caseProfile = new THREE.Shape();
  caseProfile.moveTo(-0.88, 0.10);
  caseProfile.quadraticCurveTo(-1.15, 0.10, -1.15, 0.37);
  caseProfile.lineTo(-1.15, 1.63);
  caseProfile.bezierCurveTo(-1.15, 1.96, -0.97, 2.13, -0.69, 2.17);
  caseProfile.bezierCurveTo(-0.32, 2.21, 0.32, 2.21, 0.69, 2.17);
  caseProfile.bezierCurveTo(0.97, 2.13, 1.15, 1.96, 1.15, 1.63);
  caseProfile.lineTo(1.15, 0.37);
  caseProfile.quadraticCurveTo(1.15, 0.10, 0.88, 0.10);
  caseProfile.closePath();
  solid(lock, cut(caseProfile, 0.61, 0.092), 0, 0, -0.305, 'light');

  for (const side of [-1, 1]) {
    disc(lock, 0.047, 0.014, side * 0.79, 0.36, 0.401, 'paper', 20);
    const slot = box(lock, 0.057, 0.009, 0.007, side * 0.79, 0.36, 0.409, 'ink');
    slot.rotation.z = side * 0.41;
  }
}

function addShackle(lock) {
  const radius = 0.67;
  const seat = 2.19;
  const shoulder = 2.82;
  const rise = shoulder + radius;
  const tangent = radius * 0.55228475;
  const point = (x, y) => new THREE.Vector3(x, y, 0);
  const shackle = new THREE.CurvePath();
  shackle.add(new THREE.LineCurve3(point(-radius, seat), point(-radius, shoulder)));
  shackle.add(new THREE.CubicBezierCurve3(
    point(-radius, shoulder), point(-radius, shoulder + tangent),
    point(-tangent, rise), point(0, rise),
  ));
  shackle.add(new THREE.CubicBezierCurve3(
    point(0, rise), point(tangent, rise),
    point(radius, shoulder + tangent), point(radius, shoulder),
  ));
  shackle.add(new THREE.LineCurve3(point(radius, shoulder), point(radius, seat)));
  solid(lock, new THREE.TubeGeometry(shackle, 48, 0.119, 12), 0, 0, -0.02, 'paper');

  for (const side of [-1, 1]) {
    cyl(lock, 0.148, 0.16, 0.077, side * radius, 2.265, -0.02, 'paper', 24);
  }
}

function disc(parent, radius, depth, x, y, z, style, segments = 64) {
  const mesh = cyl(parent, radius, radius, depth, x, y, z, style, segments);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function addTimer(lock) {
  const dial = group(lock, 0, 1.36, 0.395);
  dial.name = 'Short-lived key timer';
  const bezelProfile = [
    [0.808, 0.0], [0.824, 0.023], [0.824, 0.066], [0.803, 0.103],
    [0.775, 0.124], [0.733, 0.124], [0.704, 0.100], [0.698, 0.073],
  ];
  const bezel = new THREE.LatheGeometry(
    bezelProfile.map(([radius, depth]) => new THREE.Vector2(radius, depth)), 72,
  );
  solid(dial, bezel, 0, 0, 0, 'paper').rotation.x = Math.PI / 2;
  disc(dial, 0.727, 0.035, 0, 0, 0.075, 'light');

  for (let mark = 0; mark <= 12; mark++) {
    const angle = THREE.MathUtils.lerp(fullAngle, expiredAngle, mark / 12);
    const major = mark % 3 === 0;
    const radius = major ? 0.58 : 0.61;
    const width = mark === 12 ? 0.050 : major ? 0.024 : 0.015;
    const tick = box(
      dial, width, major ? 0.143 : 0.070, 0.010,
      Math.sin(angle) * radius, Math.cos(angle) * radius, 0.100, 'ink',
    );
    tick.rotation.z = -angle;
  }

  const pivot = group(dial, 0, 0, 0.115);
  const pointer = new THREE.Shape();
  pointer.moveTo(-0.029, -0.126);
  pointer.quadraticCurveTo(-0.048, -0.071, -0.025, 0.110);
  pointer.lineTo(-0.016, 0.395);
  pointer.lineTo(0, 0.514);
  pointer.lineTo(0.016, 0.395);
  pointer.lineTo(0.025, 0.110);
  pointer.quadraticCurveTo(0.048, -0.071, 0.029, -0.126);
  pointer.closePath();
  solid(pivot, new THREE.ExtrudeGeometry(pointer, { depth: 0.018, bevelEnabled: false }), 0, 0, 0, 'ink');
  disc(dial, 0.048, 0.025, 0, 0, 0.140, 'paper', 28);

  return {
    anchor: dial,
    set(angle) {
      pivot.rotation.z = -angle;
    },
  };
}

function addKeyway(lock) {
  const housing = group(lock, 0, 0.355, 0.393);
  const escutcheon = new THREE.Shape();
  escutcheon.absarc(0, 0, 0.190, 0, Math.PI * 2);
  const aperture = new THREE.Path();
  aperture.moveTo(-0.027, -0.131);
  aperture.lineTo(0.027, -0.131);
  aperture.absarc(0, 0.035, 0.071, -Math.PI * 0.34, Math.PI * 1.34);
  aperture.closePath();
  escutcheon.holes.push(aperture);
  solid(housing, cut(escutcheon, 0.060, 0.010, 24), 0, 0, 0, 'paper');
  disc(housing, 0.176, 0.011, 0, 0, 0.017, 'ink', 40);

  // The shutter rises behind the rim once the timer reaches its stop.
  const gateHeight = 0.259;
  const gate = box(housing, 0.159, gateHeight, 0.013, 0, -0.137, 0.034, 'light');
  return (fraction) => {
    gate.visible = fraction > 0.001;
    gate.scale.y = Math.max(0.001, fraction);
    gate.position.y = -0.137 + gateHeight * fraction / 2;
  };
}

function addKey(root) {
  const key = group(root, -1.81, 0.026, 1.60);
  key.name = 'Short-lived access key';
  key.rotation.y = 0.71;
  const shape = new THREE.Shape();
  shape.moveTo(0.07, 0.16);
  shape.bezierCurveTo(-0.11, 0.20, -0.22, 0.49, -0.66, 0.50);
  shape.bezierCurveTo(-1.01, 0.51, -1.18, 0.30, -1.18, 0.02);
  shape.bezierCurveTo(-1.18, -0.25, -1.01, -0.48, -0.68, -0.49);
  shape.bezierCurveTo(-0.26, -0.51, -0.13, -0.21, 0.07, -0.16);
  shape.lineTo(0.24, -0.15);
  shape.lineTo(0.32, -0.11);
  shape.lineTo(0.57, -0.11);
  shape.lineTo(0.64, -0.21);
  shape.lineTo(0.77, -0.21);
  shape.lineTo(0.77, -0.12);
  shape.lineTo(0.89, -0.12);
  shape.lineTo(0.97, -0.23);
  shape.lineTo(1.13, -0.23);
  shape.lineTo(1.13, -0.15);
  shape.lineTo(1.29, -0.15);
  shape.lineTo(1.36, -0.20);
  shape.lineTo(1.46, -0.20);
  shape.lineTo(1.46, -0.10);
  shape.lineTo(1.65, -0.005);
  shape.lineTo(1.55, 0.103);
  shape.lineTo(0.30, 0.125);
  shape.closePath();

  const bow = new THREE.Path();
  bow.absellipse(-0.69, 0.007, 0.297, 0.272, 0, Math.PI * 2, true);
  shape.holes.push(bow);
  solid(key, cut(shape, 0.095, 0.019), 0, 0, 0, 'gold').rotation.x = -Math.PI / 2;

  const flute = new THREE.Shape();
  flute.moveTo(0.292, 0.032);
  flute.lineTo(1.47, 0.032);
  flute.lineTo(1.38, -0.011);
  flute.lineTo(0.34, -0.011);
  flute.closePath();
  const rib = solid(key, cut(flute, 0.006, 0.006), 0, 0.099, 0, 'gold');
  rib.rotation.x = -Math.PI / 2;

  contact(root, -2.34, 2.05, 1.24, 1.23, 0.095);
  contact(root, -1.24, 1.11, 1.92, 0.49, 0.090).rotateZ(key.rotation.y);
  return key;
}

export function build(root) {
  const lock = group(root, 0.61, 0, -0.48);
  lock.rotation.y = 0.21;
  contact(root, 0.65, -0.39, 3.18, 1.59, 0.18);
  addCase(lock);
  addShackle(lock);
  const timer = addTimer(lock);
  const setShutter = addKeyway(lock);
  const key = addKey(root);
  const keyLabel = group(key, -0.69, 0, 0.52);
  const keyPoint = group(key, -0.69, 0, 0.45);
  const timerLabel = group(root, -0.8, 1.5, -0.4);
  const timerPoint = group(timer.anchor, -0.72, 0, 0.12);
  timerLabel.name = 'Expiry label position';
  timerPoint.name = 'Timer rim leader point';

  return {
    duration,
    still,
    labels: [
      { text: 'One key per command', anchor: keyLabel, point: keyPoint, side: 'below' },
      { text: 'Access expires', anchor: timerLabel, point: timerPoint, side: 'left' },
    ],
    update(time) {
      const elapsed = THREE.MathUtils.euclideanModulo(time, duration);
      const spent = THREE.MathUtils.clamp(elapsed / countdown, 0, 1);
      const resetting = THREE.MathUtils.smoothstep(elapsed, rearm, duration);
      const closing = THREE.MathUtils.smoothstep(elapsed, countdown, countdown + 0.28);
      const opening = THREE.MathUtils.smoothstep(elapsed, duration - 0.42, duration);
      // The hand returns along the blank arc beneath the tick marks.
      timer.set(THREE.MathUtils.lerp(fullAngle, expiredAngle, spent) + Math.PI / 2 * resetting);
      setShutter(closing - opening);
    },
  };
}
