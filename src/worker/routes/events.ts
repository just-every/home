import type { SuggestResponse } from '@/lib/interactive-api';
import {
  clientAddress,
  errorResponse,
  json,
  readJsonObject,
} from '@/server/http';
import { type AbConfig } from '@/server/ab/arms';
import { storeAbBeacon } from '@/server/ab/beacon';
import { storeBeacon } from '@/server/usage/service';

/**
 * POST { kind: 'view', view_id, path, utm_source?, utm_campaign?,
 * utm_content? } or { kind: 'event', view_id, name, detail? } (the usage
 * log), or { kind: 'ab', arm, metric, index? } (the homepage A/B
 * test's counts, for the browser's je_arm cookie) -> 201 { ok: true }.
 */
export async function events(
  request: Request,
  env: CloudflareEnv,
  _ctx: ExecutionContext,
  ab: AbConfig
): Promise<Response> {
  try {
    const body = await readJsonObject(request);
    const agent = request.headers.get('user-agent');
    const address = clientAddress(request);
    if (body.kind === 'ab') {
      await storeAbBeacon(ab, env, body, request, address);
    } else await storeBeacon(env, body, agent, address);
    const created: SuggestResponse = { ok: true };
    return json(created, 201);
  } catch (error) {
    return errorResponse(error);
  }
}
