// While "what stays yours" passes over the folded question, the question sheet rides with the leaflet's edges: as the
// leaflet's top edge comes up the window the sheet goes up with it, its foot tucked under the edge, and when the
// leaflet's bottom edge comes up the sheet comes out from under it and rides up with it to its own place, where the
// close then picks it up. So no scroll position is a bare band of paper or a sheet cut off flat by an edge.
import * as THREE from 'three';
import { placeCamera } from './stage.js';

const TUCK = 0.12;   // the sheet's middle sits this far (window heights) above the top edge or below the bottom edge

export function createHold(camera, foldAt) {
  const keep = document.querySelector('.keep');
  const v = new THREE.Vector3();
  return {
    // key: the camera key; pose: the rest of placeCamera's arguments. Returns the key with its anchor moved.
    ride(key, pose) {
      const r = keep.getBoundingClientRect(), vh = innerHeight;
      const e = r.top / vh, b = r.bottom / vh;
      if (e > 1.2 || b < 0) return key;
      placeCamera(camera, key, ...pose);
      camera.updateMatrixWorld();
      const rest = (1 - v.copy(foldAt).project(camera).y) / 2;
      // (the top edge leads while the leaflet's middle is below the window's; past that the leaflet covers the window
      // and the sheet, under it either way, changes over unseen to riding the bottom edge)
      const d = (e + b) / 2 > 0.5 ? Math.min(0, e - TUCK - rest) : Math.max(0, b + TUCK - rest);
      return d === 0 ? key : { ...key, anchor: key.anchor + d };
    },
  };
}
