import {
  clientAddress,
  errorResponse,
  json,
  readJsonObject,
} from '@/server/http';
import { joinWaitlist } from '@/server/waitlist/service';

/**
 * POST { email, company?, code?, page?, website (honeypot) }
 * -> 201 (new address) or 200 (already on the list)
 * { ok, priority, invite: 'none' | 'accepted' | 'unknown', returning }.
 */
export async function waitlist(
  request: Request,
  env: CloudflareEnv
): Promise<Response> {
  try {
    const body = await readJsonObject(request);
    const joined = await joinWaitlist(env, body, clientAddress(request));
    return json(joined, joined.returning ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
