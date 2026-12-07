// You stay in charge: wires the page's working pictures and the amount example.
import { setupQuestionDesk } from '../../kit/parts/question-desk.js';
import { setupPolicy } from './parts/policy.js';
import { setupLights } from './parts/lights.js';
import { setupAmount } from './parts/amount.js';

document.querySelectorAll('[data-qdesk]').forEach(setupQuestionDesk);
document.querySelectorAll('[data-policy]').forEach(setupPolicy);
document.querySelectorAll('[data-lights]').forEach(setupLights);
document.querySelectorAll('[data-example]').forEach(setupAmount);
