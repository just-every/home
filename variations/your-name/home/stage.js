// What the page tells the world (written by js/hero.js, read by main.js every frame): how many characters are typed,
// the name itself, whether Enter has lifted the camera, and a count of keystrokes for the small push each one gives.
// instant: apply the next state without its animation (a shared link opening already named, or a still).
export const stage = { len: 0, name: '', lifted: false, keys: 0, instant: false };
