// The start command runs on macOS and Linux; in Windows' own PowerShell it stops at once with "On Windows, install it
// inside WSL2" (@runeditrun/rer 0.2.283, tried on 28 December 2026). Most pages that give the command named only Node.js
// and Git. Said here once for all of them and not in site/, so a site:sync keeps it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DIST } from './paths.mjs';

const NEEDS = /\b(needs?) Node(?:\.js)? 22 and Git(?:, on macOS, Linux or Windows with WSL2)?(?=[.,])/gi;
const WHERE = 'Node.js 22 or later and Git, on macOS, Linux or Windows with WSL2';
const COMMAND = /<code[^>]*>npx -y @runeditrun\/rer dev just-every\/run-/;

/** Says on which systems the start command runs, on every page that gives it; throws when such a page does not say it. */
export function saySystems(pages) {
  let said = 0;
  for (const page of pages) {
    const path = join(DIST, page, 'index.html');
    const html = readFileSync(path, 'utf8');
    const next = html.replace(NEEDS, (_, needs) => `${needs} ${WHERE}`);
    if (COMMAND.test(next) && !next.includes('WSL2')) {
      throw new Error(`${path} gives the start command and not the systems it runs on`);
    }
    if (next === html) continue;
    writeFileSync(path, next);
    said += 1;
  }
  return said;
}
