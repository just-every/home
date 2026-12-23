// Structured data (schema.org JSON-LD) for each page, from what the page and the site's data say.
// Organization and WebSite on the homepage; a software application on each tool page; a breadcrumb trail on
// pages that sit under a hub; the questions and answers of keys/questions/ as a FAQPage. Nothing is invented:
// no ratings, reviews or prices beyond what the pages say (the tools are MIT code, free to run).
import { ORIGIN } from './paths.mjs';

const ORGANIZATION_ID = `${ORIGIN}/#organization`;

const organization = {
  '@type': 'Organization',
  '@id': ORGANIZATION_ID,
  name: 'JustEvery',
  url: `${ORIGIN}/`,
  logo: `${ORIGIN}/img/favicon-512x512.png`,
  sameAs: ['https://github.com/just-every'],
};

// Every other page names the same publisher; a reference alone would point at a node that lives on another page.
const publisher = { '@type': 'Organization', '@id': ORGANIZATION_ID, name: 'JustEvery', url: `${ORIGIN}/` };

const HUBS = {
  'how-it-works': { name: 'How it works', path: 'how-it-works/' },
  tools: { name: 'Tools', path: 'tools/' },
  keys: { name: 'Keys and data', path: 'keys/' },
  compare: { name: 'Compare', path: 'compare/' },
};

const home = { name: 'JustEvery', path: '' };

/** The trail of a page: its hub (if it sits under one), then the page. Null for pages with no hierarchy. */
export function trail(page, name, tool) {
  if (tool) return [home, HUBS.tools, { name: tool.name, path: page }];
  const hub = HUBS[page.split('/')[0]];
  if (!hub || page === hub.path) return null;
  return [home, hub, { name, path: page }];
}

function breadcrumbs(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${ORIGIN}/${item.path}`,
    })),
  };
}

function application(tool, listing, meta, image) {
  return {
    '@type': 'WebApplication',
    name: tool.name,
    description: meta.description,
    url: meta.url,
    image: `${ORIGIN}${image.path}`,
    applicationCategory: 'BusinessApplication',
    applicationSubCategory: tool.category,
    operatingSystem: 'Any',
    ...(listing?.version ? { softwareVersion: listing.version } : {}),
    license: 'https://opensource.org/licenses/MIT',
    codeRepository: tool.repoUrl,
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    publisher,
    ...(tool.homepageUrl ? { sameAs: [tool.homepageUrl] } : {}),
  };
}

const text = html =>
  html
    .replace(/<\/(?:p|li|div|ul|ol|h\d)>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

/** The questions and answers of keys/questions/, from its table rows. */
function questions(html) {
  const rows = [...html.matchAll(/<tr id="q-\d+">\s*<th scope="row">([\s\S]*?)<\/th>\s*<td class="a">([\s\S]*?)<\/td>\s*<\/tr>/g)];
  if (!rows.length) throw new Error('keys/questions/: no question rows found for its FAQPage');
  return {
    '@type': 'FAQPage',
    mainEntity: rows.map(([, q, a]) => {
      const name = text(q.match(/<span>([\s\S]*?)<\/span>\s*<\/span>\s*$/)?.[1] ?? '');
      if (!name) throw new Error('keys/questions/: a question has no text');
      return { '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text: text(a) } };
    }),
  };
}

/**
 * The page's JSON-LD graph, or null. `meta` carries title, description, url and the h1 text; `tool` and `listing`
 * are set on tool pages.
 */
export function structuredData(page, html, meta, tool, listing, image) {
  const nodes = [];
  if (page === '') {
    nodes.push(organization, {
      '@type': 'WebSite',
      '@id': `${ORIGIN}/#website`,
      name: 'JustEvery',
      url: `${ORIGIN}/`,
      description: meta.description,
      publisher: { '@id': ORGANIZATION_ID },
    });
  }
  if (tool) nodes.push(application(tool, listing, meta, image));
  const items = trail(page, meta.heading, tool);
  if (items) nodes.push(breadcrumbs(items));
  if (page === 'keys/questions/') nodes.push(questions(html));
  return nodes.length ? { '@context': 'https://schema.org', '@graph': nodes } : null;
}
