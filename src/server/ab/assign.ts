import { isAutomated } from '../agents';
import { isArm, pickArm, type AbConfig } from './arms';

/**
 * The first-party cookie holding a browser's arm, and nothing else: `<id>`
 * for a browser assigned at random (in the experiment), `f.<id>` for one
 * first given its arm by ?v=<id> (kept out of it for as long as it holds the
 * cookie). One rule holds throughout: a browser has a counted 'assigned' if
 * and only if it holds a plain `<id>` cookie. An unknown or malformed value
 * is no cookie.
 */
export const ARM_COOKIE = 'je_arm';
const ARM_COOKIE_DAYS = 90;
const FORCED_PREFIX = 'f.';

/** The arm a browser holds, and whether it holds it by ?v= (forced). */
export interface StoredArm {
  arm: string;
  forced: boolean;
}

export interface Assignment {
  arm: string;
  /**
   * A cookie to set, and the measure that must be counted with it
   * ('assigned' for `<id>`, 'forced' for `f.<id>`); null when the browser
   * keeps what it holds, is a crawler, or is shown a ?v= arm over its own.
   */
  store: { value: string; measure: 'assigned' | 'forced' } | null;
}

/** The arm stored for the browser making a request, if any. */
export function storedArm(
  config: AbConfig,
  request: Request
): StoredArm | null {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const at = part.indexOf('=');
    if (part.slice(0, at).trim() !== ARM_COOKIE) continue;
    const value = part.slice(at + 1).trim();
    const forced = value.startsWith(FORCED_PREFIX);
    const arm = forced ? value.slice(FORCED_PREFIX.length) : value;
    return isArm(config, arm) ? { arm, forced } : null;
  }
  return null;
}

/**
 * The arm a request for / is shown, and what to store.
 * - ?v=<arm> (a known arm) shows that arm. A browser with no arm is stored
 *   `f.<arm>` (forced from then on); one already forced moves to `f.<arm>`;
 *   one assigned at random keeps its cookie untouched (its tab is marked
 *   forced by public/js/ab.js).
 * - Otherwise a stored arm sticks, whatever its weight now, and a browser
 *   with none gets an arm at random by weight, stored as `<arm>`.
 * - Crawlers are served the same way and never stored.
 */
export function assign(config: AbConfig, request: Request): Assignment {
  const automated = isAutomated(request.headers.get('user-agent'));
  const stored = storedArm(config, request);
  const asked = new URL(request.url).searchParams.get('v');

  if (isArm(config, asked)) {
    const moves = !stored || (stored.forced && stored.arm !== asked);
    return {
      arm: asked,
      store:
        moves && !automated
          ? { value: `${FORCED_PREFIX}${asked}`, measure: 'forced' }
          : null,
    };
  }
  if (stored) return { arm: stored.arm, store: null };
  const arm = pickArm(config);
  return { arm, store: automated ? null : { value: arm, measure: 'assigned' } };
}

export function armCookie(value: string, secure: boolean): string {
  return [
    `${ARM_COOKIE}=${value}`,
    'Path=/',
    `Max-Age=${ARM_COOKIE_DAYS * 24 * 60 * 60}`,
    'SameSite=Lax',
    'HttpOnly',
    ...(secure ? ['Secure'] : []),
  ].join('; ');
}

/**
 * A sign-up's arm and whether it is forced. A tab public/js/ab.js marked
 * forced (a ?v= landing) sends ab_forced and the arm its page showed
 * (ab_arm): the sign-up is forced, on that arm when it is one. Otherwise the
 * cookie decides: `f.<id>` is forced, `<id>` is the experiment's.
 */
export function signupArm(
  config: AbConfig,
  request: Request,
  body: Record<string, unknown>
): { arm: string | null; forced: boolean } {
  const stored = storedArm(config, request);
  if (body.ab_forced === true) {
    return {
      arm: isArm(config, body.ab_arm) ? body.ab_arm : (stored?.arm ?? null),
      forced: true,
    };
  }
  return { arm: stored?.arm ?? null, forced: stored?.forced ?? false };
}
