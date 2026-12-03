import { THREE, contact, group, solid } from '../kit.js';
import { outline } from '../ink.js';

const halfLength = 0.91;
const wheelAt = 0.69;
const wheelRadius = 0.126;
const stations = Array.from({ length: 49 }, (_, i) => (i + 0.01) / 48.02);

function halfWidth(t) {
  return 0.535 * Math.sin(Math.PI * t) ** 0.43 * (1.12 - 0.24 * t);
}

function rimHeight(t) {
  return 0.122 - 0.025 * Math.abs(2 * t - 1) ** 3;
}

function shellHeight(t, x) {
  const crossSection = Math.sqrt(Math.max(0, 1 - (x / halfWidth(t)) ** 2));
  const palm = 0.56 * Math.sin(Math.PI * t) ** 0.55 * (1.20 - 0.64 * t);
  return rimHeight(t) + palm * crossSection;
}

function gap(t) {
  const seam = 0.010 * THREE.MathUtils.smoothstep(t, 0.47, 0.58);
  const wheelOpening = 0.072 * Math.sqrt(Math.max(0, 1 - ((t - wheelAt) / 0.103) ** 2));
  return Math.min(halfWidth(t) * 0.94, Math.max(seam, wheelOpening));
}

function addStrip(positions, indices, rows, columns, point) {
  const offset = positions.length / 3;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      positions.push(...point(row, col / (columns - 1)));
      if (row === 0 || col === 0) continue;
      const d = offset + row * columns + col;
      const a = d - columns - 1;
      indices.push(a, d - 1, a + 1, a + 1, d - 1, d);
    }
  }
}

function stripGeometry(positions, indices) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function shellGeometry() {
  const positions = [];
  const indices = [];
  for (const side of [-1, 1]) {
    addStrip(positions, indices, stations.length, 17, (i, u) => {
      const t = stations[i];
      const [inner, outer] = [gap(t), halfWidth(t)];
      const x = side < 0
        ? -THREE.MathUtils.lerp(outer, inner, u)
        : THREE.MathUtils.lerp(inner, outer, u);
      return [x, shellHeight(t, x), (2 * t - 1) * halfLength];
    });
  }
  return stripGeometry(positions, indices);
}

function soleGeometry() {
  const positions = [];
  const indices = [];
  const perimeter = [
    ...stations.map(t => [-halfWidth(t), t]),
    ...stations.slice().reverse().map(t => [halfWidth(t), t]),
  ];
  perimeter.push(perimeter[0]);
  const sideProfile = [[0.90, 0.013], [0.98, 0.035], [1.007, 0.074], [1, 0.122]];
  addStrip(positions, indices, perimeter.length, sideProfile.length, (i, u) => {
    const [x, t] = perimeter[i];
    const [width, height] = sideProfile[Math.round(u * (sideProfile.length - 1))];
    return [width * x, height * rimHeight(t) / 0.122, (2 * t - 1) * halfLength];
  });
  return stripGeometry(positions, indices);
}

function makeWheel(mouse) {
  const z = (2 * wheelAt - 1) * halfLength;
  const wheel = group(mouse, 0, shellHeight(wheelAt, 0) - 0.052, z);
  const profile = [
    [0, -0.047], [0.093, -0.047], [0.114, -0.041], [wheelRadius, -0.025],
    [wheelRadius, 0.025], [0.114, 0.041], [0.093, 0.047], [0, 0.047],
  ].map(([r, x]) => new THREE.Vector2(r, x));
  const tread = solid(wheel, new THREE.LatheGeometry(profile, 40), 0, 0, 0, 'dark');
  tread.rotation.z = Math.PI / 2;

  const grooves = [];
  for (let i = 0; i < 20; i++) {
    const angle = i * 2 * Math.PI / 20;
    const y = (wheelRadius + 0.001) * Math.cos(angle);
    const z = (wheelRadius + 0.001) * Math.sin(angle);
    grooves.push(-0.024, y, z, 0.024, y, z);
  }
  const cuts = new THREE.BufferGeometry();
  cuts.setAttribute('position', new THREE.Float32BufferAttribute(grooves, 3));
  wheel.add(new THREE.LineSegments(cuts, outline));
  const rest = wheel.position.y;
  return (click) => {
    wheel.position.y = rest - 0.038 * click;
  };
}

export function makeMouse(root, position, facing) {
  const shadow = contact(root, position.x, position.z, 1.65, 2.42, 0.22);
  shadow.rotateZ(facing);
  const mouse = group(root, position.x, 0, position.z);
  mouse.name = 'Wired mouse';
  mouse.rotation.y = facing;

  solid(mouse, soleGeometry(), 0, 0, 0, 'dark');
  solid(mouse, shellGeometry(), 0, 0, 0, 'light');

  // A recessed bed under the split shell keeps the wheel slot and button seam dark.
  const positions = [];
  const indices = [];
  const slit = stations.filter(t => t > 0.47);
  addStrip(positions, indices, slit.length, 2, (i, u) => {
    const t = slit[i];
    const x = (2 * u - 1) * gap(t) * 1.15;
    return [x, shellHeight(t, x) - 0.023, (2 * t - 1) * halfLength];
  });
  solid(mouse, stripGeometry(positions, indices), 0, 0, 0, 'ink');
  const click = makeWheel(mouse);

  const forward = new THREE.Vector3(Math.sin(facing), 0, Math.cos(facing));
  const nose = position.clone().addScaledVector(forward, halfLength - 0.018);
  nose.y = 0.103;
  const labelAnchor = group(mouse, -0.47, 0, 0.19);
  return { nose, forward, click, labelAnchor };
}
