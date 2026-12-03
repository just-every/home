import { Box2, Matrix4, OrthographicCamera, Vector2, Vector3 } from '../../home/vendor/three/three.module.js';

const poseSamples = 16;

function measurePoses(camera, root, model) {
  const geometry = new Box2();
  const anchors = (model.labels ?? []).map(() => new Box2());
  const view = new Matrix4();
  const point = new Vector2();
  const meshes = [];

  root.traverse((mesh) => {
    if (mesh.isMesh && mesh.userData.frame !== false) {
      const positions = mesh.geometry.getAttribute('position');
      if (positions?.count) meshes.push({ mesh, positions, world: null });
    }
  });

  function measurePose(time) {
    model.update(time);
    root.updateMatrixWorld(true);

    for (const source of meshes) {
      const { mesh, positions } = source;
      if (source.world?.equals(mesh.matrixWorld)) continue;
      source.world ??= new Matrix4();
      source.world.copy(mesh.matrixWorld);

      const matrix = view.multiplyMatrices(camera.matrixWorldInverse, source.world).elements;
      for (let index = 0; index < positions.count; index++) {
        const x = positions.getX(index);
        const y = positions.getY(index);
        const z = positions.getZ(index);
        point.set(
          matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12],
          -(matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]),
        );
        geometry.expandByPoint(point);
      }
    }

    anchors.forEach((bounds, index) => {
      const matrix = view.multiplyMatrices(camera.matrixWorldInverse, model.labels[index].anchor.matrixWorld).elements;
      bounds.expandByPoint(point.set(matrix[12], -matrix[13]));
    });
  }

  for (let sample = 0; sample < poseSamples; sample++) {
    measurePose(model.duration * sample / poseSamples);
  }
  measurePose(model.still);

  if (geometry.isEmpty()) throw new Error('The figure has no geometry to frame');
  return { geometry, anchors };
}

export function frameFigure(root, model) {
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 200);
  camera.position.copy(new Vector3(6, 5.5, 9).setLength(30));
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld(true);

  const { geometry, anchors } = measurePoses(camera, root, model);
  const geometrySize = geometry.getSize(new Vector2());

  function fit(width, height, labelOffsets) {
    const padding = Math.min(width, height) * 0.1;
    const labelInset = Math.min(8, padding);
    const limit = Math.min(
      (width - 2 * padding) / Math.max(geometrySize.x, 0.01),
      (height - 2 * padding) / Math.max(geometrySize.y, 0.01),
    );

    const bounds = new Box2();
    function measure(scale) {
      bounds.min.copy(geometry.min).multiplyScalar(scale).addScalar(-padding);
      bounds.max.copy(geometry.max).multiplyScalar(scale).addScalar(padding);
      for (const [index, offset] of labelOffsets.entries()) {
        const { min, max } = anchors[index];
        bounds.min.x = Math.min(bounds.min.x, min.x * scale + offset.left - labelInset);
        bounds.min.y = Math.min(bounds.min.y, min.y * scale + offset.top - labelInset);
        bounds.max.x = Math.max(bounds.max.x, max.x * scale + offset.right + labelInset);
        bounds.max.y = Math.max(bounds.max.y, max.y * scale + offset.bottom + labelInset);
      }
      return bounds.max.x - bounds.min.x <= width && bounds.max.y - bounds.min.y <= height;
    }

    let scale = limit;
    if (labelOffsets.length && !measure(scale) && measure(0)) {
      let lower = 0;
      let upper = limit;
      for (let step = 0; step < 16; step++) {
        const middle = (upper + lower) / 2;
        if (measure(middle)) lower = middle;
        else upper = middle;
      }
      // Leave the artwork at its normal size if an exceptionally small box cannot fit the labels.
      scale = lower || limit;
    }
    measure(scale);

    const center = bounds.getCenter(new Vector2()).multiplyScalar(1 / scale);
    const halfWidth = width / (2 * scale);
    const halfHeight = height / (2 * scale);
    camera.left = center.x - halfWidth;
    camera.right = center.x + halfWidth;
    camera.top = -center.y + halfHeight;
    camera.bottom = -center.y - halfHeight;
    camera.updateProjectionMatrix();
  }

  return { camera, fit };
}
