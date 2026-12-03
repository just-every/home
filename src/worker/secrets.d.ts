// Secrets live outside wrangler.toml (`wrangler secret put` in production,
// .dev.vars locally), so `npm run cf-typegen` cannot see them.
interface CloudflareEnv {
  /** Without it, POST /api/match answers 503 not_configured. */
  ANTHROPIC_API_KEY?: string;
  /**
   * The waitlist's invite codes, separated by commas or new lines (compared
   * trimmed, ignoring case). Without it, no typed code is recognised.
   */
  WAITLIST_INVITE_CODES?: string;
}
