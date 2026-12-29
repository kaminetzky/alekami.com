// The capitals of the page, cut out of straight strokes. Every letter is a handful of convex pieces that overlap,
// because the shadow of a convex block is simply the hull of its foot and its projected top.
// A letter is 1 high; w is how wide an E is, so the same face can be set wide on a laptop and narrow on a phone.
(function (root) {
  "use strict";
  const S = .24, B = .2, K = S / Math.SQRT2;                  // stems, the thinner cross strokes, half a diagonal cut
  const box = (x0, y0, x1, y1) => [x0, y0, x1, y0, x1, y1, x0, y1];
  const bar = (a, b, y0, c, d, y1) => [a, y0, b, y0, d, y1, c, y1];     // from a..b at height y0 to c..d at height y1
  const C = .17, corner = (x, y, dx, dy, c = C) => [x - dx * c, y, x, y + dy * c, x - dx * S, y + dy * c, x - dx * S, y];   // a stem's end with its shoulder cut off
  const FACE = {
    A: w => { const W = w * 1.14, c = W / 2, d = S * 1.1, a = d * .62; return [W, bar(c - a, c - a + d, 0, 0, d, 1), bar(c + a - d, c + a, 0, W - d, W, 1), box(W * .27, .64, W * .73, .82)]; },
    B: w => { const c = .13; return [w, box(0, 0, S, 1), box(0, 0, w - c, B), box(0, .41, w - .09, .59), box(0, 1 - B, w - c, 1), corner(w, 0, 1, 1, c), corner(w, 1, 1, -1, c), box(w - S, c, w, .37), box(w - S, .63, w, 1 - c), [w - S, .37, w, .37, w - .09, .5, w - S, .5], [w - S, .5, w - .09, .5, w, .63, w - S, .63]]; },
    D: w => [w, box(0, 0, S, 1), box(0, 0, w - C, B), box(0, 1 - B, w - C, 1), box(w - S, C, w, 1 - C), corner(w, 0, 1, 1), corner(w, 1, 1, -1)],
    E: w => [w, box(0, 0, S, 1), box(0, 0, w, B), box(0, .5 - B / 2, w * .93, .5 + B / 2), box(0, 1 - B, w, 1)],
    G: w => [w, box(0, C, S, 1 - C), box(C, 0, w - C, B), box(C, 1 - B, w - C, 1), corner(0, 0, -1, 1), corner(0, 1, -1, -1), corner(w, 0, 1, 1), box(w - S, C, w, .3), box(w * .52, .46, w, .64), box(w - S, .46, w, 1 - C), corner(w, 1, 1, -1)],
    H: w => [w, box(0, 0, S, 1), box(w - S, 0, w, 1), box(0, .5 - B / 2, w, .5 + B / 2)],
    I: () => [S, box(0, 0, S, 1)],
    K: w => { const W = w * 1.08, d = S * 1.34, j = S * .5; return [W, box(0, 0, S, 1), bar(W - .035 - d, W - .035, 0, j, j + d, .57), bar(j, j + d, .43, W - d, W, 1)]; },
    L: w => [w * .94, box(0, 0, S, 1), box(0, 1 - B * 1.08, w * .94, 1)],
    M: w => { const W = w * 1.28, d = S * 1.2, c = W / 2; return [W, box(0, 0, S, 1), box(W - S, 0, W, 1), bar(0, d, 0, c - d / 2, c + d / 2, .8), bar(W - d, W, 0, c - d / 2, c + d / 2, .8)]; },
    N: w => { const W = w * 1.08, d = S * 1.24; return [W, box(0, 0, S, 1), box(W - S, 0, W, 1), bar(0, d, 0, W - d, W, 1)]; },
    T: w => [w, box(0, 0, w, B), box(w / 2 - S / 2, 0, w / 2 + S / 2, 1)],
    U: w => [w, box(0, 0, S, 1 - C), box(w - S, 0, w, 1 - C), box(C, 1 - B, w - C, 1), corner(0, 1, -1, -1), corner(w, 1, 1, -1)],
    X: () => [1, [0, 0, K, 0, 1, 1 - K, 1, 1, 1 - K, 1, 0, K], [1, 0, 1, K, K, 1, 0, 1, 0, 1 - K, 1 - K, 0]],      // arms at 45 degrees: a true X frame
    Y: w => { const W = w * 1.1, d = S * 1.24, c = W / 2; return [W, bar(0, d, 0, c - S / 2, c + S / 2, .6), bar(W - d, W, 0, c - S / 2, c + S / 2, .6), box(c - S / 2, .55, c + S / 2, 1)]; },
    Z: w => { const d = S * 1.36; return [w, box(0, 0, w, B), box(0, 1 - B, w, 1), bar(w - d, w, B - .01, 0, d, 1 - B + .01)]; }
  };
  // On a phone Z and K stand a little apart, so the lamp above them always sends a clear ray through and not a hairline that comes and goes.
  const KERN = { AL: -.05, KA: -.07, AM: -.05, KY: -.05, ET: -.05, TZ: -.05 }, NARROW = { ...KERN, ZK: .07 };
  const clockwise = p => { let a = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } if (a > 0) return p; const r = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]); return r; };
  // Set a line of capitals 1 high: { width, letters: [{ c, x, width, parts }] }.
  function line(text, w, gap) {
    const letters = [], kern = w < .7 ? NARROW : KERN; let x = 0;
    for (let i = 0; i < text.length; i++) {
      const c = text[i]; if (c === " ") { x += .4; continue; }
      const [width, ...parts] = FACE[c](w); letters.push({ c, x, width, parts: parts.map(clockwise) });
      x += width + (i < text.length - 1 ? gap + (kern[c + text[i + 1]] || 0) : 0);
    }
    return { width: x, letters };
  }
  root.LETTERS = { line, K, X: FACE.X().slice(1).map(clockwise) };
})(typeof self !== "undefined" ? self : globalThis);
