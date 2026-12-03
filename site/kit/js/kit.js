// One script tag per page: <script type="module" src="<root>kit/js/kit.js"></script>
// Wires every kit component found on the page. Page-specific scripts import what they need on their own.
import { initReels } from './reel.js';
import { initGalleries } from './gallery.js';
import { initCopy } from './copy.js';
import { initTerms } from './terms.js';
import { initFootTokens } from './tokens.js';
import { initNumerals } from './numeral.js';
import { initFlows } from './flow.js';

initCopy();
initTerms();
initReels();
initGalleries();
initFootTokens();
initNumerals();
initFlows();

if (document.querySelector('.figure[data-figure]')) import('../gl/runtime.js');
