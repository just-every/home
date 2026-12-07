// Your desk: wires the page's two working pictures.
import { setupQuestionDesk } from '../../kit/parts/question-desk.js';
import { setupPause } from '../../kit/parts/pause.js';

document.querySelectorAll('[data-qdesk]').forEach(setupQuestionDesk);
document.querySelectorAll('[data-pause]').forEach(setupPause);
