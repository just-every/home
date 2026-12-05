import {
  SUGGEST_EMAIL_MAX,
  WAITLIST_CODE_MAX,
  WAITLIST_COMPANY_MAX,
  WAITLIST_PAGE_MAX,
  type WaitlistResponse,
} from '@/lib/interactive-api';

import { HONEYPOT_FIELD } from '../contact/service';
import { requireDb } from '../env';
import { ApiError } from '../http';
import { takeRateLimit } from '../rate-limit';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The ad parameters public/js/ab.js carries from the landing address (gclid, gbraid, wbraid: Google Ads clicks). */
const AD_FIELDS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
  'gbraid',
  'wbraid',
] as const;
const AD_FIELD_MAX = 200;

/** An ad parameter as stored: trimmed text cut to its limit, or null. Never refuses: an ad field cannot cost a sign-up. */
function adField(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  return value.trim().slice(0, AD_FIELD_MAX) || null;
}

/** Trimmed text, or null when absent or empty; refuses non-text and too long. */
function text(value: unknown, max: number, label: string): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== 'string') {
    throw new ApiError('invalid_request', `${label} must be text.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new ApiError(
      'invalid_request',
      `${label} must be ${max} characters or fewer.`
    );
  }
  return trimmed || null;
}

/** A site path such as /plans/, or null; anything else is dropped, not refused. */
function sitePath(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const path = value.trim().slice(0, WAITLIST_PAGE_MAX);
  return /^\/[^\s]*$/.test(path) ? path : null;
}

/**
 * The invite codes the Worker accepts: WAITLIST_INVITE_CODES, a secret holding
 * one or more codes separated by commas or new lines, compared trimmed and
 * case-insensitively. Empty when the secret is not set, so no code is
 * recognised.
 */
export function inviteCodes(env: CloudflareEnv): Set<string> {
  return new Set(
    (env.WAITLIST_INVITE_CODES ?? '')
      .split(/[,\n]/)
      .map(code => code.trim().toLowerCase())
      .filter(Boolean)
  );
}

/** The fields as stored, or an `invalid_request` naming what is wrong. */
export function readWaitlistEntry(body: Record<string, unknown>) {
  const email = text(body.email, SUGGEST_EMAIL_MAX, 'The email');
  if (!email) {
    throw new ApiError('invalid_request', 'Add your work email to join.');
  }
  if (!EMAIL.test(email)) {
    throw new ApiError(
      'invalid_request',
      'That email address does not look right.'
    );
  }
  const company = text(body.company, WAITLIST_COMPANY_MAX, 'The company');
  // Checked trimmed, stored exactly as typed.
  text(body.code, WAITLIST_CODE_MAX, 'The invite code');
  const code =
    typeof body.code === 'string' && body.code.trim() ? body.code : null;
  const ad = AD_FIELDS.map(field => adField(body[field]));
  return {
    email: email.toLowerCase(),
    company,
    code,
    page: sitePath(body.page),
    ad,
  };
}

/** The homepage A/B test's part in a sign-up: the browser's arm, and whether its session was forced by ?v=. */
export interface SignupAttribution {
  arm: string | null;
  forced: boolean;
}

/**
 * POST /api/waitlist: refuse filled honeypots, validate, rate limit, then add
 * the address or update its row. A recognised code puts it at the front of
 * the queue; a later join never takes that away, and keeps the code that gave
 * it. Rows hold what the visitor typed, the page, when, the homepage A/B
 * test's arm and whether the session was forced, and the ad parameters of
 * the landing address, all kept from the address's first join.
 */
export async function joinWaitlist(
  env: CloudflareEnv,
  body: Record<string, unknown>,
  address: string,
  { arm, forced }: SignupAttribution
): Promise<WaitlistResponse> {
  const trap = body[HONEYPOT_FIELD];
  if (typeof trap === 'string' && trap.trim()) {
    throw new ApiError('rejected', 'That did not look like a person.');
  }
  const { email, company, code, page, ad } = readWaitlistEntry(body);
  await takeRateLimit(env, 'waitlist', address);

  const accepted = code
    ? inviteCodes(env).has(code.trim().toLowerCase())
    : false;
  const row = await requireDb(env)
    .prepare(
      `INSERT INTO waitlist (email, company, invite_code, priority, page, arm,
         ab_forced, utm_source, utm_medium, utm_campaign, utm_content,
         utm_term, gclid, gbraid, wbraid)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14,
         ?15)
       ON CONFLICT (email) DO UPDATE SET
         company = COALESCE(excluded.company, waitlist.company),
         invite_code = IIF(waitlist.priority = 1 AND excluded.priority = 0,
           waitlist.invite_code,
           COALESCE(excluded.invite_code, waitlist.invite_code)),
         priority = MAX(waitlist.priority, excluded.priority),
         page = COALESCE(waitlist.page, excluded.page),
         joins = waitlist.joins + 1,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       RETURNING priority, joins`
    )
    .bind(
      email,
      company,
      code,
      accepted ? 1 : 0,
      page,
      arm,
      forced ? 1 : 0,
      ...ad
    )
    .first<{ priority: number; joins: number }>();
  if (!row) throw new ApiError('unavailable', 'The waitlist did not save.');

  return {
    ok: true,
    priority: row.priority === 1,
    invite: code ? (accepted ? 'accepted' : 'unknown') : 'none',
    returning: row.joins > 1,
  };
}
