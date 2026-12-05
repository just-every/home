// Sets an element's font size to the largest that keeps its words inside its box: the box is as wide as it is, and
// may grow taller as far as limitH. The words wrap as they must and are balanced, so a short entry stands as a few
// giant lines and a long one runs across the week in more.
// The words are held inside the box's padding, not just inside its padding edge: the last glyph of a line never meets the border.
function wordsInside(box){
  const cs = getComputedStyle(box), r = document.createRange();
  r.selectNodeContents(box);
  const rect = r.getBoundingClientRect(), b = box.getBoundingClientRect();
  const k = b.width ? box.offsetWidth / b.width : 1;
  const edge = box.offsetWidth - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
  return (rect.right - b.left) * k <= edge + 1;
}
export function fitText(box, min = 10, max = 900, limitH = 0){
  let lo = min, hi = max;
  for (let i = 0; i < 14; i++){
    const mid = (lo + hi) / 2;
    box.style.fontSize = mid + 'px';
    const tall = limitH ? box.offsetHeight > limitH : box.scrollHeight > box.clientHeight + 1;
    if (!tall && box.scrollWidth <= box.clientWidth + 1 && wordsInside(box)) lo = mid; else hi = mid;
  }
  box.style.fontSize = lo + 'px';
  return lo;
}
