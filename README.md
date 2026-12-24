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
  redirects and the 404 page never run code. Only `/api/*` and `/` reach the
  Worker, `src/worker/index.ts`, which routes to `src/worker/routes/` and the
  services in `src/server/`.

## The homepage A/B test

Each new visitor to `/` is given one of the homepages in `src/ab/arms.json`
(`weights`) at random by weight (`control`, the desk scene in
`site/index.html`, and the twelve variations), served at `/` itself and kept
for 90 days in the `je_arm` cookie, which holds only the arm id. A stored arm
sticks whatever its weight: weight decides new assignments only, so an arm set
to 0 gets no new visitors and keeps the ones it has. `/` is
`Cache-Control: private, no-store`.

One rule keeps the counts clean: a cookie is set only with its count, one
`assigned` for each plain `je_arm=<id>` and one `forced` for each
`je_arm=f.<id>`, and no count is ever taken back. A plain cookie may become
`f.` (the browser leaves the experiment and its `assigned` stays); an `f.`
cookie never becomes plain. A cookie is set only on a GET whose count is
admitted (prefetch and prerender included); a HEAD, or a visit over the
assignment rate limit (10 cookies a minute per address), gets the page and
keeps whatever cookie it had (one with none is assigned on its next visit).
An unknown or malformed value is no cookie.

`/?v=<id>` (a known arm; an unknown id is ignored) locks the browser to that
arm: it is stored `je_arm=f.<id>` for 90 days whatever it held before (no
cookie, a plain one, or another arm's `f.`), and from then on every visit to
`/`, in any tab, with or without `?v=`, shows that arm. A later
`/?v=<other>` moves the lock. A locked browser is outside the experiment:
the Worker reads the cookie, so all it does counts only as `forced` and
`forced_signup`, and its sign-ups are stored with `ab_forced = 1`. A
`?v=` visit that sets no cookie (cookies blocked, or over the rate limit:
opening more than ten of these links in a minute from one address does it)
shows the arm for that page only and is judged by whatever cookie the browser
already holds. Use these links to land an ad or a campaign on one homepage;
`utm_*`, `gclid`, `gbraid` and `wbraid` added to them still reach the
waitlist row:

- https://justevery.com/?v=control
- https://justevery.com/?v=night-shift
- https://justevery.com/?v=your-name
- https://justevery.com/?v=powers-of-ten
- https://justevery.com/?v=the-fold
- https://justevery.com/?v=stop-paying-rent
- https://justevery.com/?v=quiet-room
- https://justevery.com/?v=hand-it-over
- https://justevery.com/?v=one-take
- https://justevery.com/?v=rain-room
- https://justevery.com/?v=blank-week
- https://justevery.com/?v=one-yes
- https://justevery.com/?v=draws-itself

Crawlers and link previewers (named crawlers and tools, never a phone model
such as CUBOT) are served like anyone else, an arm at random, but get no
cookie and are never counted. Every arm's finished head is control's (title,
description, canonical `/`, robots, every Open Graph and X tag, structured
data): the build checks it tag by tag and fails on any difference or repeat.
At `/` the Worker drops the asset layer's `X-Robots-Tag`, validators and cache
status; `/h/<id>/` stays `noindex` by header.

- `npm run ab:sync` brings the variations in from the design folder
  (`AB_SOURCE`, default the harness site project's `lab/round9/`) as
  `variations/<id>/`, served at `/h/<id>/`: their own addresses made absolute
  (import maps too), control's head tags, and the site's three.js in place of
  a copy at the same revision. Run it whenever the pages change. The build
  checks every arm has its page, and writes `src/ab/sections.json` from the
  pages' `data-ab-section` marks.
- `public/js/ab.js`, on every page: on the homepage, once it is visible, one
  page view; the first use of the hero control (`data-ab-hero`: a click or
  tap, typing or choosing in it, Enter or Space on it, or a mouse or pen drag
  of 12px from it; a touch scroll never counts); the first click on a way to
  the waitlist (`data-ab-cta`); and once, as late as the browser allows, the
  deepest section reached (Chrome holds it with `fetchLater` and sends it when
  the page is left or closed or after a minute hidden; other browsers send it
  the first time the page is hidden). At most four counts per view. It keeps
  the landing address's `utm_*`, `gclid`, `gbraid` and `wbraid` in
  sessionStorage and adds them to a waitlist sign-up.
- D1 keeps counts only (`ab_counts`: day, arm, measure, count; one row write
  per count), and each waitlist row its arm, forced flag and ad parameters
  (migration 0007). Counting never fails a page or a sign-up: it happens after
  the answer; an ad parameter that is not text is dropped and a long one cut.
- `npm run ab:report [-- --remote] [-- --json]` prints, over all days and per
  arm, visitors, views, hero and call-to-action rates, how far down views got,
  sign-ups and the sign-up rate with its interval, and the forced visitors and
  sign-ups apart. There is no verdict until every active arm has
  `plan.visitorsPerArm` visitors (`src/ab/arms.json`, default 4400: enough to
  tell 3.0% from 4.5%, with 80% power, two-sided, Bonferroni-corrected over
  twelve arms); until then the verdict column reads "not yet: N of M
  visitors". The verdict is then judged once, on the counts up to the day the
  plan was reached, and intervals are printed at the test's corrected level.
  The best-looking arm's lift is biased upward: re-test it against control
  before trusting its size. `-- --days 14` adds a table of each day's
  activity.

### Going live

1. Run the migrations on production first: `npm run db:migrate:remote`
   (0006, the waitlist, and 0007, the A/B counts and the waitlist's new
   columns).
2. Set the waitlist's invite codes: `npx wrangler secret put
WAITLIST_INVITE_CODES` (comma separated; the command replaces the whole
   list, so type every code that should keep working). The talk page
   `/aie-sydney/` (unlisted: noindex, not in the sitemap, `UNLISTED` in
   `scripts/site/paths.mjs`) sends the code in its hidden field; without that
   code in the secret its sign-ups join the ordinary queue.
3. Then merge to `main`, which deploys.

With the merge before the migrations, every waitlist sign-up answers 500 until the migrations
run: the Worker writes columns that do not exist yet. The homepage itself
keeps working (its counts are written after the answer and only logged when
they fail).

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

## Comparison pages

`/compare/` and `/compare/<slug>/` are written by the build (`scripts/site/compare.mjs`) from
`scripts/site/compare-data.mjs`, not by the harness site project, so a sync keeps them. The data file says when
the other providers' prices were read: change prices and that date together. The same script writes `/llms.txt`.
The `public/<32 hex characters>.txt` file is the site's IndexNow key, which is public by design.

## The Cloudflare Workers page

`/cloudflare-workers/` and the "You can self-host" line on each tool's page are written by `scripts/site/cloudflare.mjs`.
Its list of Cloudflare services comes from each repository's own wrangler file. The build stops when a tool anyone can
run is missing from it.

## Tools to run yourself before they are in the plans

`scripts/site/run-now.mjs` lists the coming tools that already have a public release. The build says on their pages,
the directory, the suggestion page, the register and `/llms.txt` that anyone can run them with one command. Take a tool
out of the list when it moves to the released ones.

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
- `GET /api/desk/usage` — the usage log as counts, script errors included,
  for requests signed by the company's manager (`src/server/desk/service.ts`,
  which holds only the public half of the key). Anyone else gets 401.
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
`npm run db:migrate:remote` (before the A/B test's first deploy: see "Going
live" above).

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
