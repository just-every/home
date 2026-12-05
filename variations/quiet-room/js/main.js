import { startRoom } from '../home/room.js';
import { ROOM } from '../home/state.js';
import { setupHero } from './hero.js';
import { setupScroll } from './scroll.js';
import { setupList } from './list.js';
import { setupTabs } from './tabs.js';
import { setupRuns } from './runs.js';
import { setupClose } from './close.js';
import { DEFS } from './desk-art.js';
import { initWaitlists } from '/kit/js/waitlist.js';
import { initFootTokens } from '/kit/js/tokens.js';

document.body.insertAdjacentHTML('afterbegin', DEFS);
const q = new URLSearchParams(location.search);
const still = q.get('still') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches;

document.documentElement.classList.toggle('still', still);   // css/base.css stops every CSS animation and transition
const hero = setupHero({ instant: still, startThrown: q.get('thrown') === '1' });
const list = setupList({ still });
setupTabs({ still });
const runs = setupRuns({ still, items: list.items });
list.onChange(runs.reseat);
setupScroll({ onList: list.set, hero });
Promise.resolve(startRoom()).then(() => { window.__ready = true; });
window.__room = ROOM;

initWaitlists();
initFootTokens();
const closer = setupClose();
// the Review pill is a reviewer's aid: it shows only with ?review=1
document.getElementById('review').hidden = q.get('review') !== '1';
document.getElementById('rv-switch').addEventListener('click', () => hero.replay());
document.getElementById('rv-close').addEventListener('click', () => { document.getElementById('join').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); setTimeout(closer.play, still ? 0 : 700); });
window.__close = closer;
