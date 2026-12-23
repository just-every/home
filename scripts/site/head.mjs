// What every page of justevery.com carries that the synced pages leave out: its canonical address, robots
// directive, share cards (Open Graph and X, with an image and its alt text), structured data (structured.mjs),
// early-fetch hints (preload.mjs), the usage log script and the A/B test's script (public/js/ab.js; on the
// homepage's arms also the arm's name, <meta name="ab-arm">, and the way to a tool's film, films.mjs). An arm's page (/h/<id>/) is also served at / by the
// Worker, so its head is control's: canonical /, the same robots directive, share tags and structured data
// (scripts/site/arms.mjs checks it tag by tag). At /h/<id>/ itself the X-Robots-Tag: noindex header (headers.mjs)
// keeps it out of search, the stricter directive winning; the Worker drops that header at /. Also points the pages'
// absolute justevery.com file addresses (seed marks, screens, reel posters) at the same deployment, so a preview
// serves its own.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { toFilm } from './films.mjs';
import { ARM_PAGES, CONTROL, DIST, ORIGIN, PUBLIC, UNLISTED } from './paths.mjs';
import { deferScene, preloads } from './preload.mjs';
import { structuredData } from './structured.mjs';

/** The site's share card: the homepage's desks (public/og/justevery.png). */
export const SITE_IMAGE = {
  path: '/og/justevery.png',
  width: 1200,
  height: 630,
  alt: 'JustEvery: a long room of desks in blue ink, and your desk at the front with one page waiting for your say',
};
const TEXT = /\.(html|js|json|css)$/;
const OWN_FILES = /https:\/\/justevery\.com\/(seeds|video|img)\//g;

const ENTITIES = { amp: '&', quot: '"', '#39': "'", lt: '<', gt: '>', nbsp: ' ' };
const decode = text =>
  text.replace(/&(#x?[0-9a-f]+|[a-z0-9#]+);/gi, (whole, name) => {
    if (ENTITIES[name]) return ENTITIES[name];
    if (/^#x/i.test(name)) return String.fromCodePoint(parseInt(name.slice(2), 16));
    if (name.startsWith('#')) return String.fromCodePoint(Number(name.slice(1)));
    return whole;
  });
const attr = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** The A/B test's arm a page is, or null: control is the homepage, every other arm its /h/<id>/ page. */
export function armOf(page) {
  if (page === '') return CONTROL;
  const match = page.match(new RegExp(`^${ARM_PAGES}/([^/]+)/$`));
  return match ? match[1] : null;
}

export function localiseFiles(files) {
  let changed = 0;
  for (const file of files.filter(name => TEXT.test(name))) {
    const path = join(DIST, file);
    const text = readFileSync(path, 'utf8');
    const next = text.replace(OWN_FILES, '/$1/');
    if (next !== text) {
      writeFileSync(path, next);
      changed += 1;
    }
  }
  return changed;
}

/** A tool page's share image: its reel poster, its home screen, its first gallery screen, else the site's. */
function toolImage(slug) {
  const first = existsSync(join(PUBLIC, `seeds/${slug}/gallery`))
    ? readdirSync(join(PUBLIC, `seeds/${slug}/gallery`)).filter(name => name.endsWith('.webp')).sort()[0]
    : null;
  const candidates = [
    [`/video/${slug}-poster.webp`, 1280, 720],
    [`/seeds/${slug}/home.webp`, 1280, 720],
    ...(first ? [[`/seeds/${slug}/gallery/${first}`, 1600, 1000]] : []),
  ];
  for (const [path, width, height] of candidates) {
    if (existsSync(join(PUBLIC, path))) return { path, width, height };
  }
  return SITE_IMAGE;
}

const textOf = html => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

function headTags(page, html, tool, listing, films) {
  const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '').replace(
    / \| JustEvery$/,
    ''
  );
  const description = decode(
    html.match(/<meta name="description" content="([^"]*)">/)?.[1] ?? ''
  );
  if (!title) throw new Error(`${page || '/'} has no <title>`);
  const h1 = html.match(/<h1[\s>][\s\S]*?<\/h1>/)?.[0];
  const heading = h1 ? textOf(h1).replace(/\.$/, '') : title;
  const arm = armOf(page);
  const meta = { title, description, heading, url: `${ORIGIN}/${arm ? '' : page}` };
  const image = tool ? toolImage(tool.slug) : SITE_IMAGE;
  const imageAlt = tool ? `${tool.name}, one of JustEvery's open-source tools` : SITE_IMAGE.alt;
  const tags = [
    arm && toFilm(films),
    `<link rel="canonical" href="${meta.url}">`,
    '<link rel="apple-touch-icon" href="/img/favicon-192x192.png">',
    `<meta name="robots" content="${UNLISTED.has(page) ? 'noindex' : 'index,follow,max-image-preview:large'}">`,
    arm && `<meta name="ab-arm" content="${attr(arm)}">`,
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="JustEvery">',
    `<meta property="og:title" content="${attr(title)}">`,
    description && `<meta property="og:description" content="${attr(description)}">`,
    `<meta property="og:url" content="${meta.url}">`,
    `<meta property="og:image" content="${ORIGIN}${image.path}">`,
    `<meta property="og:image:width" content="${image.width}">`,
    `<meta property="og:image:height" content="${image.height}">`,
    `<meta property="og:image:alt" content="${attr(imageAlt)}">`,
    '<meta name="twitter:card" content="summary_large_image">',
    `<meta name="twitter:title" content="${attr(title)}">`,
    description && `<meta name="twitter:description" content="${attr(description)}">`,
    `<meta name="twitter:image" content="${ORIGIN}${image.path}">`,
    `<meta name="twitter:image:alt" content="${attr(imageAlt)}">`,
  ];
  const data = structuredData(arm ? '' : page, html, meta, tool, listing, image);
  if (data) {
    tags.push(
      `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`
    );
  }
  return tags.filter(Boolean).join('\n');
}

function insertBefore(html, marker, text, page) {
  const at = html.lastIndexOf(marker);
  if (at < 0) throw new Error(`${page || '/'} has no ${marker}`);
  return `${html.slice(0, at)}${text}\n${html.slice(at)}`;
}

/** Adds the head tags, the usage script and the A/B test's script to every page. */
export function decoratePages(pages, tools, listings, films) {
  const toolBySlug = new Map(tools.map(tool => [`${tool.slug}/`, tool]));
  const listingBySlug = new Map(listings.map(listing => [listing.slug, listing]));
  if (!existsSync(join(PUBLIC, SITE_IMAGE.path))) {
    throw new Error(`The share image ${SITE_IMAGE.path} is missing from public/`);
  }
  for (const page of pages) {
    const path = join(DIST, page, 'index.html');
    const tool = toolBySlug.get(page);
    let html = readFileSync(path, 'utf8');
    const tags = [headTags(page, html, tool, tool && listingBySlug.get(tool.slug), films), ...preloads(html, page)].join('\n');
    html = deferScene(html, page);
    html = insertBefore(html, '</head>', `<!-- justevery.com (scripts/site/head.mjs) -->\n${tags}`, page);
    html = insertBefore(
      html,
      '</body>',
      '<script type="module" src="/js/usage.js"></script>\n<script type="module" src="/js/ab.js"></script>',
      page
    );
    writeFileSync(path, html);
  }
}
