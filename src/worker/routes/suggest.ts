import type { SuggestResponse } from '@/lib/interactive-api';
import {
  clientAddress,
  errorResponse,
  json,
  readJsonObject,
} from '@/server/http';
import { storeSuggestion } from '@/server/suggest/service';

/** POST { product, note?, email?, website (honeypot) } -> 201 { ok: true }. */
export async function suggest(
  request: Request,
  env: CloudflareEnv
): Promise<Response> {
  try {
    const body = await readJsonObject(request);
    await storeSuggestion(env, body, clientAddress(request));
    const created: SuggestResponse = { ok: true };
    return json(created, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
