// Shared names for the desk shaders: the model's parts as GLSL defines.
import { PART } from '../desk-model.js';

export const PART_DEFS = Object.entries(PART).map(([k, v]) => `#define ${k} ${v.toFixed(1)}`).join('\n');
