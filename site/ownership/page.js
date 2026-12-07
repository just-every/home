// What is yours: wires the page's two working pictures.
import { setupLockWall } from './parts/lock-wall.js';
import { setupPlug } from './parts/plug.js';

document.querySelectorAll('[data-locks]').forEach(setupLockWall);
document.querySelectorAll('[data-plug]').forEach(setupPlug);
