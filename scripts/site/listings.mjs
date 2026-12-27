// Keeps the tool pages current with the repository's listings
// (public/data/listings.json, which `npm run seeds:sync -- --apply` and
// `npm run listings` keep up to date, and CI checks): each tool's version on
// its page, its directory card and the change register, its mark, and the
// products it brings records in from, which the directory's search finds. What a
// sync cannot change by itself (a new tool, a tool released or withdrawn)
// stops the build with what to do, rather than publishing a stale site.
import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST, PUBLIC } from './paths.mjs';
import { SEARCH_WORDS } from './search-words.mjs';

const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function readListings() {
  return readJson(join(PUBLIC, 'data/listings.json')).listings;
}

/** The site's tools (site/data/tools.json, written by the site's own build). */
export function readSiteTools() {
  return readJson(join(DIST, 'data/tools.json'));
}

function compare(listings, tools) {
  const site = new Map(tools.map(tool => [tool.slug, tool]));
  const problems = [];
  for (const listing of listings) {
    const tool = site.get(listing.slug);
    if (!tool) {
      problems.push(`${listing.slug} is listed but has no page on the site`);
    } else if (tool.released !== (listing.status === 'released')) {
      problems.push(
        `${listing.slug} is ${listing.status} in the listings but ${tool.released ? 'released' : 'coming soon'} on the site`
      );
    }
  }
  const listed = new Set(listings.map(listing => listing.slug));
  for (const tool of tools) {
    if (!listed.has(tool.slug)) {
      problems.push(`${tool.slug} has a page on the site but no listing`);
    }
  }
  if (problems.length) {
    throw new Error(
      `The site and the listings disagree:\n- ${problems.join('\n- ')}\n` +
        'Regenerate the site from the current listings (its data/seeds.json and ' +
        'tool copy, then its build/build.mjs), then npm run site:sync.'
    );
  }
}

/** Replaces exactly one match of `pattern` in `file`, or throws. */
function replaceOnce(file, pattern, replacement, what) {
  const path = join(DIST, file);
  const html = readFileSync(path, 'utf8');
  const found = html.match(new RegExp(pattern.source, 'g'))?.length ?? 0;
  if (found !== 1) {
    throw new Error(`${file}: expected one ${what}, found ${found}`);
  }
  const next = html.replace(pattern, replacement);
  if (next !== html) writeFileSync(path, next);
  return next !== html;
}

function applyVersions(listings) {
  let changed = 0;
  for (const { slug, version, status } of listings) {
    const set = (file, pattern, what) =>
      (changed += replaceOnce(file, pattern, `$1${version}$2`, what) ? 1 : 0);
    const versionLine = /(<li>Version )v[^<]+(<\/li>)/;
    if (!version) {
      // An untagged tool shows no version; a page that shows one is stale.
      if (versionLine.test(readFileSync(join(DIST, slug, 'index.html'), 'utf8'))) {
        throw new Error(`${slug}/index.html shows a version, but ${slug} has no release tag`);
      }
      continue;
    }
    set(`${slug}/index.html`, versionLine, `version of ${slug}`);
    if (status !== 'released') continue;
    set(
      'tools/index.html',
      new RegExp(
        `(data-slug="${escape(slug)}"[^]*?<span class="tool-card-ver">)v[^<]+(</span>)`
      ),
      `directory card of ${slug}`
    );
    set(
      'register/index.html',
      new RegExp(
        `(href="\\.\\./${escape(slug)}/">[^<]*</a></th><td data-label="Version">)v[^<]+(</td>)`
      ),
      `register row of ${slug}`
    );
  }
  return changed;
}

/** The site's marks/<slug>.svg are the seeds' own marks, which the sync keeps. */
function applyMarks() {
  const marks = readdirSync(join(DIST, 'marks')).filter(name => name.endsWith('.svg'));
  let changed = 0;
  for (const name of marks) {
    const source = join(PUBLIC, 'seeds', name.slice(0, -4), 'mark.svg');
    if (!existsSync(source)) throw new Error(`No seed mark for marks/${name}`);
    const target = join(DIST, 'marks', name);
    if (!readFileSync(source).equals(readFileSync(target))) {
      cpSync(source, target);
      changed += 1;
    }
  }
  return { marks: marks.length, changed };
}

/** "SurveyMonkey" is also typed "survey monkey", and "Better Stack" "betterstack". */
function spellings(name) {
  const plain = name.replace(/[()]/g, ' ');
  return [
    plain,
    plain.replace(/([a-z])([A-Z])/g, '$1 $2'),
    ...(/^\S+ \S+$/.test(plain) ? [plain.replace(' ', '')] : []),
  ];
}

/**
 * The directory's search box asks for the tool a visitor uses now, so it also
 * finds a tool by the products it brings records in from and by what people call
 * its kind (search-words.mjs). Neither is shown there.
 */
function applySearchWords(listings) {
  const nameless = listings.filter(({ slug }) => !SEARCH_WORDS[slug]);
  if (nameless.length)
    throw new Error(`search-words.mjs has no words for ${nameless.map(l => l.slug)}`);
  const path = join(DIST, 'data/tools.js');
  const source = readFileSync(path, 'utf8');
  const found = source.match(/^export const TOOLS = (\[.*\]);$/m);
  if (!found) throw new Error('data/tools.js: expected one TOOLS list');
  const from = new Map(
    listings.map(({ slug, replaces, movesFrom }) => [
      slug,
      [...replaces, ...movesFrom].flatMap(spellings),
    ])
  );
  const tools = JSON.parse(found[1]).map(tool => ({
    ...tool,
    searchLine: [
      ...new Set([
        tool.searchLine,
        SEARCH_WORDS[tool.slug],
        ...(from.get(tool.slug) ?? []),
      ]),
    ]
      .filter(Boolean)
      .join(' '),
  }));
  writeFileSync(
    path,
    source.replace(found[0], () => `export const TOOLS = ${JSON.stringify(tools)};`)
  );
  return tools.length;
}

export function applyListings() {
  const listings = readListings();
  compare(listings, readSiteTools());
  const versions = applyVersions(listings);
  const marks = applyMarks();
  const searchable = applySearchWords(listings);
  return { tools: listings.length, versions, marks, searchable };
}
