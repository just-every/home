/**
 * The Worker's bindings for the tests: wrangler's platform proxy, in memory,
 * with a real local D1 (every migration in migrations/ applied) and the real
 * rate limiters.
 */
import { readFileSync, readdirSync } from 'node:fs';

import { getPlatformProxy } from 'wrangler';

export type Platform = Awaited<
  ReturnType<typeof getPlatformProxy<CloudflareEnv>>
>;

export async function startPlatform(): Promise<Platform> {
  const proxy = await getPlatformProxy<CloudflareEnv>({ persist: false });
  for (const file of readdirSync('migrations').sort()) {
    const statements = readFileSync(`migrations/${file}`, 'utf8')
      .replace(/--.*$/gm, '')
      .split(';')
      .map(statement => statement.trim())
      .filter(Boolean);
    await proxy.env.DB.batch(statements.map(sql => proxy.env.DB.prepare(sql)));
  }
  return proxy;
}

/**
 * An ExecutionContext whose waitUntil promises are kept, and `settled()`,
 * which waits for all of them: what the Worker counts after its answer.
 */
export function collectingContext() {
  const pending: Promise<unknown>[] = [];
  const ctx = {
    waitUntil: (promise: Promise<unknown>) => void pending.push(promise),
    passThroughOnException: () => {},
    props: {},
  } as unknown as ExecutionContext;
  return {
    ctx,
    settled: () => Promise.all(pending.splice(0)),
  };
}
