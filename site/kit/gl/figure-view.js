import { Group, Scene, WebGLRenderer } from '../../home/vendor/three/three.module.js';
import { frameFigure } from './figure-frame.js';
import { addFigureLabels } from './figure-labels.js';
import { setInkPixelRatio } from './ink.js';

export function mountFigure(box, build, { preserveDrawingBuffer = false, onContextRestored } = {}) {
  const root = new Group();
  const model = build(root);
  const { camera, fit } = frameFigure(root, model);
  const scene = new Scene();
  scene.add(root);

  const renderer = new WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer });
  const canvas = renderer.domElement;
  canvas.setAttribute('aria-hidden', 'true');
  box.append(canvas);
  const labels = addFigureLabels(box, model.labels);

  let contextLost = false;
  canvas.addEventListener('webglcontextlost', () => { contextLost = true; });
  canvas.addEventListener('webglcontextrestored', () => {
    contextLost = false;
    onContextRestored?.();
  });

  let width = 0;
  let height = 0;
  let pixelRatio = 0;
  let labelOffsets;

  function resize(force = false) {
    const nextWidth = box.clientWidth;
    const nextHeight = box.clientHeight;
    const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
    if (!nextWidth || !nextHeight) return false;
    const resized = width !== nextWidth || height !== nextHeight || pixelRatio !== nextRatio;
    if (!resized && !force) return false;
    const nextOffsets = labels.measure();
    if (!resized && nextOffsets === labelOffsets) return false;

    width = nextWidth;
    height = nextHeight;
    pixelRatio = nextRatio;
    labelOffsets = nextOffsets;
    if (resized) renderer.setDrawingBufferSize(width, height, pixelRatio);
    fit(width, height, labelOffsets);
    return true;
  }

  function draw(time) {
    if (!width || !height || contextLost) return false;
    setInkPixelRatio(pixelRatio);
    model.update(time);
    renderer.render(scene, camera);
    labels.project(camera, width, height);
    return true;
  }

  return { canvas, renderer, duration: model.duration, still: model.still, resize, draw };
}
