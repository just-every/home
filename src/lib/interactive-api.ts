/**
 * The contract of the landing page's two endpoints, shared by the route
 * handlers (src/server) and the page's client components.
 */

/** Longest visitor text /api/match accepts, after trimming. */
export const QUERY_MAX = 120;
/** Most products one answer may name. */
export const MATCH_MAX = 3;

export const SUGGEST_PRODUCT_MAX = 120;
export const SUGGEST_NOTE_MAX = 500;
export const SUGGEST_EMAIL_MAX = 254;

export const CONTACT_NAME_MAX = 120;
/** Longest text a visitor may write to us, on any topic. */
export const CONTACT_MESSAGE_MAX = 5000;
/**
 * The line the form puts above a "Bring your project" message, so it can be
 * told from a question. Stored with the message; not part of its length. The
 * same words are in the site's contact/form.js (TOPICS.project.line).
 */
export const CONTACT_PROJECT_LINE = 'Topic: Bring your project\n\n';

/** One product picked for the visitor, with Claude's one-sentence reason. */
export interface MatchItem {
  slug: string;
  reason: string;
}

/** POST /api/match 200. `matches` is empty when nothing in the collection fits. */
export interface MatchResponse {
  /** The normalised text that was matched (and cached). */
  query: string;
  matches: MatchItem[];
  /** True when the answer came from the D1 cache, with no model call. */
  cached: boolean;
}

/** POST /api/suggest and POST /api/contact 201. */
export interface SuggestResponse {
  ok: true;
}

export const WAITLIST_COMPANY_MAX = 120;
export const WAITLIST_CODE_MAX = 64;
export const WAITLIST_PAGE_MAX = 200;

/**
 * POST /api/waitlist: 201 for a new address, 200 when it was already on the
 * list (the row is updated, never duplicated).
 */
export interface WaitlistResponse {
  ok: true;
  /** The address is at the front of the queue (now or from an earlier code). */
  priority: boolean;
  /**
   * This request's code: none typed, `accepted`, or `unknown` (typed but not
   * one of the configured codes; the visitor is on the list without it).
   */
  invite: 'none' | 'accepted' | 'unknown';
  /** The address had joined before. */
  returning: boolean;
}

export type ApiErrorCode =
  /** Missing, empty or too long input. 400. */
  | 'invalid_request'
  /** The honeypot was filled. 400. */
  | 'rejected'
  /** Too many requests from this visitor. 429. */
  | 'rate_limited'
  /** A binding or the Anthropic key is missing or wrong. 503. */
  | 'not_configured'
  /** Claude or D1 failed or declined. 502/503. */
  | 'unavailable';

export interface ApiErrorBody {
  error: { code: ApiErrorCode; message: string };
}
