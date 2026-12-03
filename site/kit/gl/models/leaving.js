import { THREE, cyl, group, solid, contact } from '../kit.js';

const LOOP_SECONDS = 8.4;
const SIDE = 2.17;
const END = 1.08;
const FLOOR = 0.13;
const FOLDER_WIDTH = 3.86;
const CODE_GLYPHS = {
  S: ['111', '100', '111', '001', '111'],
  R: ['110', '101', '110', '101', '101'],
  C: ['111', '100', '100', '100', '111'],
};

function roundedRect(path, x, y, width, height, radius) {
  const right = x + width;
  const top = y + height;
  path.moveTo(x + radius, y);
  path.lineTo(right - radius, y);
  path.quadraticCurveTo(right, y, right, y + radius);
  path.lineTo(right, top - radius);
  path.quadraticCurveTo(right, top, right - radius, top);
  path.lineTo(x + radius, top);
  path.quadraticCurveTo(x, top, x, top - radius);
  path.lineTo(x, y + radius);
  path.quadraticCurveTo(x, y, x + radius, y);
  path.closePath();
  return path;
}

function extrude(profile, depth, bevel = 0) {
  return new THREE.ExtrudeGeometry(profile, {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 6,
  });
}

function endWall() {
  const wall = new THREE.Shape();
  wall.moveTo(-END, 0.075);
  wall.lineTo(END, 0.075);
  wall.lineTo(END, 1.20);
  wall.quadraticCurveTo(END, 1.27, 1.01, 1.32);
  wall.lineTo(0.71, 1.59);
  wall.quadraticCurveTo(0.63, 1.67, 0.52, 1.67);
  wall.lineTo(-0.52, 1.67);
  wall.quadraticCurveTo(-0.63, 1.67, -0.71, 1.59);
  wall.lineTo(-1.01, 1.32);
  wall.quadraticCurveTo(-END, 1.27, -END, 1.20);
  wall.closePath();
  wall.holes.push(roundedRect(new THREE.Path(), -0.49, 1.20, 0.98, 0.30, 0.13));
  return extrude(wall, 0.075, 0.012);
}

function makeTote(tote) {
  const base = roundedRect(new THREE.Shape(), -SIDE - 0.05, -END - 0.062,
    2 * SIDE + 0.10, 2 * END + 0.124, 0.085);
  const bottom = extrude(base, FLOOR - 0.026, 0.013);
  bottom.rotateX(-Math.PI / 2);
  solid(tote, bottom, 0, 0.013, 0, 'paper');

  const panel = (height) => roundedRect(new THREE.Shape(), -SIDE, 0.09, 2 * SIDE, height, 0.065);
  solid(tote, extrude(panel(1.19), 0.066, 0.009), 0, 0, END - 0.035, 'light');
  solid(tote, extrude(panel(1.27), 0.066, 0.009), 0, 0, -END - 0.031, 'paper');

  const side = endWall();
  for (const direction of [-1, 1]) {
    const wall = solid(tote, side, SIDE * direction, 0, 0, 'light');
    wall.rotation.y = direction * Math.PI / 2;
    for (const z of [-0.94, 0.94]) {
      const pin = cyl(tote, 0.024, 0.028, 0.014, (SIDE + 0.077) * direction, 1.05, z, 'ink', 16);
      pin.rotation.z = -direction * Math.PI / 2;
    }
  }
}

function tabbedBack(height, tab) {
  const back = new THREE.Shape();
  const half = FOLDER_WIDTH / 2;
  const tabHalf = 0.37;
  back.moveTo(-half, 0);
  back.lineTo(half, 0);
  back.lineTo(half, height - 0.055);
  back.quadraticCurveTo(half, height, half - 0.055, height);
  back.lineTo(tab + tabHalf + 0.105, height);
  back.quadraticCurveTo(tab + tabHalf + 0.05, height, tab + tabHalf + 0.02, height + 0.045);
  back.lineTo(tab + tabHalf - 0.04, height + 0.132);
  back.quadraticCurveTo(tab + tabHalf - 0.063, height + 0.169, tab + tabHalf - 0.10, height + 0.169);
  back.lineTo(tab - tabHalf + 0.10, height + 0.169);
  back.quadraticCurveTo(tab - tabHalf + 0.063, height + 0.169, tab - tabHalf + 0.04, height + 0.132);
  back.lineTo(tab - tabHalf - 0.02, height + 0.045);
  back.quadraticCurveTo(tab - tabHalf - 0.05, height, tab - tabHalf - 0.105, height);
  back.lineTo(-half + 0.055, height);
  back.quadraticCurveTo(-half, height, -half, height - 0.055);
  back.closePath();
  return back;
}

function addSourceMark(folder, y, z) {
  const pixel = 0.034;
  const rowGap = 0.008;
  const charGap = 0.035;
  const advance = pixel * 3 + charGap;
  const width = advance * 3 - charGap;
  const shapes = [];

  for (const [index, letter] of [...'SRC'].entries()) {
    CODE_GLYPHS[letter].forEach((row, rowIndex) => {
      [...row].forEach((on, column) => {
        if (on !== '1') return;
        const left = index * advance + column * pixel - width / 2;
        const bottom = (4 - rowIndex) * (pixel + rowGap);
        const shape = new THREE.Shape();
        shape.moveTo(left, bottom);
        shape.lineTo(left + pixel, bottom);
        shape.lineTo(left + pixel, bottom + pixel);
        shape.lineTo(left, bottom + pixel);
        shape.closePath();
        shapes.push(shape);
      });
    });
  }

  solid(folder, new THREE.ShapeGeometry(shapes), 0, y, z, 'ink');
}

function makeFolder(tote, { x, z, height, tab, lean, accent = false }) {
  const folder = group(tote, x, FLOOR - 0.003, z);
  folder.rotation.x = -lean;

  function leaf(profile, depth, offset) {
    solid(folder, extrude(profile, depth), 0, 0, offset, accent ? 'accent' : 'light');
  }

  const frontHeight = height - 0.23;
  const frontDepth = 0.142;
  leaf(tabbedBack(height, tab), 0.018, -0.038);
  leaf(roundedRect(new THREE.Shape(), -FOLDER_WIDTH / 2, 0, FOLDER_WIDTH, frontHeight, 0.052), 0.019, frontDepth);

  // The bottom fold closes the sleeve around the packet of individual records.
  leaf(roundedRect(new THREE.Shape(), -FOLDER_WIDTH / 2, 0, FOLDER_WIDTH, 0.047, 0.02), 0.162, -0.020);
  const records = [
    { x: 0.055, width: 3.55, height: height + 0.012, depth: 0.026 },
    { x: -0.03, width: 3.58, height: height - 0.036, depth: 0.058 },
    { x: 0.075, width: 3.51, height: height - 0.014, depth: 0.088 },
    { x: -0.06, width: 3.53, height: height - 0.091, depth: 0.117 },
  ];
  for (const record of records) {
    const page = roundedRect(new THREE.Shape(), record.x - record.width / 2, 0.041,
      record.width, record.height - 0.041, 0.016);
    solid(folder, extrude(page, 0.015), 0, 0, record.depth, 'light');
  }

  if (accent) addSourceMark(folder, frontHeight - 0.55, frontDepth + 0.024);

  const point = accent
    ? group(folder, -0.75, frontHeight * 0.56, frontDepth + 0.03)
    : group(folder, tab, height + 0.09, -0.02);
  point.name = accent ? 'Source code folder' : 'Records folder';
  return { folder, point, accent };
}

export function build(root) {
  const tote = group(root);
  tote.name = 'Archive tote';
  contact(root, 0, 0, 4.85, 2.6, 0.13);
  makeTote(tote);
  const duration = 8.4;
  const folders = [
    { x: -0.045, z: -0.69, height: 2.06, tab: 1.32, lean: 0.08 },
    { x: 0.04, z: -0.23, height: 1.97, tab: -0.34, lean: 0.07 },
    { x: -0.025, z: 0.23, height: 1.92, tab: 0.55, lean: 0.048 },
    { x: 0.045, z: 0.68, height: 1.87, tab: -1.32, lean: 0.035, accent: true },
  ];
  const contents = folders.map(folder => makeFolder(tote, folder));
  const sourceFolder = contents.find(({ accent }) => accent).folder;
  const sourcePoint = contents.find(({ accent }) => accent).point;
  const recordsPoint = contents[2].point;
  const sourceLabel = group(root, -2.0, 3.4, 1.4);
  const recordsLabel = group(root, 2.0, 3.4, -1.4);
  sourceLabel.name = 'Source code label position';
  recordsLabel.name = 'Records label position';
  const sourceRest = sourceFolder.position.y;

  return {
    duration,
    still: 1.55,
    labels: [
      { text: 'Source code', anchor: sourceLabel, point: sourcePoint, side: 'right' },
      { text: 'Records', anchor: recordsLabel, point: recordsPoint, side: 'left' },
    ],
    update(seconds) {
      const time = THREE.MathUtils.euclideanModulo(seconds, duration);
      const sourceRise = THREE.MathUtils.smoothstep(time, 0.55, 1.15);
      const sourceLower = THREE.MathUtils.smoothstep(time, 2.0, 2.8);
      sourceFolder.position.y = sourceRest + 0.17 * (sourceRise - sourceLower);

      const toteRise = THREE.MathUtils.smoothstep(time, 3.65, 4.15);
      const toteSettle = THREE.MathUtils.smoothstep(time, 4.70, 5.20);
      tote.position.y = 0.055 * (toteRise - toteSettle);
    },
  };
}
