import { type AbConfig } from '@/server/ab/arms';
import { signupArm } from '@/server/ab/assign';
import { count, countLater } from '@/server/ab/counts';
import { requireDb } from '@/server/env';
import { clientAddress, json, readJsonObject } from '@/server/http';
import { countForm, formFailure } from '@/server/usage/service';
import { joinWaitlist } from '@/server/waitlist/service';

/**
 * POST { email, company?, code?, page?, website (honeypot), utm_source?,
 * utm_medium?, utm_campaign?, utm_content?, utm_term?, gclid?, gbraid?,
 * wbraid? } -> 201 (new address) or 200 (already on the list) { ok,
 * priority, invite: 'none' | 'accepted' | 'unknown', returning }. The arm and
 * whether it is forced come from the je_arm cookie (signupArm);
 * public/js/ab.js adds the ad parameters. A new address with an arm counts as its arm's signup
 * (forced_signup when forced), after the answer: a saved sign-up is never
 * reported as a failure.
 */
export async function waitlist(
  request: Request,
  env: CloudflareEnv,
  ctx: ExecutionContext,
  ab: AbConfig
): Promise<Response> {
  try {
    const body = await readJsonObject(request);
    const { arm, forced } = signupArm(ab, request);
    const joined = await joinWaitlist(env, body, clientAddress(request), {
      arm,
      forced,
    });
    if (!joined.returning) countForm(env, ctx, 'waitlist_joined');
    if (arm && !joined.returning) {
      countLater(ctx, 'sign-up', () =>
        count(requireDb(env), arm, forced ? 'forced_signup' : 'signup')
      );
    }
    return json(joined, joined.returning ? 200 : 201);
  } catch (error) {
    return formFailure(request, env, ctx, 'waitlist', error);
  }
}
