// Labels never sit on the words: true when a label centred at (x, y) with half-size (hw, hh), stage px, keeps at
// least `pad` px clear of the box of the words on screen (beats.js), or when no words are up.
export function clearOfCopy(copy, x, y, hw, hh, pad = 24){
  if (!copy) return true;
  return x + hw < copy.left - pad || x - hw > copy.right + pad || y + hh < copy.top - pad || y - hh > copy.bottom + pad;
}
