// The page's own parts, under and over the scene (home/main.js draws the hall).
import { replayTyping } from './hero.js';
import { nameNow } from './name.js';
import { setupSupport } from './support.js';
import { setupTabs } from './tabs.js';
import { setupShred } from './shred.js';
import { setupOwn } from './own.js';
import { setupDecision } from './decision.js';
import { setupCredits } from './credits.js';
import { setupClose } from './close.js';
import { scrollParts } from './scroll.js';
import { setupNav } from './nav.js';
import { initFootTokens } from '/kit/js/tokens.js';

setupNav();
const close = setupClose();
initFootTokens();
setupTabs();
const decision = setupDecision();
scrollParts([setupSupport(), setupShred(), setupOwn(), setupCredits()]);

document.querySelector('[data-replay="type"]').addEventListener('click', () => replayTyping(nameNow() || 'Acme'));
document.querySelector('[data-replay="saved"]').addEventListener('click', () => close.play());
document.querySelector('[data-replay="decide"]').addEventListener('click', () => decision.replay());
// the review strip is a reviewer's aid, not part of the page: it shows only with ?review=1
if (new URLSearchParams(location.search).get('review') === '1') document.querySelector('.review').hidden = false;
