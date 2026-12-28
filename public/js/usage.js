// The site's first-party usage log (POST /api/events; report: npm run usage).
// One record per page view, one per click that leaves for a tool (its code on
// GitHub, its demo or site), one per click to the plan request form, one per
// copied command, one per page view that used a search box and one per error in the
// site's own scripts (its type, file, line and column; never its message). A
// page view is a random id minted here: no cookie, nothing else about the
// visitor. Added to every page by scripts/site/head.mjs. Measurement never
// gets in the visitor's way: every failure is dropped.
const viewId = crypto.randomUUID();
const clip = (value, max) => (value ? value.slice(0, max) : null);

function beacon(body) {
  try {
    fetch('/api/events', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ view_id: viewId, ...body }),
      // Survives the navigation a GitHub or demo click starts.
      keepalive: true,
      credentials: 'omit',
    }).catch(() => {});
  } catch {
    // dropped
  }
}

const event = (name, detail) =>
  beacon({ kind: 'event', name, detail: clip(detail ?? null, 120) });

const params = new URLSearchParams(location.search);
beacon({
  kind: 'view',
  path: clip(location.pathname + location.hash, 200),
  utm_source: clip(params.get('utm_source'), 100),
  utm_campaign: clip(params.get('utm_campaign'), 100),
  utm_content: clip(params.get('utm_content'), 100),
});

const REPO = /^https:\/\/github\.com\/just-every\/([^/?#]+)/i;
const RUN_SITE = /^https:\/\/(?:demo\.)?(run-[a-z]+|happytohelp)\.com\//i;
const PLAN_REQUEST = /^https:\/\/pencil-[a-z0-9.-]+\/f\/plan-request(?:[?#]|$)/i;
const tool = () => document.body.dataset.tool;

document.addEventListener('click', e => {
  const link = e.target.closest?.('a[href]');
  if (link) {
    const repo = REPO.exec(link.href)?.[1];
    if (repo) return event('github_click', repo);
    const site = RUN_SITE.exec(link.href)?.[1];
    if (site) return event('run_site_click', site.replace(/^run-/, ''));
    if (PLAN_REQUEST.test(link.href)) return event('plan_request_click');
  }
  // Counted once the button says "Copied": where the browser refuses, it only selects the command.
  const button = e.target.closest?.('[data-copy]');
  if (!button) return;
  const seen = new MutationObserver(() => {
    seen.disconnect();
    if (button.textContent === 'Copied') event('command_copied', tool());
  });
  seen.observe(button, { childList: true });
  setTimeout(() => seen.disconnect(), 5000);
});

// Count a manual copy only when it contains the whole command.
document.addEventListener('copy', () => {
  const selection = getSelection();
  const anchor = selection?.anchorNode;
  const element = anchor instanceof Element ? anchor : anchor?.parentElement;
  const code = element?.closest('.cmd')?.querySelector('code');
  if (code && selection.toString().trim() === code.textContent.trim()) event('command_copied', tool());
});

// That a search box was used, once a page view; never what was typed.
let searched = false;
document.addEventListener('input', e => {
  if (searched || !e.target.matches?.('input[type="search"]')) return;
  searched = true;
  event('search');
});


// Errors in our own files only: a browser extension's are not ours to fix.
let errorsSent = 0;
function scriptError(error) {
  if (errorsSent >= 3 || !(error instanceof Error)) return;
  const frame = String(error.stack)
    .split('\n')
    .find(line => /^\s*at\s|@/.test(line) && /:\d+:\d+\)?$/.test(line.trim()));
  const [, address, line, column] =
    /(https?:\/\/[^\s()]+?):(\d+):(\d+)\)?$/.exec(frame?.trim() ?? '') ?? [];
  if (!address || !address.startsWith(`${location.origin}/`)) return;
  errorsSent += 1;
  const type = /^[A-Za-z]{1,40}$/.test(error.name) ? error.name : 'Error';
  event('script_error', `${type} ${new URL(address).pathname}:${line}:${column}`);
}
addEventListener('error', e => scriptError(e.error));
addEventListener('unhandledrejection', e => scriptError(e.reason));
