import { clientAddress, json, readJsonObject } from '@/server/http';
import { matchQuery } from '@/server/match/service';
import { formFailure } from '@/server/usage/service';

/** POST { query } -> { query, matches: [{ slug, reason }], cached }. */
export async function match(
  request: Request,
  env: CloudflareEnv,
  ctx: ExecutionContext
): Promise<Response> {
  try {
    const body = await readJsonObject(request);
    return json(await matchQuery(env, body, clientAddress(request)));
  } catch (error) {
    return formFailure(request, env, ctx, 'ask', error);
  }
}
