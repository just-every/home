// Scroll is the clock. The page is four acts ([data-act] elements, in order): the hero, the night (one tall sticky
// track from 18:00 to 7:00), the lights and the close. storyAt() turns the scroll position into everything the scene
// and the page show: the camera, where it is night, your lamp, the 3:00 flare, the clock on the wall and which line shows.
import { blend } from './camera.js';

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const ramp = (x, a, b) => clamp01((x - a) / (b - a));
const band = (x, a, b, c, d) => ramp(x, a, b) * (1 - ramp(x, c, d));

// the night track, as fractions of its scroll
export const NIGHT_TRACK = {
  rewind: [0.0, 0.065],    // the hero's night drains back into the far end of the hall as the clock runs back to 18:00
  six: [0.065, 0.24],      // 18:00. Your lamp is on; you go home (the switch, the lamp goes out); the lanes run on faster
  dusk: [0.27, 0.47],      // 23:00. The paper turns to ink (the sweep runs out from the far end)
  three: [0.53, 0.72],     // 3:00. The flare.
  dawn: [0.76, 0.9],       // 7:00. Paper comes back from the far end.
  seven: [0.8, 1.0],       // three sheets
};
const T = NIGHT_TRACK;

// the clock on the wall, in minutes after midnight: it rests on each beat's hour and runs between them (and first runs
// back from the hero's 23:00 to 18:00, so the return to paper reads as a rewind, the 23:00 sweep played backwards)
const CLOCK = [[0.0, 23 * 60], [0.006, 23 * 60], [0.062, 18 * 60], [0.2, 18 * 60], [0.29, 23 * 60], [0.47, 23 * 60], [0.55, 27 * 60], [0.72, 27 * 60], [0.8, 31 * 60], [1.0, 31 * 60]];
function clockAt(f){
  for (let i = 0; i < CLOCK.length - 1; i++){
    const [a, ma] = CLOCK[i], [b, mb] = CLOCK[i + 1];
    if (f <= b){ const t = ramp(f, a, b); return ma + (mb - ma) * (t * t * (3 - 2 * t)); }
  }
  return CLOCK[CLOCK.length - 1][1];
}

// the open sky over the hero (drum angles): the city stands on the floor and the lower walls only
const SKY = 1.15, ALL = 3.4, CLOSE_SKY = 2.0;
// m: in the hero and the first beats the wall's tiers begin this far from the eye (nearer they are seen edge-on
// across their tops and read as slabs); by 3:00, turned toward the right wall, the near tiers are drawn. Through the
// night a wall desk seen squarely onto its top (a flat panel, not a desk) is left out on the tiers up to wallFlat
// radians round the drum: all of them at first, only the lowest once the camera turns to the wall (those are near and
// lit, and read as rows of flat pentagons; the higher tiers are faint and read as desks seen from above).
const WALL_NEAR = 40, FLAT_ALL = 4, FLAT_LOW = 1.0;
const S = {
  act: 0, f: 0, pose: {}, nightA: 1, nightB: 1, wipe: -1, ownLamp: 1, city: 1, flare: [0, 0],
  minutes: 18 * 60, beats: [0, 0, 0, 0], sheets: 0, lights: 0, closeOn: 0, heroCopy: 1, sky: SKY,
  wall: 0, gohome: 1, lever: null, boost: 1, wallNear: WALL_NEAR, wallFlat: FLAT_ALL,
};
// your lamp going out: on, a flicker, a last catch, dark (t in seconds, or a scroll stand-in for them)
export function flicker(t){
  if (t < 0.06) return 1;
  if (t < 0.12) return 0.15;
  if (t < 0.2) return 0.85;
  if (t < 0.3) return 0.05;
  if (t < 0.36) return 0.4;
  return Math.max(0, 0.4 - (t - 0.36) * 4);
}
// 18:00: where on the night track the switch is thrown
const LEAVE = 0.08;
const tmpA = {}, tmpB = {};
// the lights: the camera lifts from your desk to the hall's axis over [0, LIFT[1]] and the night sweeps back from LIFT[0]
export const LIFT = [0.08, 0.2];

// acts: [{ p }] the local progress of each act (0 at its start, 1 at its end); hero: { away } from the Go home switch
export function storyAt(acts, hero, phone){
  const [h, n, l, c] = acts.map((a) => a.p);
  S.flare[0] = S.flare[1] = 0;
  S.sheets = 0; S.lights = 0; S.closeOn = 0;
  S.beats.fill(0);
  S.heroCopy = 1 - ramp(h, 0.1, 0.5);
  S.wipe = -1;
  S.wall = 0; S.gohome = 0; S.lever = null; S.boost = 1; S.wallNear = 0; S.wallFlat = 0;
  if (n <= 0){
    // the hero: night, your lamp under your own switch
    S.act = 0;
    blend('hero', 'away', hero.away, phone, tmpA);
    blend(tmpA, 'desk', ramp(h, 0.3, 1.0) * 0.35, phone, S.pose);
    S.nightA = S.nightB = 1;
    S.ownLamp = hero.lamp;
    S.city = 0.85 + 0.25 * hero.away;
    S.minutes = 23 * 60;
    S.sky = SKY;
    S.gohome = 1;
    S.wallNear = WALL_NEAR; S.wallFlat = FLAT_ALL;
    // the clock on the wall arrives as the hero's copy leaves, so the scroll is never the camera alone
    S.wall = ramp(h, 0.5, 0.75);
    return S;
  }
  if (l <= 0){
    S.act = 1;
    const f = n;
    S.f = f;
    S.minutes = clockAt(f);
    S.city = 1.25;
    // the wall arrived at the end of the hero (it rises into place with the stage)
    S.wall = 1;
    S.wallNear = WALL_NEAR * (1 - ramp(f, 0.3, 0.5)); S.wallFlat = FLAT_ALL + (FLAT_LOW - FLAT_ALL) * ramp(f, 0.3, 0.5);
    // 18:00: the switch stays on your desk, up with your lamp on; it is thrown, your lamp flickers out, and the lanes
    // run on faster without you
    S.gohome = 1 - ramp(f, 0.2, 0.24);
    S.lever = f >= LEAVE;
    S.ownLamp = f < LEAVE ? hero.lamp + (1 - hero.lamp) * ramp(f, 0.0, 0.045) : flicker((f - LEAVE) / 0.02 * 0.46);
    S.boost = 1 + 2.6 * band(f, LEAVE + 0.015, LEAVE + 0.06, 0.2, 0.27);
    // the camera: hero -> behind your chair -> rising for dusk -> over the hall at 3:00 -> dawn -> down to your desk
    if (f < T.six[1]) blend(blend('hero', 'away', hero.away, phone, tmpB), 'desk', ramp(f, 0.0, 0.08), phone, S.pose);
    else if (f < T.dusk[1]) blend('desk', 'dusk', ramp(f, 0.22, 0.42), phone, S.pose);
    else if (f < T.three[1]) blend('dusk', 'oncall', ramp(f, 0.47, 0.58), phone, S.pose);
    else if (f < T.dawn[1]) blend('oncall', 'dawn', ramp(f, 0.72, 0.8), phone, S.pose);
    else blend('dawn', 'morning', ramp(f, 0.86, 0.96), phone, S.pose);
    // where it is night
    if (f < T.rewind[1]){
      // the hero's night shrinks back into the far end of the hall
      S.nightA = 0; S.nightB = 1; S.wipe = 1 - ramp(f, T.rewind[0], T.rewind[1]);
    } else if (f < T.dusk[0]){
      S.nightA = S.nightB = 0;
    } else if (f < T.dusk[1]){
      S.nightA = 0; S.nightB = 1; S.wipe = ramp(f, T.dusk[0] + 0.02, T.dusk[1] - 0.02);
    } else if (f < T.dawn[0]){
      S.nightA = S.nightB = 1;
    } else if (f < T.dawn[1]){
      S.nightA = 1; S.nightB = 0; S.wipe = ramp(f, T.dawn[0] + 0.01, T.dawn[1] - 0.02);
    } else {
      S.nightA = S.nightB = 0;
    }
    // the lines on the wall, one per beat: each is fully in by the time the clock lands on its hour (wall.js shows
    // it at full ink a quarter of the way into its arrival, so no scroll stop leaves a line half printed)
    S.beats[0] = band(f, 0.035, 0.05, 0.235, 0.245);
    S.beats[1] = band(f, 0.262, 0.276, 0.51, 0.52);
    S.beats[2] = band(f, 0.53, 0.544, 0.725, 0.735);
    S.beats[3] = ramp(f, 0.82, 0.834);
    // 3:00: the on-call desk burns red, then settles green
    S.flare[0] = band(f, 0.56, 0.58, 0.63, 0.66);
    S.flare[1] = band(f, 0.64, 0.67, 0.72, 0.76);
    S.sheets = ramp(f, 0.9, 0.96);
    // from 3:00 on the city climbs the walls and closes overhead
    S.sky = SKY + (ALL - SKY) * ramp(f, 0.47, 0.6);
    return S;
  }
  // the lights and the close: night again, the whole hall of lamps round you
  S.minutes = 31 * 60;
  S.ownLamp = 0;
  S.city = 1.25;
  if (c <= 0){
    S.act = 2;
    blend('morning', 'axis', ramp(l, 0.0, LIFT[1]), phone, S.pose);
    S.wallFlat = FLAT_LOW * (1 - ramp(l, 0.0, LIFT[1]));   // on the axis every tier faces you: all are drawn
    // night comes back out of the far end of the hall, as at 23:00 (not a grey cross-fade), once the lift has
    // brought the far end down out from under the header
    if (l < LIFT[1]){ S.nightA = 0; S.nightB = 1; S.wipe = ramp(l, LIFT[0], LIFT[1]); } else S.nightA = S.nightB = 1;
    S.lights = band(l, LIFT[1], LIFT[1] + 0.04, 0.96, 1.0);   // in within a short scroll, once the night has come back
    // the morning's clock, line and sheets leave as the night returns, never all at once
    S.wall = S.sheets = S.beats[3] = 1 - ramp(l, 0.0, 0.05);
    S.sky = ALL;
  } else {
    S.act = 3;
    blend('axis', 'close', ramp(c, 0.0, 0.8), phone, S.pose);
    S.nightA = S.nightB = 1;
    S.closeOn = ramp(c, 0.2, 0.6);
    S.sky = ALL + (CLOSE_SKY - ALL) * ramp(c, 0.0, 0.7);   // the walls stay lit round the form; only the vault clears
  }
  return S;
}

export const fmtClock = (m) => {
  const mm = Math.round(m) % (24 * 60);
  return String(Math.floor(mm / 60)).padStart(2, '0') + ':' + String(mm % 60).padStart(2, '0');
};
