// Galleries keep linking to their full images, so the page still works without this script.
// Tool pages also publish an ordered screen list in #tool-gallery and can link to any screen
// from more than one place with data-tool-screen.

let viewer;
let viewerState;
const wiredLinks = new WeakSet();

function ensureViewer() {
  if (viewer) return viewer;

  const dialog = document.createElement('dialog');
  dialog.className = 'viewer';
  dialog.setAttribute('aria-label', 'Screen viewer');
  dialog.setAttribute('aria-describedby', 'viewer-caption');
  dialog.innerHTML = '<img alt=""><div class="viewer-bar">'
    + '<p class="viewer-cap" id="viewer-caption"></p>'
    + '<span class="viewer-position" aria-live="polite"></span>'
    + '<a class="viewer-fullsize" target="_blank" rel="noopener noreferrer" '
    + 'aria-label="Open the full-size screen image in a new tab">Full size</a>'
    + '<button class="btn btn-sm btn-quiet" type="button" data-step="-1">Previous</button>'
    + '<button class="btn btn-sm btn-quiet" type="button" data-step="1">Next</button>'
    + '<button class="btn btn-sm" type="button" data-close>Close</button></div>';

  // If native modal dialogs are unavailable, leave the full-image links alone.
  if (typeof dialog.showModal !== 'function' || typeof dialog.close !== 'function') return null;

  const img = dialog.querySelector('img');
  const caption = dialog.querySelector('.viewer-cap');
  const position = dialog.querySelector('.viewer-position');
  const fullSize = dialog.querySelector('.viewer-fullsize');
  viewerState = { dialog, img, caption, position, fullSize, frames: [], index: 0, opener: null };

  dialog.addEventListener('click', (event) => {
    const target = event.target;
    if (target === dialog || target?.closest?.('[data-close]')) {
      dialog.close();
      return;
    }

    const step = target?.closest?.('[data-step]');
    if (step) move(Number(step.dataset.step));
  });

  dialog.addEventListener('keydown', (event) => {
    if (viewerState.frames.length < 2) return;
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      move(1);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      move(-1);
    }
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    const opener = viewerState.opener;
    viewerState.opener = null;
    viewerState.img.removeAttribute('src');
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  });

  document.body.append(dialog);
  viewer = dialog;
  return viewer;
}

function renderFrame() {
  const { frames, index, img, caption, position, fullSize, dialog } = viewerState;
  const frame = frames[index];
  img.src = frame.url;
  img.alt = frame.alt || frame.caption;
  caption.textContent = frame.caption;
  position.textContent = `${index + 1} of ${frames.length}`;
  position.setAttribute('aria-label', `Screen ${index + 1} of ${frames.length}`);
  fullSize.href = frame.url;
  dialog.querySelectorAll('[data-step]').forEach((button) => {
    button.hidden = frames.length < 2;
  });
}

function move(amount) {
  const { frames } = viewerState;
  if (frames.length < 2) return;
  viewerState.index = (viewerState.index + amount + frames.length) % frames.length;
  renderFrame();
}

function openViewer(frames, index, opener) {
  const dialog = ensureViewer();
  if (!dialog) return false;

  viewerState.frames = frames;
  viewerState.index = index;
  viewerState.opener = opener;
  if (!dialog.open) dialog.showModal();
  renderFrame();
  return true;
}

function canIntercept(event) {
  return !event.defaultPrevented
    && (event.button == null || event.button === 0)
    && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function toolFrames(root) {
  const doc = root.nodeType === 9 ? root : root.ownerDocument || document;
  const script = root.querySelector?.('script#tool-gallery[type="application/json"]')
    || doc.querySelector('script#tool-gallery[type="application/json"]');
  if (!script) return [];

  try {
    const data = JSON.parse(script.textContent || '[]');
    if (!Array.isArray(data)) return [];
    return data.flatMap((item) => {
      if (!item || typeof item.url !== 'string' || !item.url.trim()) return [];
      try {
        return [{
          url: new URL(item.url, doc.baseURI).href,
          caption: typeof item.caption === 'string' ? item.caption : '',
          alt: typeof item.alt === 'string' ? item.alt : '',
        }];
      } catch {
        return [];
      }
    });
  } catch {
    return [];
  }
}

function wireToolScreens(root, frames) {
  if (!frames.length) return;
  root.querySelectorAll('a[data-tool-screen][href]').forEach((link) => {
    if (wiredLinks.has(link)) return;
    const index = frames.findIndex((frame) => frame.url === link.href);
    if (index < 0) return;

    wiredLinks.add(link);
    link.addEventListener('click', (event) => {
      if (!canIntercept(event)) return;
      const currentIndex = frames.findIndex((frame) => frame.url === link.href);
      if (currentIndex < 0) return;
      if (openViewer(frames, currentIndex, link)) event.preventDefault();
    });
  });
}

function wireGalleries(root) {
  root.querySelectorAll('.gallery').forEach((list) => {
    const links = [...list.querySelectorAll('a[href]')].filter((link) => !wiredLinks.has(link));
    if (!links.length) return;
    links.forEach((link) => wiredLinks.add(link));

    const frames = links.map((link) => ({
      url: link.href,
      caption: link.dataset.caption || link.querySelector('.gallery-cap')?.textContent?.trim() || '',
      alt: link.querySelector('img')?.alt || '',
    }));

    links.forEach((link, index) => link.addEventListener('click', (event) => {
      if (!canIntercept(event)) return;
      if (openViewer(frames, index, link)) event.preventDefault();
    }));
  });
}

export function initGalleries(root = document) {
  const frames = toolFrames(root);
  wireToolScreens(root, frames);
  wireGalleries(root);
}
