import { isSignedByDesk, readDeskCounts } from '@/server/desk/service';
import { errorResponse, json } from '@/server/http';

/**
 * GET /api/desk/usage ?at=<ms>, signed by the company's manager
 * (src/server/desk/service.ts) -> 200 { days, paths, pages, sources, events }: the
 * usage log as counts. Anyone else gets 401 and nothing is read.
 */
export function deskUsage(publicKey?: string) {
  return async (request: Request, env: CloudflareEnv): Promise<Response> => {
    try {
      if (!(await isSignedByDesk(request, publicKey))) {
        return json(
          { error: { code: 'unauthorized', message: 'Sign this request.' } },
          401
        );
      }
      return json(await readDeskCounts(env));
    } catch (error) {
      return errorResponse(error);
    }
  };
}
