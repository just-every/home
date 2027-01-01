#!/usr/bin/env node
/**
 * Builds dist/, the files Cloudflare serves at justevery.com (wrangler.toml
 * [assets]): the synced site (site/, from `npm run site:sync`) with the
 * repository's own files (public/) and the homepage A/B test's arm pages
 * (variations/, from `npm run ab:sync`, served at /h/<id>/), kept current with the listings, given
 * its head tags, redirects, headers, sitemap, robots.txt and 404 page, then
 * checked for missing files. `npm run build:cloudflare` runs it and then
 * bundles the Worker.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { checkArmHeads } from './arm-heads.mjs';
import { checkArms } from './arms.mjs';
import { assemble } from './assemble.mjs';
import { optimiseAssets } from './assets.mjs';
import { sayCautions } from './cautions.mjs';
import { checkReferences } from './check.mjs';
import { linkComparisons, writeComparisons, writeLlms } from './compare.mjs';
import { linkWorkers, writeWorkers } from './cloudflare.mjs';
import { captionFilms } from './films.mjs';
import { decoratePages, localiseFiles } from './head.mjs';
import { writeHeaders } from './headers.mjs';
import { applyListings, readListings, readSiteTools } from './listings.mjs';
import { writeNotFound } from './not-found.mjs';
import { DIST, filesUnder, pagePaths, readArms } from './paths.mjs';
import { sayPlainly } from './plain.mjs';
import { isStub, removeStubs, writeRoutes } from './routes.mjs';
import { markRunNow } from './run-now.mjs';
import { offerToday } from './today.mjs';
import { saySystems } from './windows.mjs';
import { sayThisYear } from './year.mjs';

const copied = assemble();
const fresh = applyListings();
const runNow = markRunNow(readSiteTools());
const plain = sayPlainly();
const cautions = sayCautions();
const comparisons = writeComparisons(readSiteTools());
const onWorkers = writeWorkers(readSiteTools());
const allPages = pagePaths(filesUnder(DIST));
const stubs = new Set(
  allPages.filter(page => isStub(readFileSync(join(DIST, page, 'index.html'), 'utf8')))
);
removeStubs(stubs);
const pages = allPages.filter(page => !stubs.has(page));
const compareLinks = linkComparisons(pages);
const workersLinks = linkWorkers(pages);
const films = captionFilms(pages, readSiteTools());
const today = offerToday(pages, readSiteTools());
const systems = saySystems(pages);
const arms = checkArms(pages);
const localised = localiseFiles(filesUnder(DIST));
const optimised = await optimiseAssets();
decoratePages(pages, readSiteTools(), readListings(), films);
const headTags = checkArmHeads(readArms());
writeNotFound();
const dated = sayThisYear(filesUnder(DIST));
writeLlms(pages, readSiteTools());
const routes = writeRoutes(pages);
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
    `dist/: ${files.length} files (${copied.site} from site/, ${copied.public} from public/, ${copied.variations} from variations/)`,
    `A/B test: ${arms.assigned} arms assigned (src/ab/arms.json), ${arms.marked} with section marks (src/ab/sections.json), every head control's (${headTags} tags)`,
    `pages: ${pages.length} (${stubs.size} moved-page stubs left out), 404.html, llms.txt`,
    `comparisons: ${comparisons} pages, linked from ${compareLinks} footers`,
    `on Cloudflare Workers: ${onWorkers} tools, linked from ${workersLinks} footers`,
    `films: ${films.length} tool pages, reached from the READMEs' /#vol-<slug>`,
    `listings: ${fresh.tools} tools, ${fresh.versions} versions updated, ${fresh.marks.changed} of ${fresh.marks.marks} marks updated`,
    `run it yourself: ${runNow} tools that are not in the plans yet`,
    `what it is, said first: on ${plain} tool pages`,
    `what to know before using it: on ${cautions} tool pages`,
    `run one today: said beside the waitlist on ${today} pages`,
    `systems the start command runs on: said on ${systems} pages`,
    `this year in the foot: on ${dated} pages`,
    `files pointed at this deployment: ${localised}`,
    `assets: ${optimised.css} stylesheets flattened and minified, ${optimised.js} scripts minified, ${optimised.removed} inlined files removed (${optimised.kept} kept for other pages), scene bundled`,
    `_redirects: ${routes.redirects} rules; sitemap.xml: ${routes.sitemap} pages`,
    'every referenced file is present',
  ].join('\n')
);
