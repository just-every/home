// The page: the hero's lever, then the handovers, the races, what you keep, and the close.
import { setupHeader } from './header.js';
import { setupHero } from './hero.js';
import { setupInbox } from './inbox.js';
import { setupBooks } from './books.js';
import { setupRaces } from './races.js';
import { setupKeep } from './keep.js';
import { setupClose } from './close.js';

setupHeader(document.querySelector('.nav'), document.querySelector('.nav-scrim'), document.getElementById('join'));
setupHero();
setupInbox(document.getElementById('inbox'));
setupBooks(document.getElementById('books'));
setupRaces(document.getElementById('races'));
setupKeep(document.getElementById('keep'));
setupClose(document.getElementById('join'));
