// What is printed on a slip, by the kind of work it is: a ticket (a coloured header, a reference box, three lines and
// a perforated stub), an invoice (a title, a mark, rows with amounts, a ruled total), an order (a checklist), a rota
// (a grid with a few shifts filled) or a letter (a title and a ragged paragraph). u runs across the sheet 0..1, v down
// it from its head 0..1; W and L are its width and length in pixels, so every rule stays about a pixel wide.
export const DOC = { TICKET: 0, INVOICE: 1, ORDER: 2, ROTA: 3, LETTER: 4 };

export const SLIP_PRINT = /* glsl */`
float pr_line(float v, float y0, float L, float w){ return 1.0 - smoothstep(w * 0.5 - 0.35, w * 0.5 + 0.55, abs(v - y0) * L); }
float pr_span(float u, float a, float b){ return step(a, u) * step(u, b); }
float pr_box(vec2 p, vec2 c, vec2 h){ vec2 d = abs(p - c) - h; return max(d.x, d.y); }

// returns (ink, accent fill): how much print covers this point, and how much of the tool's colour band
vec2 slipPrint(float doc, float u, float v, float W, float L, float seed){
  float ink = 0.0, acc = 0.0;
  float detail = smoothstep(9.0, 15.0, L * 0.5);                 // small sheets keep only the boldest marks
  float lw = 0.95;
  if (doc < 0.5){
    acc = step(v, 0.16);
    ink = max(ink, pr_line(v, 0.16, L, 0.8) * 0.7);
    vec2 p = vec2(u * W, v * L);
    ink = max(ink, step(abs(pr_box(p, vec2(0.2 * W, 0.29 * L), vec2(0.07 * W + 1.2, 0.05 * L + 1.0))), 0.6) * detail);
    ink = max(ink, pr_line(v, 0.29, L, lw) * pr_span(u, 0.36, 0.82));
    ink = max(ink, pr_line(v, 0.42, L, lw) * pr_span(u, 0.14, 0.86) * detail);
    ink = max(ink, pr_line(v, 0.53, L, lw) * pr_span(u, 0.14, 0.62) * detail);
    ink = max(ink, pr_line(v, 0.64, L, lw) * pr_span(u, 0.14, 0.74) * detail);
    ink = max(ink, pr_line(v, 0.8, L, 0.8) * step(0.5, fract(u * W / 3.2)) * 0.8);   // the perforation
    ink = max(ink, pr_line(v, 0.9, L, lw) * pr_span(u, 0.14, 0.4) * detail);
  } else if (doc < 1.5){
    ink = max(ink, pr_line(v, 0.15, L, 1.6) * pr_span(u, 0.14, 0.5));
    vec2 p = vec2(u * W, v * L);
    acc = step(pr_box(p, vec2(0.8 * W, 0.15 * L), vec2(0.07 * W + 1.0, 0.06 * L + 0.8)), 0.0) * step(0.4, detail);
    for (int i = 0; i < 3; i++){
      float y = 0.34 + float(i) * 0.11;
      ink = max(ink, pr_line(v, y, L, lw) * (pr_span(u, 0.14, 0.52 - 0.08 * float(i)) + pr_span(u, 0.7, 0.86)) * detail);
    }
    ink = max(ink, pr_line(v, 0.7, L, 0.8) * pr_span(u, 0.14, 0.86));
    ink = max(ink, pr_line(v, 0.79, L, 1.6) * pr_span(u, 0.6, 0.86));
    ink = max(ink, pr_line(v, 0.79, L, lw) * pr_span(u, 0.14, 0.34) * detail);
  } else if (doc < 2.5){
    ink = max(ink, pr_line(v, 0.14, L, 1.5) * pr_span(u, 0.14, 0.58));
    acc = step(v, 0.06);
    for (int i = 0; i < 4; i++){
      float y = 0.32 + float(i) * 0.15;
      vec2 p = vec2(u * W, v * L);
      float bx = abs(pr_box(p, vec2(0.2 * W, y * L), vec2(1.9, 1.9)));
      ink = max(ink, step(bx, 0.55) * detail);
      if (float(i) < 2.0 + step(0.5, seed)) ink = max(ink, step(pr_box(p, vec2(0.2 * W, y * L), vec2(0.9, 0.9)), 0.0) * detail);
      ink = max(ink, pr_line(v, y, L, lw) * pr_span(u, 0.34, 0.6 + 0.24 * fract(seed * 7.0 + float(i) * 0.37)));
    }
  } else if (doc < 3.5){
    ink = max(ink, pr_line(v, 0.13, L, 1.5) * pr_span(u, 0.14, 0.5));
    float gx = (u - 0.14) / 0.72, gy = (v - 0.27) / 0.6;
    if (gx > 0.0 && gx < 1.0 && gy > 0.0 && gy < 1.0){
      vec2 cell = floor(vec2(gx * 4.0, gy * 3.0));
      float f = fract(sin(dot(cell + seed * 9.0, vec2(12.9898, 78.233))) * 43758.5453);
      acc = step(0.66, f) * 0.8;
      vec2 g = abs(fract(vec2(gx * 4.0, gy * 3.0) + 0.5) - 0.5) * vec2(0.72 * W / 4.0, 0.6 * L / 3.0);
      ink = max(ink, (1.0 - smoothstep(0.2, 0.9, min(g.x, g.y))) * 0.4 * detail);
    }
    float ex = min(abs(gx), abs(gx - 1.0)) * 0.72 * W, ey = min(abs(gy), abs(gy - 1.0)) * 0.6 * L;
    ink = max(ink, (1.0 - smoothstep(0.3, 1.0, ex)) * step(-0.01, gy) * step(gy, 1.01) * 0.6);
    ink = max(ink, (1.0 - smoothstep(0.3, 1.0, ey)) * step(-0.01, gx) * step(gx, 1.01) * 0.6);
  } else {
    ink = max(ink, pr_line(v, 0.15, L, 1.5) * pr_span(u, 0.14, 0.62));
    for (int i = 0; i < 5; i++){
      float y = 0.32 + float(i) * 0.11;
      float r = 0.86 - 0.22 * fract(seed * 5.3 + float(i) * 0.61) * step(0.5, fract(float(i) * 0.5 + 0.25));
      ink = max(ink, pr_line(v, y, L, lw) * pr_span(u, 0.14, float(i) == 4.0 ? 0.5 : r) * (i == 0 ? 1.0 : detail));
    }
  }
  return vec2(ink, acc);
}`;
