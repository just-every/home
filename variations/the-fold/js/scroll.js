// The page position as story time t: each beat's section starts its beat when its top reaches the top of the
// window; the close settles (t 5.6) as its section arrives. Between them, while "what stays yours" (keep) passes over
// the folded sheet, the story holds at 5. The words are ordinary sections over a sticky stage.
export function createScroll(beats, keep) {
  let anchors = [];
  function measure() {
    const vh = innerHeight;
    const tops = beats.map((b) => b.getBoundingClientRect().top + scrollY);
    anchors = tops.slice(0, 5).map((top, i) => [top, i]);
    anchors.push([keep.getBoundingClientRect().top + scrollY - vh * 0.95, 5], [tops[5] - vh * 0.95, 5], [tops[5], 5.6]);
  }
  measure();
  return {
    measure,
    t() {
      const y = scrollY;
      if (y <= anchors[0][0]) return 0;
      for (let i = 0; i < anchors.length - 1; i++) {
        const [y0, t0] = anchors[i], [y1, t1] = anchors[i + 1];
        if (y <= y1) return t0 + (t1 - t0) * (y - y0) / Math.max(1, y1 - y0);
      }
      return anchors[anchors.length - 1][1];
    },
    // the scroll position where story time reaches t (for the click that unfolds the sheet)
    yAt(t) {
      for (let i = 0; i < anchors.length - 1; i++) {
        const [y0, t0] = anchors[i], [y1, t1] = anchors[i + 1];
        if (t <= t1 && t1 > t0) return y0 + (y1 - y0) * (t - t0) / (t1 - t0);
      }
      return anchors[anchors.length - 1][0];
    },
  };
}
