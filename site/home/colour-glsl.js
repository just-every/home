// How much of its true colours a desk's mark shows (vertex stages of the desks and the standing logos; inkfrag.js
// mixes them in). At rest every mark is the white outlined cut-out. Two things colour it:
// - the colour runs (colour-run.js): a few columns at a time, the colour travels along the column desk by desk, each
//   mark lighting as the run reaches it and easing back to white after it has passed
// - what answers you at a desk (deskCall: hover, click, the approve ring), on the nearest desks only, at once
// the runs' direction, pace and schedule (colour-run.js schedules them, the shader below lights them)
export const RUN = {
  away: true,      // true: a run sets off from the front of its column and races away up it; false: it comes toward you
  speed: 4,        // rows a second (12 m/s), constant on the ground
  rows: 22,        // a run covers at most this many rows (~66 m), and stops sooner where its marks drop under 5 px
  slots: 4,        // runs alive at once, at most (usually two or three); no more than 4 (uRunCols)
  gap: 2.4,        // a run starts every `gap` s, up to `jitter` s late, each lasting up to rows / speed + ease (7.3 s)
  jitter: 0.8,
  first: 0.3,      // the first run starts almost at once, while the engraving is still printing in
  ease: 1.8,       // a mark is back to white this long after the run reached it: about seven marks alight per run
};

export const colourGlsl = /* glsl */ `
// the colour runs: column, start time (<0 = none), the row nearest you, the row furthest up the column; and the
// runs' columns again in one vector (-9 = none), so a desk off every run's column is ruled out in one test
uniform vec4 uRuns[${RUN.slots}];
uniform vec4 uRunCols;
const float RUN_SPEED = ${RUN.speed.toFixed(2)};   // rows a second
const float RUN_EASE = ${RUN.ease.toFixed(2)};     // s after the run reached a mark, it is white again
const bool RUN_AWAY = ${RUN.away};

// the runs at desk (col, row), dist m from the eye
float runColour(float col, float row, float dist){
  if (all(greaterThan(abs(uRunCols - col), vec4(0.5)))) return 0.0;
  float k = 0.0;
  for (int i = 0; i < ${RUN.slots}; i++){
    vec4 r = uRuns[i];
    if (r.y < 0.0 || abs(col - r.x) > 0.5 || row < r.z - 0.5 || row > r.w + 0.5) continue;
    float tau = uTime - r.y - (RUN_AWAY ? row - r.z : r.w - row) / RUN_SPEED;   // s since the run reached this desk
    k = max(k, smoothstep(0.0, 0.14, tau) * (1.0 - smoothstep(0.5, RUN_EASE, tau)));
  }
  // strong all the way up the column: the far marks are small already, so distance only takes a quarter off
  return k * (1.0 - 0.25 * smoothstep(20.0, 70.0, dist));
}
// a desk that answers you takes colour at once, within the first rows round yours: full by 8 m, none past 14 m
float callColour(float col, float row, float dist){
  return smoothstep(0.02, 0.3, deskCall(col, row)) * (1.0 - smoothstep(8.0, 14.0, dist));
}
float markColour(float col, float row, float dist){ return max(runColour(col, row, dist), callColour(col, row, dist)); }
`;
