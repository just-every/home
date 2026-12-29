import type { SuggestResponse } from '@/lib/interactive-api';
import { clientAddress, json, readJsonObject } from '@/server/http';
import { storeSuggestion } from '@/server/suggest/service';
import { countForm, formFailure } from '@/server/usage/service';

/** POST { product, note?, email?, website (honeypot) } -> 201 { ok: true }. */
export async function suggest(
  request: Request,
  env: CloudflareEnv,
  ctx: ExecutionContext
): Promise<Response> {
  try {
    const body = await readJsonObject(request);
    await storeSuggestion(env, body, clientAddress(request));
    countForm(env, ctx, 'suggestion_sent');
    const created: SuggestResponse = { ok: true };
    return json(created, 201);
  } catch (error) {
    return formFailure(request, env, ctx, 'suggest', error);
  }
}
