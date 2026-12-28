// The name in straight bars, after the American rule for the marks on an aircraft (14 CFR 45.29): even strokes, square
// ends, M wider than the rest, gaps a quarter of a letter. Narrower and heavier than the rule, because it is a poster.
// A piece is what one drone carries: a quad of four corners, given around its middle, in units of the letter height.
const LETTERS = (function () {
  const OVER = .02;                                                  // pieces of one ink reach a little into each other: no seams
  // Two ways to draw a bar: upright or leaning with level ends, and lying.
  const up = (a0, a1, ya, b0, b1, yb, n) => ({ q: [[a0, ya], [a1, ya], [b1, yb], [b0, yb]], n });
  const flat = (x0, x1, y0, y1, n) => ({ q: [[x0, y0], [x0, y1], [x1, y1], [x1, y0]], n });
  function glyphs(w, s) {
    const h = s * .86, d = s * 1.06, c = w / 2, m = w * 1.36, e = h * .5, M = m / 2, z = s * 1.4;
    const stem = (x, n = 3) => up(x, x + s, 0, x, x + s, 1, n);
    // The K: the arm leaves the stem at .45 exactly as wide as the stem, and the leg ends on the outer edge of the arm.
    const J = .45, r = (w - s) / (1 - J), f = (w - d - s) / J, top = (w - s + J * r) / (f + r), tx = w - f * top;
    const K = [stem(0), up(0, s, J, w - d, w, 1, 3), up(w - d, w, 0, tx - d, tx, top, 2)];
    const a = w * 1.14, A = [up(0, d, 0, a / 2 - d / 2, a / 2 + d / 2, 1, 3), up(a - d, a, 0, a / 2 - d / 2, a / 2 + d / 2, 1, 3), flat(d * .8, a - d * .8, .15, .15 + h * .86, 1)];
    const E = [stem(0), flat(e, w * .96, 0, h, 2), flat(e, w * .88, .5 - h / 2, .5 + h / 2, 1), flat(e, w * .96, 1 - h, 1, 2)];
    return {
      A: [a, A], E: [w * .96, E], K: [w, K], I: [s, [stem(0)]],
      L: [w * .92, [stem(0), flat(e, w * .92, 0, h, 2)]],
      X: [w, [up(0, d, 0, w - d, w, 1, 4), up(w - d, w, 0, 0, d, 1, 4)]],
      M: [m, [stem(0), stem(m - s), up(M - d / 2, M + d / 2, .22, 0, d, 1, 3), up(M - d / 2, M + d / 2, .22, m - d, m, 1, 3)]],
      N: [w, [stem(0), stem(w - s), up(w - d, w, 0, 0, d, 1, 3)]],
      T: [w * .94, [up(w * .47 - s / 2, w * .47 + s / 2, 0, w * .47 - s / 2, w * .47 + s / 2, 1 - e, 3), flat(0, w * .94, 1 - h, 1, 3)]],
      Y: [w, [up(c - s / 2, c + s / 2, 0, c - s / 2, c + s / 2, .42, 1), up(c - s / 2, c + s / 2, .4, 0, d, 1, 2), up(c - s / 2, c + s / 2, .4, w - d, w, 1, 2)]],
      Z: [w * .96, [flat(0, w * .96, 0, h, 2), flat(0, w * .96, 1 - h, 1, 2), up(0, z, h - .015, w * .96 - z, w * .96, 1 - h + .015, 3)]],
    };
  }
  const cut = ({ q: [a, b, c, d], n }) => {
    const at = (p, r, t) => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t], o = OVER / Math.hypot(d[0] - a[0], d[1] - a[1]), out = [];
    for (let i = 0; i < n; i++) { const t = Math.max(0, i / n - o), u = Math.min(1, (i + 1) / n + o); out.push([at(a, d, t), at(b, c, t), at(b, c, u), at(a, d, u)]); }
    return out;
  };
  // Close pairs whose shapes leave a hole between them stand closer.
  const KERN = { LE: .12, KA: -.35, EX: -.2, AM: -.1, ET: -.1, ZK: .05, KY: -.4, AL: -.1 };
  // One word, `w` letters wide and `s` strokes heavy: { width, pieces: [{ x, y, q: [8 numbers], from, to, lying }] }, y up from the
  // foot. from, to: how many pieces of the same bar come before and after this one.
  function word(text, w, s, gap = w / 4) {
    const G = glyphs(w, s), pieces = [];
    let x = 0;
    [...text].forEach((ch, i) => {
      if (ch === " ") { x += w * .45; return; }
      const [wide, bars] = G[ch];
      for (const bar of bars) cut(bar).forEach((p, j) => {
        const mx = (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, my = (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4;
        pieces.push({ x: x + mx, y: my, q: p.flatMap(([a, b]) => [a - mx, b - my]), from: j, to: bar.n - 1 - j, lying: Math.abs(bar.q[3][0] - bar.q[0][0]) > Math.abs(bar.q[3][1] - bar.q[0][1]) });
      });
      x += wide + (i < text.length - 1 ? gap * (1 + (KERN[ch + text[i + 1]] || 0)) : 0);
    });
    return { width: x, pieces };
  }
  return { word };
})();
if (typeof module !== "undefined") module.exports = LETTERS;
