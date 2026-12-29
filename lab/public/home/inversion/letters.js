// The name as a skyline. Every letter is made of straight strokes and most sides are upright, because a mirage
// moves things only up and down: upright sides stay upright whatever the air does.
// Shapes are lists of corner points, y runs up from the feet (0) to the roof (1), x is in pixels.
const SHAPES = {
  // width in units, then the share of the normal gap it needs left and right
  A: [1.1, .56, .56, (w, s, t) => { const f = s * 1.16, a = (w - f) / 2, d = s * .98, inn = y => d + a * y, b = .2, c = b + t * .84, top = (w / 2 - d) / a;
    return [[[0, 0], [d, 0], [inn(b), b], [w - inn(b), b], [w - d, 0], [w, 0], [a + f, 1], [a, 1]], [[inn(c), c], [w - inn(c), c], [w / 2, top]]]; }],
  L: [.86, 1, .3, (w, s, t) => [[[0, 0], [w, 0], [w, t], [s, t], [s, 1], [0, 1]]]],
  E: [.92, 1, .95, (w, s, t) => { const a = .5 - t * .44, b = a + t, m = w * .93; return [[[0, 0], [w, 0], [w, t], [s, t], [s, a], [m, a], [m, b], [s, b], [s, 1 - t], [w, 1 - t], [w, 1], [0, 1]]]; }],
  X: [1.12, .58, .58, (w, s) => { const d = s * 1.04, x = (w - d) / 2, y = (w / 2 - d) / (w - d); return [[[0, 0], [d, 0], [w / 2, y], [w - d, 0], [w, 0], [w - x, .5], [w, 1], [w - d, 1], [w / 2, 1 - y], [d, 1], [0, 1], [x, .5]]]; }],
  K: [1.1, 1, .58, (w, s) => { const d = s * 1.06, x = s + d * .55, k = (w - x) / .5, y = (w - d - s) / k; return [[[0, 0], [s, 0], [s, y], [w - d, 0], [w, 0], [x, .5], [w, 1], [w - d, 1], [s, 1 - y], [s, 1], [0, 1]]]; }],
  M: [1.46, 1, 1, (w, s) => { const d = s * 1.02, v = .36, f = s * .5, k = (w / 2 - d) / (1 - v), y = (w / 2 - f / 2 - s) / k; return [[[0, 0], [s, 0], [s, y], [w / 2 - f / 2, 0], [w / 2 + f / 2, 0], [w - s, y], [w - s, 0], [w, 0], [w, 1], [w - d, 1], [w / 2, v], [d, 1], [0, 1]]]; }],
  I: [0, 1, 1, (w, s) => [[[0, 0], [s, 0], [s, 1], [0, 1]]]],
  N: [1.12, 1, 1, (w, s) => { const d = s * 1.02, y = (w - s - d) / (w - d); return [[[0, 0], [s, 0], [s, y], [w - d, 0], [w, 0], [w, 1], [w - s, 1], [w - s, 1 - y], [d, 1], [0, 1]]]; }],
  T: [.94, .85, .85, (w, s, t) => [[[(w - s) / 2, 0], [(w + s) / 2, 0], [(w + s) / 2, 1 - t], [w, 1 - t], [w, 1], [0, 1], [0, 1 - t], [(w - s) / 2, 1 - t]]]],
  Z: [.94, .95, .95, (w, s, t) => { const d = s * 1.08; return [[[0, 0], [w, 0], [w, t], [d, t], [w, 1 - t], [w, 1], [0, 1], [0, 1 - t], [w - d, 1 - t], [0, t]]]; }],
  Y: [1.12, .58, .58, (w, s) => { const d = s * 1.03, y = .42, a = (w - s) / 2, v = 1 - (1 - y) * (w / 2 - d) / a; return [[[a, 0], [a + s, 0], [a + s, y], [w, 1], [w - d, 1], [w / 2, v], [d, 1], [0, 1], [a, y]]]; }],
};
// One line of text, exactly `width` wide. Strokes and letters start on whole pixels, so upright sides are razor sharp.
// ratio: stem to unit, t: thickness of level strokes as a share of the height.
export function setLine(text, width, { ratio = .43, gap = .3, space = .62, t = .165 } = {}) {
  const run = (u, s, out, f = 1) => {
    let x = 0, prev = null;
    for (const c of text) {
      if (c === " ") { if (out) out.space = (x + space * u / 2) * f; x += space * u; prev = null; continue; }
      const L = SHAPES[c], w = c === "I" ? s : L[0] * u;
      if (prev) x += gap * s * (SHAPES[prev][2] + L[1]) / 2;
      if (out) { const x0 = Math.round(x * f), w1 = c === "I" ? s : Math.round((x + w) * f) - x0; L[3](w1, s, t).forEach((p, i) => { const q = p.map(c => [c[0] + x0, c[1]]); q.hole = i > 0; out.push(q); }); }
      x += w; prev = c;
    }
    return x;
  };
  let lo = 1, hi = width; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; run(m, ratio * m) < width ? lo = m : hi = m; }
  // The stem on whole pixels makes the line a hair too long or short: that is spread over all letters.
  const polys = [], stem = Math.round(ratio * lo); run(lo, stem, polys, width / run(lo, stem));
  return { polys, space: polys.space };
}
// Coverage of the lines, w pixels wide and rows high. Each line has x, y0 and y1 (as shares of the whole height).
// Exact to the side, sampled in height: the shader does the filtering in height, because only there anything is stretched.
export function raster(lines, w, rows) {
  const out = new Uint8Array(w * rows), xs = [], acc = new Float32Array(w + 2);
  for (let r = 0; r < rows; r++) {
    const y = (r + .5) / rows; acc.fill(0); let any = false;
    for (const L of lines) {
      const v = (y - L.y0) / (L.y1 - L.y0); if (v <= 0 || v >= 1) continue;
      any = true;
      for (const P of L.polys) {
        xs.length = 0;
        for (let i = 0, n = P.length; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if ((a[1] > v) !== (b[1] > v)) xs.push(a[0] + (v - a[1]) * (b[0] - a[0]) / (b[1] - a[1]) + L.x); }
        xs.sort((p, q) => p - q);
        const sign = P.hole ? -1 : 1;
        for (let i = 0; i + 1 < xs.length; i += 2) { span(acc, xs[i], sign, w); span(acc, xs[i + 1], -sign, w); }
      }
    }
    if (!any) continue;
    let sum = 0; for (let x = 0, o = r * w; x < w; x++) { sum += acc[x]; out[o + x] = Math.round(255 * Math.min(1, Math.max(0, sum))); }
  }
  return out;
}
function span(acc, x, s, w) { if (x < 0) x = 0; if (x > w) x = w; const i = Math.floor(x), f = x - i; acc[i] += s * (1 - f); acc[i + 1] += s * f; }
