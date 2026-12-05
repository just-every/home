// The homepage A/B test's arms (src/ab/arms.json) against the built site:
// - every arm has its page (control the homepage, any other arm h/<id>/ from `npm run ab:sync`), no page is left
//   from an arm that is gone, every weight is a number of at least 0 and at least one is above 0;
// - the plan (the report's planned visitors per arm) is a whole number above 0;
// - once the head tags are added, arm-heads.mjs checks every arm's finished head is control's, tag by tag;
// - src/ab/sections.json is written from the pages' own data-ab-section marks, in page order: the sections the
//   Worker accepts a depth beacon for, and the names the report shows. The Worker is bundled after this.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ARM_PAGES, CONTROL, DIST, ROOT, readAbConfig } from './paths.mjs';

const ARM_ID = /^[a-z0-9][a-z0-9-]{0,39}$/;
const SECTION = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const SECTIONS_FILE = join(ROOT, 'src/ab/sections.json');
const pageOf = id => (id === CONTROL ? '' : `${ARM_PAGES}/${id}/`);

export function checkArms(pages) {
  const { weights: arms, plan } = readAbConfig();
  const problems = [];
  if (!Number.isInteger(plan?.visitorsPerArm) || plan.visitorsPerArm < 1) {
    problems.push('plan.visitorsPerArm must be a whole number above 0');
  }
  for (const [id, weight] of Object.entries(arms)) {
    if (!ARM_ID.test(id)) problems.push(`"${id}" is not an arm id (lower-case letters, digits and dashes)`);
    if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0) {
      problems.push(`${id}: the weight must be a number of at least 0`);
    }
    if (!pages.includes(pageOf(id))) problems.push(`${id} has no page (/${pageOf(id)}): run npm run ab:sync`);
  }
  if (!Object.values(arms).some(weight => weight > 0)) problems.push('no arm has a weight above 0');
  for (const page of pages.filter(path => path.startsWith(`${ARM_PAGES}/`))) {
    const id = page.split('/')[1];
    if (!(id in arms)) problems.push(`/${page} is not an arm of src/ab/arms.json: run npm run ab:sync`);
  }
  if (problems.length) throw new Error(`The A/B test's arms (src/ab/arms.json):\n- ${problems.join('\n- ')}`);

  const html = Object.fromEntries(
    Object.keys(arms).map(id => [id, readFileSync(join(DIST, pageOf(id), 'index.html'), 'utf8')])
  );
  const sections = {};
  for (const id of Object.keys(arms)) {
    sections[id] = [...html[id].matchAll(/data-ab-section="([^"]*)"/g)].map(([, name]) => name.trim().toLowerCase());
    for (const name of sections[id].filter(section => !SECTION.test(section))) {
      problems.push(`${id}: data-ab-section="${name}" is not a section name (letters, digits, - and _)`);
    }
  }
  if (problems.length) throw new Error(`The A/B test's pages:\n- ${problems.join('\n- ')}`);

  const json = `${JSON.stringify(sections, null, 2)}\n`;
  if (!existsSync(SECTIONS_FILE) || readFileSync(SECTIONS_FILE, 'utf8') !== json) writeFileSync(SECTIONS_FILE, json);
  return {
    assigned: Object.values(arms).filter(weight => weight > 0).length,
    marked: Object.values(sections).filter(list => list.length).length,
  };
}
