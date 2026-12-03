# justevery.com

The JustEvery site: a static site (the homepage's desk scene, a page per tool,
the tool directory and the hand-built pages) served by a Cloudflare Worker
whose only code is the site's API: tool matching, suggestions, contact
messages, the waitlist, the usage log and the token count. D1 stores what the
API keeps; R2 (`assets.justevery.com`) serves the product reels.

## How it fits together

- `site/` is the static site exactly as built in the harness site project
  (`final/`). It is never edited here: `npm run site:sync` replaces it whole
  (source directory: `SITE_SOURCE`, defaulting to that project's `final/`).
- `public/` holds this repository's own files: each seed's marks, galleries
  and homepage stills (`public/seeds/`), reel posters (`public/video/`), icons,
  `brand.json`, `data/listings.json`, the share image (`og/`) and the usage
  script (`js/usage.js`).
- `npm run build:cloudflare` writes `dist/` (`scripts/site/build.mjs`): site/
  plus public/, each tool's version and mark brought up to date from
  `public/data/listings.json`, head tags (canonical, Open Graph, schema.org,
  usage script), `_redirects` (old addresses), `_headers` (security headers),
  `sitemap.xml`, `robots.txt` and `404.html`; then it checks that every file a
  page points at is present, and bundles the Worker (dry run).
- Cloudflare serves `dist/` directly (`wrangler.toml` `[assets]`): pages,
  redirects and the 404 page never run code. Only `/api/*` reaches the Worker,
  `src/worker/index.ts`, which routes to `src/worker/routes/` and the services
  in `src/server/`.

## Run it

```bash
npm ci
npm run preview -- --port 4790   # build, local D1 migrations, wrangler dev
```

`POST /api/match` needs `ANTHROPIC_API_KEY` in `.dev.vars` (copy
`.dev.vars.example`); without it the match answers 503 and the directory's
instant search still works. The pages skip `/api/tokens` on localhost.

## Checks

```bash
npm run lint
npm run type-check
npm test                  # the API through the Worker, and the old addresses
npm run build:cloudflare
```

## Keeping the site current

A seed sync (`npm run seeds:sync -- --apply`, then `npm run listings`) updates
`public/data/listings.json` and the seeds' marks; the next build carries each
tool's version and mark into its page, the directory and the change register.
When a tool is added, released or withdrawn, the build stops and says so: the
site has to be regenerated in the harness site project (its `data/seeds.json`
and tool copy, then `build/build.mjs`) and synced with `npm run site:sync`.
Colours, headlines and the "alternative to" lists are part of the site's own
data and change only that way.

## Scripts

- `npm run seeds:sync` — reports and imports what the seed teams changed
  (`scripts/seeds-sync/README.md`).
- `scripts/gallery-ingest.mjs` — imports product screenshots into
  `public/seeds/<slug>/gallery/`.
- `scripts/update-reels.mjs` — re-encodes the newest product reels into
  `public/video/<slug>-720.mp4` and a poster.
- `npm run suggestions [-- --remote]` — recent suggestions, contact messages
  and unmatched searches.
- `npm run waitlist [-- --remote]` — the waitlist in queue order: invite-code
  holders (the front of the queue) first, then by when each address joined.
- `npm run usage [-- --remote] [-- --days 7]` — page views, the share with an
  event, and each event's counts and top details.
- `npm run tokens:publish` — measures the tokens spent building the products
  and stores the footer's count (`scripts/token-count/README.md`).

## Deploy

A push to `main` runs `.github/workflows/deploy-production.yml`: when the
pushed commit changes `public/video/` it uploads the reels to R2, then it runs
`npm run build:cloudflare`, deploys the Worker and `dist/` to `justevery.com`
and purges the zone cache. Pull requests run `.github/workflows/verify.yml`
(lint, type-check, tests, brand and listings checks, the build). Reels are Git
LFS files; `.husky/pre-push` runs `git lfs pre-push`. Production secrets:
`npx wrangler secret put ANTHROPIC_API_KEY` and
`npx wrangler secret put WAITLIST_INVITE_CODES` (the waitlist's invite codes,
comma separated; without it no code is recognised); D1 migrations:
`npm run db:migrate:remote`.

## Public manifests

- `npm run brand` writes `/brand.json` from the site's metadata
  (`src/content/meta.ts`) and real public assets. It follows
  `/brand.schema.json` (`brand/v1`); asset hashes use actual bytes, and `look`
  hashes sorted unique `path\0sha256\n` records for the logos, hero and OG
  image.
- `npm run brand:rer` explicitly refreshes the committed
  `src/data/rer-cli.generated.json` from RER's live brand manifest. Invalid or
  unavailable input fails without replacing the snapshot.
- `npm run listings` writes `/data/listings.json` from the released,
  coming-soon and page-content modules in `src/data/`. A content change
  advances `generatedAt`; running it again without changes preserves it.
- `npm run brand -- --check` and `npm run listings -- --check` fail on stale
  generated content. Branch verification runs both without network refreshes.
- Retired and hidden slugs live in `src/data/hidden-seeds.json`. They are
  absent from public data and assets; sync and gallery ingestion also exclude
  them.
