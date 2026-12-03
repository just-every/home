// Secrets live outside wrangler.toml (`wrangler secret put` in production,
// .dev.vars locally), so `npm run cf-typegen` cannot see them.
interface CloudflareEnv {
  /** Without it, POST /api/match answers 503 not_configured. */
  ANTHROPIC_API_KEY?: string;
}
