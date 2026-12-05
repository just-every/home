# CLAUDE.md

Guidance for agents working in this repository. `README.md` describes how the
site is built, served and kept current; read it first.

## In one paragraph

justevery.com is a static site (`site/`, synced from the harness site project
with `npm run site:sync`, never edited here) plus this repository's own files
(`public/`) and the homepage A/B test's arm pages (`variations/`, brought in
with `npm run ab:sync`, never edited here), assembled into `dist/` by
`npm run build:cloudflare` (`scripts/site/`). Cloudflare serves `dist/` as
static assets; the Worker (`src/worker/`, services in `src/server/`) answers
`/api/*` and `/` (the visitor's arm of the A/B test, `src/ab/arms.json`). The seed
data in `src/data/` feeds the listings, the brand manifest, the match
catalogue and the seed sync.

## Before committing

```bash
npm run lint
npm run type-check
npm test
npm run build:cloudflare
```

Commit only when all four pass. Use conventional commits (`feat:`, `fix:`,
`chore:`; `commitlint.config.js`).

## Rules

- Change a page in the harness site project, then `npm run site:sync`; an
  edit inside `site/` is lost at the next sync.
- A file a page points at must exist in `dist/`: the build fails otherwise.
- Never commit video files outside Git LFS; reels are served from R2.
- A Worker asset file is limited to 25 MiB; the build leaves video out of
  `dist/`.
- `wrangler.toml` changes need `npm run cf-typegen`; secrets are declared in
  `src/worker/secrets.d.ts`.
- Use `wrangler tail` and the Cloudflare dashboard to debug production.
