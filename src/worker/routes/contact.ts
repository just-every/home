import type { SuggestResponse } from '@/lib/interactive-api';
import {
  CONTACT_BODY_MAX_BYTES,
  storeContactMessage,
} from '@/server/contact/service';
import { clientAddress, json, readJsonObject } from '@/server/http';
import { countForm, formFailure } from '@/server/usage/service';

/** POST { topic?, name?, email, message, website (honeypot) } -> 201 { ok: true }. */
export async function contact(
  request: Request,
  env: CloudflareEnv,
  ctx: ExecutionContext
): Promise<Response> {
  try {
    const body = await readJsonObject(request, CONTACT_BODY_MAX_BYTES);
    await storeContactMessage(env, body, clientAddress(request));
    countForm(env, ctx, 'contact_sent');
    const created: SuggestResponse = { ok: true };
    return json(created, 201);
  } catch (error) {
    return formFailure(request, env, ctx, 'contact', error);
  }
}
