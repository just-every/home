// One script tag per page: <script type="module" src="<root>kit/js/kit.js"></script>
// Wires every kit component found on the page. Page-specific scripts import what they need on their own.
import { initGalleries } from './gallery.js';
import { initCopy } from './copy.js';
import { initTerms } from './terms.js';
import { initFootTokens } from './tokens.js';
import { initNumerals } from './numeral.js';
import { initFlows } from './flow.js';
import { initWaitlists } from './waitlist.js';

initCopy();
initTerms();
initGalleries();
initFootTokens();
initNumerals();
initFlows();
initWaitlists();
