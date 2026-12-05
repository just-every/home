// The room's dials, written by the page (js/) and read by the room's loop (room.js) every frame.
export const ROOM = {
  p: 0,              // the camera's place on the story (story.js keys): 0 landing, .25 rising, .5 district view, .8 your desk
  reveal: 1,         // 0: the room is unprinted paper; 1: printed to the horizon. In between, it prints outward from your desk
  lift: 0,           // metres the camera rises and draws back (the exhale after the switch), written by the throw's spring
  live: true,        // false while the page paper covers the canvas: the loop stops drawing
  clear: null,       // {left, top, right, bottom} in CSS px: the copy the paper clears itself behind
  clearAmt: 0.9,
  clearLift: 0.55,
  sky: null,         // {from, to} CSS px from the top: above `from` the room is left as bare paper, fully inked below `to` (the hero's clearing)
  keep: 0,           // 0..1: every desk keeps its tool's colours (the colour the throw poured in)
  ready: false,
};
