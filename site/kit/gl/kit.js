import * as THREE from '../../home/vendor/three/three.module.js';
import { outline, softEllipseMaterial, surfaces } from './ink.js';

export { THREE };

export function group(parent, x = 0, y = 0, z = 0) {
  const object = new THREE.Group();
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

export function solid(parent, geometry, x, y, z, style = 'paper') {
  const material = surfaces.get(style);
  if (!material) throw new RangeError(`Unknown figure material: ${style}`);
  if (!geometry.hasAttribute('normal')) geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  if (style !== 'ink' && geometry.type !== 'SphereGeometry') {
    const edges = new THREE.EdgesGeometry(geometry, 32);
    if (edges.getAttribute('position').count) {
      mesh.add(new THREE.LineSegments(edges, outline));
    }
  }
  parent.add(mesh);
  return mesh;
}

export function box(parent, w, h, d, x, y, z, style = 'paper') {
  return solid(parent, new THREE.BoxGeometry(w, h, d), x, y, z, style);
}

export function cyl(parent, rTop, rBottom, height, x, y, z, style = 'paper', segments = 48) {
  return solid(parent, new THREE.CylinderGeometry(rTop, rBottom, height, segments), x, y, z, style);
}

export function ball(parent, r, x, y, z, style = 'paper') {
  return solid(parent, new THREE.SphereGeometry(r, 32, 20), x, y, z, style);
}

const vertical = new THREE.Vector3(0, 1, 0);

export function rod(parent, startArray, endArray, r, style = 'ink') {
  const start = new THREE.Vector3(...startArray);
  const end = new THREE.Vector3(...endArray);
  const direction = end.clone().sub(start);
  const length = direction.length();
  const midpoint = start.addScaledVector(direction, 0.5);
  const mesh = cyl(parent, r, r, length, midpoint.x, midpoint.y, midpoint.z, style, 16);
  mesh.quaternion.setFromUnitVectors(vertical, direction.normalize());
  return mesh;
}

export function contact(parent, x, z, width, depth, opacity = 0.12) {
  return softEllipse(parent, x, 0.003, z, width, depth, opacity);
}

export function softEllipse(parent, x, y, z, width, depth, opacity, color) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), softEllipseMaterial(opacity, color));
  mesh.position.set(x, y, z);
  mesh.rotation.x = -Math.PI / 2;
  mesh.userData.frame = false;
  parent.add(mesh);
  return mesh;
}
