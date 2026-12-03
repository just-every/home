#!/usr/bin/env node
/**
 * Builds dist/, the files Cloudflare serves at justevery.com (wrangler.toml
 * [assets]): the synced site (site/, from `npm run site:sync`) with the
 * repository's own files (public/), kept current with the listings, given
 * its head tags, redirects, headers, sitemap, robots.txt and 404 page, then
 * checked for missing files. `npm run build:cloudflare` runs it and then
 * bundles the Worker.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { assemble } from './assemble.mjs';
import { checkReferences } from './check.mjs';
import { decoratePages, localiseFiles } from './head.mjs';
import { writeHeaders } from './headers.mjs';
import { applyListings, readListings, readSiteTools } from './listings.mjs';
import { writeNotFound } from './not-found.mjs';
import { DIST, filesUnder, pagePaths } from './paths.mjs';
import { isStub, writeRoutes } from './routes.mjs';

const copied = assemble();
const fresh = applyListings();
const pages = pagePaths(filesUnder(DIST));
const stubs = new Set(
  pages.filter(page => isStub(readFileSync(join(DIST, page, 'index.html'), 'utf8')))
);
const localised = localiseFiles(filesUnder(DIST));
decoratePages(pages, stubs, readSiteTools(), readListings());
writeNotFound();
const routes = writeRoutes(pages, stubs);
writeHeaders();

const redirectSources = new Set(
  readFileSync(join(DIST, '_redirects'), 'utf8')
    .split('\n')
    .filter(line => line && !line.includes('*'))
    .map(line => line.split(' ')[0])
);
const files = filesUnder(DIST);
checkReferences(files, redirectSources);

console.log(
  [
    `dist/: ${files.length} files (${copied.site} from site/, ${copied.public} from public/)`,
    `pages: ${pages.length} (${stubs.size} moved-page stubs), 404.html`,
    `listings: ${fresh.tools} tools, ${fresh.versions} versions updated, ${fresh.marks.changed} of ${fresh.marks.marks} marks updated`,
    `files pointed at this deployment: ${localised}`,
    `_redirects: ${routes.redirects} rules; sitemap.xml: ${routes.sitemap} pages`,
    'every referenced file is present',
  ].join('\n')
);
