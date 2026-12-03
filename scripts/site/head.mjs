// What every page of justevery.com carries that the synced pages leave out:
// its canonical address, share cards (Open Graph, X), structured data
// (schema.org, as the old site published it) and the usage log script.
// Also points the pages' absolute justevery.com file addresses (seed marks,
// screens, reel posters) at the same deployment, so a preview serves its own.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST, ORIGIN, PUBLIC } from './paths.mjs';

/** The site's share card: the homepage's desks (public/og/justevery.png). */
export const SITE_IMAGE = { path: '/og/justevery.png', width: 1200, height: 630 };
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

function toolImage(slug) {
  for (const path of [`/video/${slug}-poster.webp`, `/seeds/${slug}/home.webp`]) {
    if (existsSync(join(PUBLIC, path))) return { path, width: 1280, height: 720 };
  }
  return SITE_IMAGE;
}

const organization = {
  '@type': 'Organization',
  '@id': `${ORIGIN}/#organization`,
  name: 'JustEvery',
  url: `${ORIGIN}/`,
  logo: `${ORIGIN}/img/favicon-512x512.png`,
  sameAs: ['https://github.com/just-every'],
};

function structuredData(page, meta, tool, listing, image) {
  if (page === '') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        organization,
        {
          '@type': 'WebSite',
          '@id': `${ORIGIN}/#website`,
          name: 'JustEvery',
          url: `${ORIGIN}/`,
          description: meta.description,
          publisher: { '@id': organization['@id'] },
        },
      ],
    };
  }
  if (!tool) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.name,
    description: meta.description,
    url: meta.url,
    image: `${ORIGIN}${image.path}`,
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: tool.category,
    softwareVersion: listing.version,
    license: 'https://opensource.org/licenses/MIT',
    codeRepository: tool.repoUrl,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher: { '@id': organization['@id'] },
    ...(tool.homepageUrl ? { sameAs: [tool.homepageUrl] } : {}),
  };
}

function headTags(page, html, tool, listing) {
  const title = decode(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '').replace(
    / \| JustEvery$/,
    ''
  );
  const description = decode(
    html.match(/<meta name="description" content="([^"]*)">/)?.[1] ?? ''
  );
  if (!title) throw new Error(`${page || '/'} has no <title>`);
  const meta = { title, description, url: `${ORIGIN}/${page}` };
  const image = tool ? toolImage(tool.slug) : SITE_IMAGE;
  const tags = [
    `<link rel="canonical" href="${meta.url}">`,
    '<link rel="apple-touch-icon" href="/img/favicon-192x192.png">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="JustEvery">',
    '<meta property="og:locale" content="en_US">',
    `<meta property="og:title" content="${attr(title)}">`,
    description && `<meta property="og:description" content="${attr(description)}">`,
    `<meta property="og:url" content="${meta.url}">`,
    `<meta property="og:image" content="${ORIGIN}${image.path}">`,
    `<meta property="og:image:width" content="${image.width}">`,
    `<meta property="og:image:height" content="${image.height}">`,
    '<meta name="twitter:card" content="summary_large_image">',
  ];
  const data = structuredData(page, meta, tool, listing, image);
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

/** Adds the head tags and the usage script to every page that is not a stub. */
export function decoratePages(pages, stubs, tools, listings) {
  const toolBySlug = new Map(tools.map(tool => [`${tool.slug}/`, tool]));
  const listingBySlug = new Map(listings.map(listing => [listing.slug, listing]));
  if (!existsSync(join(PUBLIC, SITE_IMAGE.path))) {
    throw new Error(`The share image ${SITE_IMAGE.path} is missing from public/`);
  }
  for (const page of pages) {
    if (stubs.has(page)) continue;
    const path = join(DIST, page, 'index.html');
    const tool = toolBySlug.get(page);
    let html = readFileSync(path, 'utf8');
    const tags = headTags(page, html, tool, tool && listingBySlug.get(tool.slug));
    html = insertBefore(html, '</head>', `<!-- justevery.com (scripts/site/head.mjs) -->\n${tags}`, page);
    html = insertBefore(html, '</body>', '<script type="module" src="/js/usage.js"></script>', page);
    writeFileSync(path, html);
  }
}
