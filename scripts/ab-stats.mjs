// The homepage A/B test's numbers from its counts (ab_counts rows by day), for npm run ab:report.
// The experiment is the browsers assigned at random: their views, hero and call-to-action rates (per view), how far
// down the views got (from each view's deepest section), sign-ups and the sign-up rate per visitor. Forced browsers
// (?v=) and their sign-ups are kept apart and never enter a rate or a verdict.
// A verdict against control is a fixed-sample test: none is given until every active arm (weight above 0) has the
// planned visitors (src/ab/arms.json plan.visitorsPerArm), and then it is judged once, on the counts up to the day
// that happened, so later looks cannot move it. The test is two-sided, two-proportion, Bonferroni-corrected over the
// arms compared, and needs both arms to expect at least 5 sign-ups. Intervals are Wilson intervals at the same
// corrected level, so two arms' intervals cannot be compared by eye at a looser one.

/** Two-sided p-value of a standard normal z (Abramowitz and Stegun 7.1.26). */
function pValue(z) {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly =
    ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) *
      t +
      0.254829592) *
    t;
  return Math.min(1, poly * Math.exp(-x * x));
}

/** The z whose two-sided p-value is `alpha` (bisection on pValue). */
function zFor(alpha) {
  let low = 0;
  let high = 10;
  for (let i = 0; i < 60; i += 1) {
    const mid = (low + high) / 2;
    if (pValue(mid) > alpha) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** The Wilson interval of k successes in n (k at most n) for a normal quantile z. */
function wilson(k, n, z) {
  const p = k / n;
  const centre = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const half =
    (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) /
    (1 + (z * z) / n);
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

const share = (part, whole) => (whole ? part / whole : null);

/** { arm: { measure: n } } from rows ({ arm, measure, n }). */
function totals(rows) {
  const by = {};
  for (const { arm, measure, n } of rows) {
    by[arm] ??= {};
    by[arm][measure] = (by[arm][measure] ?? 0) + n;
  }
  return by;
}

/** One arm's numbers from its totals and its section names in page order. */
function armNumbers(id, weight, counts, sectionNames, z) {
  const n = measure => counts[measure] ?? 0;
  const depth = sectionNames.map((_, index) =>
    n(`depth:${String(index).padStart(2, '0')}`)
  );
  const views = n('view');
  // A view whose deepest section is i reached every section up to i.
  const sections = sectionNames.map((name, index) => {
    const reached = depth.slice(index).reduce((sum, value) => sum + value, 0);
    return { index, name, reached, reach: share(reached, views) };
  });
  const visitors = n('assigned');
  const signups = n('signup');
  return {
    arm: id,
    weight,
    visitors,
    views,
    hero: n('hero'),
    cta: n('cta'),
    signups,
    forced: { visitors: n('forced'), signups: n('forced_signup') },
    sections,
    rates: {
      hero: share(n('hero'), views),
      cta: share(n('cta'), views),
      signup: share(signups, visitors),
      signupInterval:
        visitors && signups <= visitors ? wilson(signups, visitors, z) : null,
    },
    // More sign-ups than visitors cannot happen by construction (a browser holds a counted arm or none); if it ever
    // does, the arm judges nothing.
    incomplete: signups > visitors,
  };
}

/** The test of one arm against control on the counts at the plan's day ({ visitors, signups }). */
function test(arm, control, alpha) {
  if (arm.signups > arm.visitors || control.signups > control.visitors) {
    return { verdict: 'counts incomplete' };
  }
  const pooled =
    (arm.signups + control.signups) / (arm.visitors + control.visitors);
  if (pooled === 0) return { verdict: 'no sign-ups' };
  if (pooled === 1) return { verdict: 'everyone signed up' };
  if (pooled * Math.min(arm.visitors, control.visitors) < 5) {
    return { verdict: 'too few sign-ups' };
  }
  const se = Math.sqrt(
    pooled * (1 - pooled) * (1 / arm.visitors + 1 / control.visitors)
  );
  const z =
    (arm.signups / arm.visitors - control.signups / control.visitors) / se;
  const p = pValue(z);
  if (p >= alpha) return { verdict: 'no difference found', p };
  return { verdict: z > 0 ? 'higher' : 'lower', p };
}

/**
 * The arms' numbers and verdicts. rows: { day, arm, measure, n }; config: src/ab/arms.json ({ weights, plan });
 * sections: src/ab/sections.json.
 */
export function summarise(rows, config, sections, control) {
  const { weights, plan } = config;
  const target = plan.visitorsPerArm;
  const ids = [
    ...new Set([...Object.keys(weights), ...rows.map(row => row.arm)]),
  ];
  const active = ids.filter(id => (weights[id] ?? 0) > 0);
  const all = totals(rows);
  const compared = ids.filter(
    id => id !== control && ((weights[id] ?? 0) > 0 || all[id]?.assigned)
  ).length;
  const alpha = 0.05 / Math.max(1, compared);
  const z = zFor(alpha);
  const arms = ids.map(id =>
    armNumbers(id, weights[id] ?? null, all[id] ?? {}, sections[id] ?? [], z)
  );

  // The first day by which every active arm had the planned visitors, and the counts up to it.
  const days = [...new Set(rows.map(row => row.day))].sort();
  const assigned = {};
  let planDay = null;
  for (const day of days) {
    for (const row of rows) {
      if (row.day === day && row.measure === 'assigned') {
        assigned[row.arm] = (assigned[row.arm] ?? 0) + row.n;
      }
    }
    if (active.every(id => (assigned[id] ?? 0) >= target)) {
      planDay = day;
      break;
    }
  }
  const atPlan = planDay
    ? totals(rows.filter(row => row.day <= planDay))
    : null;
  const atPlanOf = id => ({
    visitors: atPlan?.[id]?.assigned ?? 0,
    signups: atPlan?.[id]?.signup ?? 0,
  });

  for (const arm of arms) {
    if (arm.arm === control) arm.versusControl = { verdict: 'control' };
    else if (!all[control]) arm.versusControl = { verdict: 'no control' };
    else if (!atPlan) {
      arm.versusControl = {
        verdict: `not yet: ${arm.visitors} of ${target} visitors`,
      };
    } else if (!atPlanOf(arm.arm).visitors) {
      arm.versusControl = { verdict: 'no visitors' };
    } else {
      arm.versusControl = test(atPlanOf(arm.arm), atPlanOf(control), alpha);
    }
  }
  const distinguishable = arms.filter(arm =>
    ['higher', 'lower'].includes(arm.versusControl.verdict)
  );
  const fewest = Math.min(...active.map(id => all[id]?.assigned ?? 0));
  return {
    arms,
    alpha,
    confidence: 1 - alpha,
    compared,
    plan: { visitorsPerArm: target, reachedOn: planDay, fewest },
    distinguishable: distinguishable.map(arm => arm.arm),
  };
}
