/**
 * The site's first-party usage log: the names shared by the page (beacons,
 * src/lib/usage-client.ts), /api/events (storage in D1, migration 0005) and
 * `npm run usage` (the report).
 */

/**
 * The events recorded. Two belong to the hero: `hero_pick` is a pick in its
 * rented-tool picker and `hero_cta` a click on its "Switch to <Seed>" button
 * or one of its seed rows. `search` is a first use of a search box in a page
 * view, never what was typed. `plan_request_click` opens the plan request form.
 * `script_error` is an error in one of the site's own
 * scripts: its type, file, line and column, never its message.
 */
export const USAGE_EVENTS = [
  'search',
  'product_opened',
  'reel_played',
  'github_click',
  'run_site_click',
  'command_copied',
  'plan_request_click',
  'hero_pick',
  'hero_cta',
  'script_error',
] as const;

export type UsageEventName = (typeof USAGE_EVENTS)[number];

/**
 * Counted by the Worker itself when a form's row is saved, so a page cannot
 * send them: a message, a suggestion and a new address on the waitlist. Only
 * that it happened, never what was typed or who typed it.
 */
export type FormEventName =
  | 'contact_sent'
  | 'suggestion_sent'
  | 'waitlist_joined';

/**
 * Counted by the Worker when it turns a form or the Ask box away: which one
 * and the error code (`waitlist unavailable`), never what was typed.
 */
export const FORM_FAILED = 'form_failed';
export type FormName = 'waitlist' | 'contact' | 'suggest' | 'ask';

export function isUsageEvent(value: unknown): value is UsageEventName {
  return (USAGE_EVENTS as readonly unknown[]).includes(value);
}

const VIEW_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A page view's random id, as the page mints it. */
export function isViewId(value: unknown): value is string {
  return typeof value === 'string' && VIEW_ID.test(value);
}
