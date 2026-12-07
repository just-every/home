// The harness: wires the skills filter and the connect sheet.
import { setupSkills } from './parts/skills.js';
import { setupConnect } from './parts/connect.js';

setupSkills(document.getElementById('skills'));
document.querySelectorAll('[data-connect]').forEach(setupConnect);
