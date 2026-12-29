// The two links in the hand of the name: straight strokes only, corners cut off. Gives an outline for an SVG (non zero winding, holes run the other way).
const quad = (x0, x1, y0, X0, X1, y1) => [[x0, y0], [x1, y0], [X1, y1], [X0, y1]], K = .45, hole = p => Object.assign(p, { hole: true });
const box = (x0, x1, y0, y1, k) => [[x0, y0], [x1 - k, y0], [x1, y0 + k], [x1, y1 - k], [x1 - k, y1], [x0, y1]];
const HAND = {
  L: (w, s, b) => [quad(0, s, 0, 0, s, 1), quad(0, w, 0, 0, w, b)],
  I: (w, s) => [quad(0, s, 0, 0, s, 1)],
  N: (w, s) => [quad(0, s, 0, 0, s, 1), quad(w - s, w, 0, w - s, w, 1), quad(w - s * 1.18, w, 0, 0, s * 1.18, 1)],
  K: (w, s) => [quad(0, s, 0, 0, s, 1), quad(s * .4, s * 1.45, .27, w - s * 1.24, w, 1), quad(w - s * 1.2, w + s * .06, 0, .42 * w - s * .16, .42 * w + s * .72, .62)],
  E: (w, s, b) => [quad(0, s, 0, 0, s, 1), quad(0, w, 0, 0, w, b), quad(0, w * .92, .5 - b / 2, 0, w * .92, .5 + b / 2), quad(0, w, 1 - b, 0, w, 1)],
  T: (w, s, b) => [quad(0, w, 1 - b, 0, w, 1), quad(w / 2 - s / 2, w / 2 + s / 2, 0, w / 2 - s / 2, w / 2 + s / 2, 1)],
  D: (w, s, b, c) => [box(0, w, 0, 1, c), hole(box(s, w - s, b, 1 - b, c * K))],
  U: (w, s, b, c) => [[[0, 1], [0, c], [c, 0], [w - c, 0], [w, c], [w, 1], [w - s, 1], [w - s, b + c * K], [w - s - c * K, b], [s + c * K, b], [s, b + c * K], [s, 1]]],
  G: (w, s, b, c) => { const k = c * K, m = .53; return [[[w, m], [w, c], [w - c, 0], [c, 0], [0, c], [0, 1 - c], [c, 1], [w - c, 1], [w, 1 - c], [w, .69], [w - s, .69], [w - s, 1 - b - k], [w - s - k, 1 - b], [s + k, 1 - b], [s, 1 - b - k], [s, b + k], [s + k, b], [w - s - k, b], [w - s, b + k], [w - s, m - b], [w * .53, m - b], [w * .53, m]]]; },
  H: (w, s, b) => [quad(0, s, 0, 0, s, 1), quad(w - s, w, 0, w - s, w, 1), quad(0, w, .5 - b / 2, 0, w, .5 + b / 2)],
  B: (w, s, b, c) => { const q = c * .75, d = w * .05, m = .51; return [[[0, 0], [w - c, 0], [w, c], [w, m - q], [w - q * .8, m], [w - d, m + q * .8], [w - d, 1 - c], [w - d - c, 1], [0, 1]], hole(box(s, w - s, b, m - b / 2, c * .3)), hole(box(s, w - s - d, m + b / 2, 1 - b, c * .3))]; },
};
const WIDE = { L: .47, E: .5, K: .61, N: .61, T: .55, D: .59, U: .59, G: .59, H: .6, B: .59 };
const area = p => p.reduce((t, a, i) => { const b = p[(i + 1) % p.length]; return t + a[0] * b[1] - b[0] * a[1]; }, 0);
// x, y: foot of the first letter. Returns { path, width }
export function words(text, x, y, high, { s = .195, b = .165, gap = .125, c = .17 } = {}, digits = 2) {
  let p = "", u = 0; for (const ch of text) { const w = ch === "I" ? s : WIDE[ch]; for (const q of HAND[ch](w, s, b, c)) p += "M" + (area(q) > 0 === !q.hole ? q : [...q].reverse()).map(([a, v]) => `${+(x + (u + a) * high).toFixed(digits)} ${+(y - v * high).toFixed(digits)}`).join("L") + "z"; u += w + gap; }
  return { path: p, width: (u - gap) * high };
}
