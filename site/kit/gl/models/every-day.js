import { THREE, group, box, cyl, ball, solid, rod, contact } from '../kit.js';

const TAU = Math.PI * 2;
const STEP = TAU / 3;
const FIRST_STATION = (2 * Math.PI) / 3;

function ring(parent, radius, tube, x, y, z, style, segments = 64) {
  const mesh = solid(
    parent,
    new THREE.TorusGeometry(radius, tube, 8, segments),
    x,
    y,
    z,
    style
  );
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

function station(parent, angle, radius) {
  const x = -Math.sin(angle) * radius;
  const z = -Math.cos(angle) * radius;
  const body = group(parent, x, 0.36, z);
  cyl(body, 0.34, 0.34, 0.075, 0, 0.038, 0, 'dark', 32);
  cyl(body, 0.305, 0.305, 0.028, 0, 0.086, 0, 'paper', 32);
  const emblem = group(body, 0, -0.04, 0);
  emblem.scale.setScalar(1.4);

  const cue = ball(body, 0.052, 0, 0.139, -0.245, 'blue');
  return { body, emblem, cue, anchor: emblem };
}

function makeWatch(parent, angle, radius) {
  const target = station(parent, angle, radius);
  const { emblem } = target;

  const lens = ring(emblem, 0.155, 0.029, -0.045, 0.164, -0.025, 'ink', 32);
  lens.rotation.z = -0.04;
  cyl(emblem, 0.105, 0.105, 0.022, -0.045, 0.164, -0.025, 'light', 28);
  ball(emblem, 0.044, -0.045, 0.18, -0.025, 'blue');
  rod(emblem, [0.075, 0.164, 0.095], [0.245, 0.164, 0.25], 0.024, 'ink');
  ball(emblem, 0.027, 0.245, 0.164, 0.25, 'light');

  target.anchor = lens;
  return target;
}

function makeUpdate(parent, angle, radius) {
  const target = station(parent, angle, radius);
  const { emblem } = target;

  cyl(emblem, 0.19, 0.19, 0.075, 0, 0.138, 0, 'ink', 32);
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * TAU;
    const tooth = box(
      emblem,
      0.115,
      0.065,
      0.085,
      Math.cos(a) * 0.205,
      0.142,
      Math.sin(a) * 0.205,
      'ink'
    );
    tooth.rotation.y = -a;
  }
  cyl(emblem, 0.085, 0.085, 0.055, 0, 0.205, 0, 'blue', 24);
  cyl(emblem, 0.045, 0.045, 0.025, 0, 0.245, 0, 'paper', 20);

  // A new version token waits beside the gear, ready to turn into place.
  box(emblem, 0.13, 0.105, 0.12, 0.19, 0.146, -0.15, 'light');
  box(emblem, 0.13, 0.035, 0.12, 0.19, 0.216, -0.15, 'blue');

  target.anchor = group(emblem, 0, 0.205, 0.29);
  return target;
}

function makeRecordStack(parent, x, z, sheets, angle) {
  const stack = group(parent, x, -0.019, z);
  stack.rotation.y = angle;
  for (let i = 0; i < sheets; i += 1) {
    box(
      stack,
      0.42,
      0.022,
      0.34,
      -i * 0.012,
      0.13 + i * 0.027,
      i * 0.01,
      i % 2 === 0 ? 'light' : 'paper'
    );
  }

  const top = 0.13 + (sheets - 1) * 0.027;
  box(stack, 0.055, 0.014, 0.065, 0.16, top + 0.015, -0.12, 'blue');
  return stack;
}

function makeBackup(parent, angle, radius) {
  const target = station(parent, angle, radius);
  const { emblem } = target;

  // Two offset folios expose their page edges as a visible second copy.
  const anchor = makeRecordStack(emblem, -0.11, -0.055, 3, -0.08);
  makeRecordStack(emblem, 0.13, 0.07, 2, 0.12);

  target.anchor = anchor;
  return target;
}

export function build(root) {
  contact(root, 0, 0, 5.15, 5.15, 0.12);

  // A low case, layered bezel and quiet inset dial make the schedule one object.
  cyl(root, 2.38, 2.38, 0.20, 0, 0.105, 0, 'dark', 96);
  cyl(root, 2.285, 2.285, 0.035, 0, 0.212, 0, 'blue', 96);
  cyl(root, 2.22, 2.22, 0.13, 0, 0.294, 0, 'paper', 96);
  ring(root, 2.115, 0.02, 0, 0.36, 0, 'ink', 96);

  const stations = [
    makeWatch(root, FIRST_STATION, 1.72),
    makeUpdate(root, FIRST_STATION + STEP, 1.72),
    makeBackup(root, FIRST_STATION + STEP * 2, 1.72)
  ];
  const healthLabel = group(root, -2.37, 0.44, 1.34);
  const updateLabel = group(root, 2.30, 0.30, 2.15);
  const backupLabel = group(root, 0, 0.89, -2.18);

  // The single hand makes a quiet, deliberate stop at each working station.
  const hand = group(root, 0, 0.615, 0);
  rod(hand, [0, 0, 0], [0, 0, -1.18], 0.022, 'ink');
  const pointer = solid(hand, new THREE.ConeGeometry(0.065, 0.16, 4), 0, 0, -1.23, 'blue');
  pointer.rotation.x = -Math.PI / 2;
  cyl(hand, 0.105, 0.105, 0.09, 0, 0.016, 0, 'dark', 32);
  ball(hand, 0.068, 0, 0.078, 0, 'light');

  const duration = 8.4;
  const smooth = (v) => v * v * (3 - 2 * v);
  const update = (t) => {
    const phase = (((t % duration) + duration) % duration) / duration * 3;
    const index = Math.floor(phase);
    const within = phase - index;
    const travel = smooth(Math.min(within / 0.19, 1));

    hand.rotation.y = FIRST_STATION + (index + travel) * STEP;
    hand.position.y = 0.615 + Math.sin(Math.PI * travel) * 0.018;

    stations.forEach(({ cue }, i) => {
      const active = i === index ? 1 - travel : i === (index + 1) % 3 ? travel : 0;
      cue.scale.setScalar(0.72 + smooth(active) * 0.28);
    });
  };

  update(0);
  const labels = [
    { text: 'Health checks', anchor: healthLabel, point: stations[0].anchor, side: 'left' },
    { text: 'Updates', anchor: updateLabel, point: stations[1].anchor, side: 'below' },
    { text: 'Backups', anchor: backupLabel, point: stations[2].anchor, side: 'above' },
  ];

  return { duration, still: 0, update, labels };
}
