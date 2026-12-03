import { ApiError } from './http';

export function requireDb(env: CloudflareEnv): D1Database {
  if (!env.DB) {
    throw new ApiError('not_configured', 'Storage is not set up here yet.');
  }
  return env.DB;
}
