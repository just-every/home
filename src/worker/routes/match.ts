import {
  clientAddress,
  errorResponse,
  json,
  readJsonObject,
} from '@/server/http';
import { matchQuery } from '@/server/match/service';

/** POST { query } -> { query, matches: [{ slug, reason }], cached }. */
export async function match(
  request: Request,
  env: CloudflareEnv
): Promise<Response> {
  try {
    const body = await readJsonObject(request);
    return json(await matchQuery(env, body, clientAddress(request)));
  } catch (error) {
    return errorResponse(error);
  }
}
