import { Vector3 } from '../../home/vendor/three/three.module.js';

const gap = 10;
const targetClearance = 2;

function labelOffset(side, width, height) {
  const left = side === 'left' ? -gap - width : side === 'right' ? gap : -width / 2;
  const top = side === 'above' ? -gap - height : side === 'below' ? gap : -height / 2;
  return { left, right: left + width, top, bottom: top + height };
}

export function addFigureLabels(box, labels) {
  const projected = new Vector3();
  const elements = [];
  let measurements = [];
  let offsets = [];
  if (labels?.length) {
    const overlay = box.ownerDocument.createElement('div');
    overlay.className = 'figure-labels';
    overlay.style.setProperty('--label-gap', `${gap}px`);

    for (const { text, anchor, side, point } of labels) {
      const marker = box.ownerDocument.createElement('span');
      marker.className = 'figure-anchor';
      marker.dataset.side = side;
      let leader;
      if (point) {
        marker.classList.add('has-leader');
        leader = box.ownerDocument.createElement('span');
        leader.className = 'figure-leader';
        leader.setAttribute('aria-hidden', 'true');
        marker.append(leader);
      }
      const label = box.ownerDocument.createElement('span');
      label.className = 'figure-label';
      label.textContent = text;
      marker.append(label);
      overlay.append(marker);
      elements.push({ anchor, side, point, marker, label, leader });
    }

    box.append(overlay);
  }

  function measure() {
    const sizes = elements.map(({ label }) => [label.offsetWidth, label.offsetHeight]);
    if (sizes.every(([width, height], index) =>
      width === measurements[index]?.[0] && height === measurements[index]?.[1])) return offsets;

    measurements = sizes;
    offsets = elements.map(({ side, label }, index) => {
      const offset = labelOffset(side, ...sizes[index]);
      label.style.transform = `translate(${offset.left}px, ${offset.top}px)`;
      return offset;
    });
    return offsets;
  }

  function project(camera, width, height) {
    for (const { anchor, side, point, marker, leader } of elements) {
      projected.setFromMatrixPosition(anchor.matrixWorld).project(camera);
      const x = (projected.x + 1) * width / 2;
      const y = (1 - projected.y) * height / 2;
      marker.style.transform = `translate(${x}px, ${y}px)`;
      if (leader) {
        projected.setFromMatrixPosition(point.matrixWorld).project(camera);
        const startX = side === 'left' ? -gap : side === 'right' ? gap : 0;
        const startY = side === 'above' ? -gap : side === 'below' ? gap : 0;
        const dx = (projected.x + 1) * width / 2 - x - startX;
        const dy = (1 - projected.y) * height / 2 - y - startY;
        leader.style.width = `${Math.max(0, Math.hypot(dx, dy) - targetClearance)}px`;
        leader.style.transform = `translate(${startX}px, ${startY}px) rotate(${Math.atan2(dy, dx)}rad)`;
      }
    }
  }

  return { measure, project };
}
