import CONFIG from '@/ab/arms.json';
import SECTIONS from '@/ab/sections.json';

/**
 * The homepage A/B test's configuration: the arms and their weights
 * (src/ab/arms.json "weights", one edit to change; its "plan" is the
 * report's) and each arm's top-level sections in
 * page order (src/ab/sections.json, written by `npm run build:cloudflare`
 * from the pages' data-ab-section marks). Weight governs new assignments
 * only: an arm with weight 0 is never assigned at random, but a browser
 * already on it stays, and its page (/h/<id>/, and / with ?v=<id>) still
 * works. The build checks every arm has a page and one weight is above 0.
 */
export interface AbConfig {
  weights: Record<string, number>;
  sections: Record<string, string[]>;
}

export const AB_CONFIG: AbConfig = {
  weights: CONFIG.weights,
  sections: SECTIONS,
};

export const CONTROL = 'control';

/** An arm of the test (whatever its weight). */
export function isArm(config: AbConfig, value: unknown): value is string {
  return typeof value === 'string' && Object.hasOwn(config.weights, value);
}

/** One arm at random by weight. */
export function pickArm(config: AbConfig): string {
  const arms = Object.entries(config.weights).filter(([, w]) => w > 0);
  const total = arms.reduce((sum, [, weight]) => sum + weight, 0);
  if (!total) throw new Error('src/ab/arms.json gives no arm a weight above 0');
  let point = (crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32) * total;
  for (const [arm, weight] of arms) {
    point -= weight;
    if (point < 0) return arm;
  }
  return arms[arms.length - 1][0];
}

/** Where an arm's page is among the static assets. */
export function armPage(arm: string): string {
  return arm === CONTROL ? '/' : `/h/${arm}/`;
}
