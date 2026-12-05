/**
 * The A/B test's counts (migration 0007; report: npm run ab:report): one row
 * per UTC day, arm and measure, holding how many times it happened. Nothing
 * else is kept: no visitor, page view, address or user agent.
 *
 * The experiment: assigned (a browser given the arm at random), view, hero
 * (a view used the hero's control), cta (a view clicked a way to the
 * waitlist), depth:NN (a view's deepest section was the page's NNth, from
 * 00) and signup (a new address on the waitlist). Kept out of it: forced (a
 * browser locked to the arm by ?v=, once each time its lock is set or moved)
 * and forced_signup (a new address that joined from a locked browser). Each
 * write is one row.
 */
export type Measure =
  | 'assigned'
  | 'forced'
  | 'view'
  | 'hero'
  | 'cta'
  | 'signup'
  | 'forced_signup'
  | `depth:${string}`;

export async function count(
  db: D1Database,
  arm: string,
  measure: Measure
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO ab_counts (day, arm, measure, n)
       VALUES (strftime('%Y-%m-%d', 'now'), ?1, ?2, 1)
       ON CONFLICT (day, arm, measure) DO UPDATE SET n = n + 1`
    )
    .bind(arm, measure)
    .run();
}

/**
 * Counts after the response, never failing it: a visitor is served (or on
 * the waitlist) whether or not the count is written.
 */
export function countLater(
  ctx: ExecutionContext,
  what: string,
  counting: () => Promise<void>
): void {
  ctx.waitUntil(
    counting().catch(error => console.error(`A/B ${what} not counted`, error))
  );
}
