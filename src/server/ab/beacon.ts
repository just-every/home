import { isAutomated } from '../agents';
import { requireDb } from '../env';
import { ApiError } from '../http';
import { takeRateLimit } from '../rate-limit';
import { isArm, type AbConfig } from './arms';
import { storedArm } from './assign';
import { count, type Measure } from './counts';

/**
 * An A/B beacon from public/js/ab.js, as the measure it counts:
 * { kind: 'ab', arm, metric: 'view' | 'hero' | 'cta' } or
 * { kind: 'ab', arm, metric: 'depth', index } (the deepest of the arm's own
 * sections the view reached; only the arm's known sections are accepted).
 */
export function readAbBeacon(
  config: AbConfig,
  body: Record<string, unknown>
): { arm: string; measure: Measure } {
  const { arm, metric, index } = body;
  if (!isArm(config, arm)) {
    throw new ApiError('invalid_request', 'That arm is not in the test.');
  }
  if (metric === 'view' || metric === 'hero' || metric === 'cta') {
    return { arm, measure: metric };
  }
  if (metric === 'depth') {
    const sections = config.sections[arm] ?? [];
    if (!Number.isInteger(index) || !sections[index as number]) {
      throw new ApiError('invalid_request', 'That section is not on the page.');
    }
    return { arm, measure: `depth:${String(index).padStart(2, '0')}` };
  }
  throw new ApiError('invalid_request', 'That measure is not counted.');
}

/**
 * POST /api/events with kind 'ab': validate, rate limit (the usage beacons'
 * limiter), add one to the day's count. Counted only for a browser in the
 * experiment on that arm: one holding the plain je_arm cookie of the arm the
 * beacon names. A forced browser (f.<id>), a browser with no cookie, a page
 * of another arm (a ?v= visit whose cookie was not set) and crawlers count
 * nothing.
 */
export async function storeAbBeacon(
  config: AbConfig,
  env: CloudflareEnv,
  body: Record<string, unknown>,
  request: Request,
  address: string
): Promise<void> {
  const { arm, measure } = readAbBeacon(config, body);
  await takeRateLimit(env, 'events', address);
  if (isAutomated(request.headers.get('user-agent'))) return;
  const stored = storedArm(config, request);
  if (!stored || stored.forced || stored.arm !== arm) return;
  await count(requireDb(env), arm, measure);
}
