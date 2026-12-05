// How much of its true colours a desk's mark shows (vertex stages of the desks and the standing logos; inkfrag.js
// mixes them in). At rest every mark is the white outlined cut-out. Three things colour it:
// - the colour runs (colour-run.js): many columns at a time, the colour streams along the column, each mark lighting
//   as the run reaches it and easing back to white a few desks behind it, so each run reads as a stream of colour
// - what answers you at a desk (deskCall: hover, click, the approve ring), on the nearest desks only, at once
// - the district view (uKeep, colour-run.js): every mark keeps its colours while the plates show
// The desk under a lit mark takes a wash of the mark's own colour as a pastel (uWash, marks.js) in step with it.
// the runs' direction, pace and schedule (colour-run.js schedules them, the shader below lights them)
export const RUN = {
  away: true,      // true: a run sets off from the front of its column and races away up it; false: it comes toward you
  speed: 6.5,      // rows a second (~20 m/s), constant on the ground
  rows: 22,        // a run covers at most this many rows (~66 m), and stops sooner where its marks drop under 5 px
  slots: 12,       // runs alive at once, at most; a slot is reused after slots x gap - jitter s, which must stay
                   // longer than a run lasts (rows / speed + ease), or a run would be cut off
  gap: 0.5,        // a run starts every `gap` s, up to `jitter` s late
  jitter: 0.3,
  first: 0.2,      // the first run starts almost at once, while the engraving is still printing in
  rise: 0.16,      // s a mark takes to light as the run reaches it
  hold: 0.25,      // s it stays fully lit
  ease: 1.9,       // a mark is back to white this long after the run reached it: a stream about twelve desks long
  wash: 0.75,      // how far a lit desk's paper takes its mark's pastel (the pastel itself: WASH_S, WASH_L in marks.js)
  keepWash: 0.55,  // the district view: how much wash every desk keeps (a run passing still lifts it to full)
};

export const colourGlsl = /* glsl */ `
// the colour runs: column, start time (<0 = none), the row nearest you, the row furthest up the column; and the
// runs' columns again, four to a vector (-9 = none), so a desk off every run's column is ruled out in a few tests
uniform vec4 uRuns[${RUN.slots}];
uniform vec4 uRunCols[${Math.ceil(RUN.slots / 4)}];
uniform vec2 uRunRows; // the nearest and furthest row any run covers
uniform float uKeep;   // the district view: every mark keeps its colours (0..1)
const float RUN_SPEED = ${RUN.speed.toFixed(2)};   // rows a second
const float RUN_RISE = ${RUN.rise.toFixed(2)};
const float RUN_HOLD = ${RUN.hold.toFixed(2)};
const float RUN_EASE = ${RUN.ease.toFixed(2)};     // s after the run reached a mark, it is white again
const bool RUN_AWAY = ${RUN.away};
const float KEEP_WASH = ${RUN.keepWash.toFixed(2)};

// the runs at desk (col, row), dist m from the eye
float runColour(float col, float row, float dist){
  if (row < uRunRows.x - 0.5 || row > uRunRows.y + 0.5) return 0.0;
  bool on = false;
  for (int i = 0; i < ${Math.ceil(RUN.slots / 4)}; i++) on = on || any(lessThanEqual(abs(uRunCols[i] - col), vec4(0.5)));
  if (!on) return 0.0;
  float k = 0.0;
  for (int i = 0; i < ${RUN.slots}; i++){
    vec4 r = uRuns[i];
    if (r.y < 0.0 || abs(col - r.x) > 0.5 || row < r.z - 0.5 || row > r.w + 0.5) continue;
    float tau = uTime - r.y - (RUN_AWAY ? row - r.z : r.w - row) / RUN_SPEED;   // s since the run reached this desk
    k = max(k, smoothstep(0.0, RUN_RISE, tau) * (1.0 - smoothstep(RUN_HOLD, RUN_EASE, tau)));
  }
  // strong all the way up the column: the far marks are small already, so distance only takes a quarter off
  return k * (1.0 - 0.25 * smoothstep(20.0, 70.0, dist));
}
// a desk that answers you takes colour at once, within the first rows round yours: full by 8 m, none past 14 m
float callColour(float col, float row, float dist){
  return smoothstep(0.02, 0.3, deskCall(col, row)) * (1.0 - smoothstep(8.0, 14.0, dist));
}
// x: how much of its true colours the mark shows; y: how much of its mark's pastel the desk under it takes
vec2 markColour(float col, float row, float dist){
  // a pencil district has no colour yet: its runs wait for the ink, which brings its colours with it
  float z = uZ0 - row * uSpZ;
  float inked = inkedAt(col, z);
  float k = max(runColour(col, row, dist) * inked, callColour(col, row, dist));
  k = max(k, inkFront(col, z));
  float keep = max(uKeep, inked * uInkKeep);
  if (k <= 0.0 && keep <= 0.0) return vec2(0.0);
  float tone = uWash[int(markFor(col, row))].w;   // 0 for a mark drawn in greys and ink: it keeps its white, its desk no wash
  return vec2(max(k, keep * tone), max(k, max(KEEP_WASH * uKeep, 0.9 * inked * uInkKeep)) * tone);
}
`;
