// The scroll timeline: which days have gone, where the camera is, which words show. p is 0..1 over the whole track.
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (x) => x * x * (3 - 2 * x);

// each day's window on the scroll: Monday goes first, Sunday last
export const DAY_WINDOWS = [[0.01, 0.07], [0.06, 0.12], [0.11, 0.17], [0.16, 0.22], [0.2, 0.26], [0.24, 0.3], [0.28, 0.34]];
// the flight into the room, the swing round to the empty week, and where the typing opens
export const FLY = [0.34, 0.58];
export const TURN = [0.64, 0.78];
export const LIVE = 0.8;
export function scrollLift(p, d){ const [a, b] = DAY_WINDOWS[d]; return smooth(clamp01((p - a) / (b - a))); }

const band = (p, a, b, c, d) => clamp01((p - a) / (b - a)) * (1 - clamp01((p - c) / (d - c)));
// opacity of each copy beat: hero, Monday, Tuesday and Wednesday, where the week went, turn around, the typing
const S = { copy: [0, 0, 0, 0, 0, 0] };
export function copyState(p){
  S.copy[0] = 1 - clamp01((p - 0.015) / 0.03);
  S.copy[1] = band(p, 0.045, 0.07, 0.1, 0.125);
  S.copy[2] = band(p, 0.135, 0.16, 0.26, 0.3);
  S.copy[3] = band(p, 0.32, 0.36, 0.53, 0.575);
  S.copy[4] = clamp01((p - 0.6) / 0.035);
  S.copy[5] = clamp01((p - 0.77) / 0.03);
  // a headline is either readable or gone: the cross-fades pass quickly through the faint middle
  for (let i = 0; i < 5; i++) S.copy[i] = smooth(clamp01((S.copy[i] - 0.3) / 0.4));
  return S;
}
