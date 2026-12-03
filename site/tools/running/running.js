// Choose which film is visible, play it only when the visitor asks (Play, the film itself, a film in the list or
// Next), pause it when it scrolls away, share the sound setting, and wash the stage in the chosen tool's colour.
const byId = (id) => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const screen = byId('reel-box');
const sound = byId('reel-sound');
const status = byId('reel-status');
const next = byId('reel-next');
const stage = byId('film-stage');

const films = [...document.querySelectorAll('.film-choice')].map((link) => {
  const slug = link.hash.slice(1);
  const panel = byId(slug);
  return { slug, link, panel, video: panel.querySelector('video'), play: panel.querySelector('.reel-toggle'),
    name: link.querySelector('strong').textContent };
});

function label(film) {
  const { video, play } = film;
  play.textContent = video.paused ? (video.ended ? 'Play again' : 'Play') : 'Pause';
  play.dataset.state = video.paused ? 'paused' : 'playing';
}

function toggle(film) {
  const { video } = film;
  if (!video.paused) { video.pause(); return; }
  if (!video.src) video.src = video.dataset.src;
  video.play().catch(() => label(film));
}

let active = films[0];
let muted = true;
try { muted = sessionStorage.getItem('je-reel-sound') !== 'on'; } catch { /* Session storage can be unavailable. */ }

function updateSound() {
  for (const film of films) film.video.muted = muted;
  sound.textContent = muted ? 'Unmute' : 'Mute';
  sound.setAttribute('aria-pressed', String(!muted));
  byId('reel-aside').textContent = muted ? 'Sound off.' : 'Sound on.';
}

function updateDuration() {
  const duration = Number.isFinite(active.video.duration) ? active.video.duration : Number(active.video.dataset.seconds);
  byId('reel-secs').textContent = ` · ${Math.round(duration)} seconds`;
}

function revealFilm(instant = false) {
  const { top, bottom } = screen.getBoundingClientRect();
  if (top < 0 || bottom > innerHeight) {
    screen.scrollIntoView({ block: 'center', behavior: instant || reducedMotion.matches ? 'instant' : 'smooth' });
  }
}

function selectFilm(index, { activate = false, focus = false, updateHash = true } = {}) {
  const film = films[index];
  if (film !== active) {
    focus ||= active.panel.contains(document.activeElement);
    active.video.pause();
    active.panel.hidden = true;
    active.video.removeAttribute('id');
    active.play.removeAttribute('id');
    active.link.removeAttribute('aria-current');

    active = film;
    film.video.id = 'reel-video';
    film.play.id = 'reel-toggle';
    if (film.video.readyState > 0) film.video.currentTime = 0;
    film.link.setAttribute('aria-current', 'true');
    film.panel.hidden = false;
    for (const name of ['--tool', '--tool-pastel']) stage.style.setProperty(name, film.link.style.getPropertyValue(name));
  }

  const tool = `../../${film.slug}/`;
  byId('reel-title').textContent = film.name;
  byId('reel-caption-name').textContent = `${film.name}: `;
  byId('reel-line').textContent = film.link.dataset.line;
  byId('reel-n').textContent = index + 1;
  byId('reel-still-img').src = `../../marks/${film.slug}.svg`;
  byId('reel-link').href = tool;
  byId('reel-open').href = tool;
  byId('reel-demo').href = film.link.dataset.demo;
  next.textContent = `Next film: ${films[(index + 1) % films.length].name}`;
  status.textContent = film.video.error ? 'The film did not load.' : '';
  updateDuration();

  if (updateHash && location.hash !== film.link.hash) history.replaceState(null, '', film.link.hash);
  if (focus) film.play.focus({ preventScroll: true });
  if (activate) {
    if (film.video.paused) toggle(film);
    revealFilm();
  }
}

sound.addEventListener('click', () => {
  muted = !muted;
  updateSound();
  try { sessionStorage.setItem('je-reel-sound', muted ? 'off' : 'on'); } catch { /* Keep the preference on this page. */ }
});
next.addEventListener('click', () => selectFilm((films.indexOf(active) + 1) % films.length, { activate: true }));
screen.addEventListener('click', (event) => {
  if (event.target === active.video) toggle(active);
});
new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting && !active.video.paused) active.video.pause();
}).observe(screen);

films.forEach((film, index) => {
  const { link, video, play } = film;
  play.addEventListener('click', () => toggle(film));
  for (const type of ['play', 'pause', 'ended']) video.addEventListener(type, () => label(film));
  video.loop = false;
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    selectFilm(index, { activate: true, focus: true });
  });
  link.addEventListener('keydown', (event) => {
    const direction = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    films[(index + direction + films.length) % films.length].link.focus();
  });
  video.addEventListener('loadedmetadata', () => {
    if (video === active.video) updateDuration();
  });
  video.addEventListener('error', () => {
    if (video === active.video) status.textContent = 'The film did not load.';
  });
});

function selectHash() {
  const index = films.findIndex(({ link }) => link.hash === location.hash);
  if (index === -1) return;
  selectFilm(index, { updateHash: false });
  requestAnimationFrame(() => revealFilm(true));
}

updateSound();
selectHash();
addEventListener('hashchange', selectHash);
