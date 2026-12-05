// The site's first-party usage log (POST /api/events; report: npm run usage).
// One record per page view, one per click that leaves for a tool (its code on
// GitHub, its demo or site) and one per copied command. A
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
const tool = () => document.body.dataset.tool;

document.addEventListener('click', e => {
  const link = e.target.closest?.('a[href]');
  if (link) {
    const repo = REPO.exec(link.href)?.[1];
    if (repo) return event('github_click', repo);
    const site = RUN_SITE.exec(link.href)?.[1];
    if (site) return event('run_site_click', site.replace(/^run-/, ''));
  }
  if (e.target.closest?.('[data-copy]')) event('command_copied', tool());
});

