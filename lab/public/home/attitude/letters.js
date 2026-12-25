// The lettering, drawn for this page. Every letter of the name is made of straight strokes, so each one is a list of corner points.
// w and h are the size of a letter, s the width of an upright stroke, t the height of a level one. y runs down from the cap line.
const LETTERS = (() => {
  // Width in units, then how much of the normal gap the letter needs on its left and on its right. Open shapes sit closer.
  const SET = {
    A: [1.16, .5, .5], L: [.86, 1, .42], E: [.9, 1, .62], X: [1.14, .5, .5], K: [1.12, 1, .5], M: [1.5, 1, 1],
    I: [0, 1, 1], N: [1.14, 1, 1], T: [.96, .55, .55], Z: [.94, .7, .7], Y: [1.14, .45, .45],
    D: [1, 1, .9], G: [1, .9, .9], H: [1.02, 1, 1], U: [1, 1, 1], B: [1, 1, .9],
  };
  const NOTCH = 1.02; // where the notch of the M starts, in stems
  const cut = (w, s, c) => Math.min(c * .5, (w - 2 * s) * .36); // inner corners follow the outer ones, as far as there is room
  const SHAPE = {
    I: (w, h, s) => [[[0, 0], [s, 0], [s, h], [0, h]]],
    L: (w, h, s, t) => [[[0, 0], [s, 0], [s, h - t], [w, h - t], [w, h], [0, h]]],
    T: (w, h, s, t) => [[[0, 0], [w, 0], [w, t], [(w + s) / 2, t], [(w + s) / 2, h], [(w - s) / 2, h], [(w - s) / 2, t], [0, t]]],
    // The middle bar sits astride the middle of the letter, where the horizon comes to rest.
    E: (w, h, s, t) => { const m = w * .94, a = (h - t) / 2; return [[[0, 0], [w, 0], [w, t], [s, t], [s, a], [m, a], [m, a + t], [s, a + t], [s, h - t], [w, h - t], [w, h], [0, h]]]; },
    Z: (w, h, s, t) => { const d = s * 1.06; return [[[0, 0], [w, 0], [w, t], [d, h - t], [w, h - t], [w, h], [0, h], [0, h - t], [w - d, t], [0, t]]]; },
    N: (w, h, s) => { const d = s * 1.02, y = h * (w - s - d) / (w - d); return [[[0, 0], [d, 0], [w - s, y], [w - s, 0], [w, 0], [w, h], [w - d, h], [s, h - y], [s, h], [0, h]]]; },
    // The notch of the M ends exactly in the middle of its height.
    M: (w, h, s) => {
      const d = s * NOTCH, v = h / 2, k = (w / 2 - d) / v, f = s * .4, y = h - (w / 2 - f / 2 - s) / k;
      return [[[0, 0], [d, 0], [w / 2, v], [w - d, 0], [w, 0], [w, h], [w - s, h], [w - s, y], [w / 2 + f / 2, h], [w / 2 - f / 2, h], [s, y], [s, h], [0, h]]];
    },
    K: (w, h, s) => {
      const d = s * 1.06, x = s + d * .6, k = (w - x) / (h / 2), y = (w - d - s) / k;
      return [[[0, 0], [s, 0], [s, y], [w - d, 0], [w, 0], [x, h / 2], [w, h], [w - d, h], [s, h - y], [s, h], [0, h]]];
    },
    X: (w, h, s) => { const d = s * 1.02, y = h * (w / 2 - d) / (w - d), x = (w - d) / 2; return [[[0, 0], [d, 0], [w / 2, y], [w - d, 0], [w, 0], [w - x, h / 2], [w, h], [w - d, h], [w / 2, h - y], [d, h], [0, h], [x, h / 2]]]; },
    Y: (w, h, s) => { const d = s * 1.02, y = h * .56, a = (w - s) / 2, v = y * (w / 2 - d) / a; return [[[0, 0], [d, 0], [w / 2, v], [w - d, 0], [w, 0], [(w + s) / 2, y], [(w + s) / 2, h], [(w - s) / 2, h], [(w - s) / 2, y]]]; },
    A: (w, h, s, t) => {
      const d = s * .96, p = s * 1.2, a = (w - p) / 2, b0 = h * .7, b1 = b0 + t * .8, inner = y => d + a * (1 - y / h), top = h * (1 - (w / 2 - d) / a);
      return [
        [[a, 0], [a + p, 0], [w, h], [w - d, h], [w - inner(b1), b1], [inner(b1), b1], [d, h], [0, h]],
        [[w / 2, top], [inner(b0), b0], [w - inner(b0), b0]],
      ];
    },
    // Only the links need these. Round corners are cut, so they stay straight too.
    H: (w, h, s, t) => { const a = (h - t) / 2; return [[[0, 0], [s, 0], [s, a], [w - s, a], [w - s, 0], [w, 0], [w, h], [w - s, h], [w - s, a + t], [s, a + t], [s, h], [0, h]]]; },
    U: (w, h, s, t) => { const c = s * .7, i = cut(w, s, c); return [[[0, 0], [s, 0], [s, h - t - i], [s + i, h - t], [w - s - i, h - t], [w - s, h - t - i], [w - s, 0], [w, 0], [w, h - c], [w - c, h], [c, h], [0, h - c]]]; },
    D: (w, h, s, t) => { const c = s * .8, i = cut(w, s, c); return [[[0, 0], [w - c, 0], [w, c], [w, h - c], [w - c, h], [0, h]], [[s, t], [w - s - i, t], [w - s, t + i], [w - s, h - t - i], [w - s - i, h - t], [s, h - t]]]; },
    B: (w, h, s, t) => {
      const c = s * .7, i = cut(w, s, c), m = h / 2, a = m - t / 2, b = m + t / 2, n = s * .45;
      return [[[0, 0], [w - c, 0], [w, c], [w, m - n - 1e-3], [w - n, m], [w, m + n], [w, h - c], [w - c, h], [0, h]],
        [[s, t], [w - s - i, t], [w - s, t + i], [w - s, a - i], [w - s - i, a], [s, a]], [[s, b], [w - s - i, b], [w - s, b + i], [w - s, h - t - i], [w - s - i, h - t], [s, h - t]]];
    },
    G: (w, h, s, t) => {
      const c = s * .7, i = cut(w, s, c), g = h * .47;
      return [[[c, 0], [w - c, 0], [w, c], [w, h * .34], [w - s, h * .34], [w - s, t + i], [w - s - i, t], [s + i, t], [s, t + i], [s, h - t - i], [s + i, h - t], [w - s - i, h - t], [w - s, h - t - i], [w - s, g + t], [w / 2, g + t], [w / 2, g], [w, g], [w, h - c], [w - c, h], [c, h], [0, h - c], [0, c]]];
    },
  };
  // Sets one line so that it fills the width. sigma is the weight, gap the space between two upright strokes, both in terms of a unit.
  // With centre, the word space is chosen so that the middle of that letter is the middle of the line. Strokes and letters sit on whole pixels.
  function line(text, width, h, { sigma = .4, gap = .36, space = .56, centre = "", unit = 0 } = {}) {
    const run = (u, each) => {
      const s = sigma * u; let x = 0, prev = null;
      for (const c of text) {
        if (c === " ") { x += space * u; prev = null; continue; }
        if (prev) x += gap * s * (SET[prev][2] + SET[c][1]) / 2;
        const w = (SET[c][0] || sigma) * u;
        each?.(c, x, w, s); x += w; prev = c;
      }
      return x;
    };
    if (centre) { let m = 0; space = 0; const all = run(1, (c, x, w) => { if (c === centre) m = x + w / 2; }); space = all - 2 * m; }
    const R = Math.round, u = unit || width / run(1), s = Math.max(1, R(sigma * u)), t = R(Math.min(s, h * .2)), polys = [], at = {};
    run(u, (c, x, w) => { x = R(x); w = R(w); at[c] = [x, w]; for (const p of SHAPE[c](w, h, s, t)) polys.push(p.map(([a, b]) => [x + a, b])); });
    return { polys, at, u, s, t, h, width: unit ? R(run(u)) : width, space };
  }
  // Digits for the pitch marks: strokes on a grid of 4 by 8.
  const DIGIT = ["M1 0H3L4 1V7L3 8H1L0 7V1z", "M.4 1.7L2.4 0V8.8", "M0 2V1L1 0H3L4 1V3L0 7V8H4.8", "M-.8 0H4L2 3H3L4 4V7L3 8H1L0 7V6", "M3 8.8V0L0 5V6H4.8", "M4.8 0H0V3H3L4 4V7L3 8H-.8",
    "M4 2V1L3 0H1L0 1V7L1 8H3L4 7V4L3 3H0", "M-.8 0H4V1L1.5 8.8", "M1 0H3L4 1V3L3 4H1L0 5V7L1 8H3L4 7V5L3 4H1L0 3V1z", "M0 6V7L1 8H3L4 7V1L3 0H1L0 1V4L1 5H4"];
  return { line, DIGIT, NOTCH };
})();
if (typeof module !== "undefined") module.exports = LETTERS;
