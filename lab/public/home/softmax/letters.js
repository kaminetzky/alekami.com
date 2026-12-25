// The alphabet, drawn for this page as cut paper. A letter is never scaled: every one is built anew for the width and the height it
// gets, so uprights keep the weight s, level strokes keep the weight t, and round corners stay round.
// glyph(ctx, letter, x, y, w, h, s, t) adds the letter to the current path (to be filled with the nonzero rule).
const glyph = (() => {
  const K = .5523;
  let c, X, Y;
  // A closed outline. Each corner is [x, y, rx, ry], a radius of nothing is a sharp corner. Every outline is walked the same way
  // round, so that overlapping strokes melt together, and holes are walked the other way.
  function outline(pts, hole) {
    let area = 0; const n = pts.length;
    for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    if (area > 0 === !!hole) pts = pts.slice().reverse();
    for (let i = 0; i < n; i++) {
      const p = pts[i], rx = p[2] || 0, ry = p[3] || 0;
      if (!(rx > .01 && ry > .01)) { i ? c.lineTo(X + p[0], Y + p[1]) : c.moveTo(X + p[0], Y + p[1]); continue; }
      const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], ux = Math.sign(a[0] - p[0]) * rx, uy = Math.sign(a[1] - p[1]) * ry, vx = Math.sign(b[0] - p[0]) * rx, vy = Math.sign(b[1] - p[1]) * ry;
      i ? c.lineTo(X + p[0] + ux, Y + p[1] + uy) : c.moveTo(X + p[0] + ux, Y + p[1] + uy);
      c.bezierCurveTo(X + p[0] + ux * (1 - K), Y + p[1] + uy * (1 - K), X + p[0] + vx * (1 - K), Y + p[1] + vy * (1 - K), X + p[0] + vx, Y + p[1] + vy);
    }
    c.closePath();
  }
  const box = (x0, y0, x1, y1) => outline([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
  // A slanted stroke with level ends: its left edge runs from (x0, y0) to (x1, y1), d is its width measured level.
  const slant = (x0, y0, x1, y1, d) => outline([[x0, y0], [x0 + d, y0], [x1 + d, y1], [x1, y1]]);
  // How wide a stroke is, measured level, when it moves dx to the side over dy: as heavy as an upright when steep, as a bar when flat.
  const across = (s, t, dx, dy) => Math.hypot(s, t * dx / dy);
  // A bent band: pts is the middle line, made of level and upright runs. Outer corners get the radii, inner ones what is left of them.
  function bend(pts, s, t, rx, ry) {
    const L = [], R = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const p = pts[i], a = pts[i - 1], b = pts[i + 1], q = [[a, p], [p, b]].map(([m, o]) => m && o ? [Math.sign(o[0] - m[0]), Math.sign(o[1] - m[1])] : null);
      const u = q[0] || q[1], v = q[1] || q[0], turn = u[0] * v[1] - u[1] * v[0];
      const ox = (u[1] || v[1]) * s / 2, oy = (u[0] || v[0]) * t / 2; // to the right of the way: (-dy, dx)
      const inner = [Math.max(rx - s, rx * .16), Math.max(ry - t, ry * .16)], side = k => { const o = turn * k < 0; return turn ? (o ? [rx, ry] : inner) : [0, 0]; };
      R.push([p[0] - ox, p[1] + oy, ...side(1)]); L.push([p[0] + ox, p[1] - oy, ...side(-1)]);
    }
    outline(R.concat(L.reverse()));
  }
  // A closed bowl. square: the two corners on the left are sharp because they sit on a stem.
  function bowl(x0, y0, x1, y1, s, t, rx, ry, square) {
    const f = square ? 0 : 1, ix = Math.max(rx - s, rx * .16), iy = Math.max(ry - t, ry * .16);
    outline([[x0, y0, rx * f, ry * f], [x1, y0, rx, ry], [x1, y1, rx, ry], [x0, y1, rx * f, ry * f]]);
    outline([[x0 + s, y0 + t, ix * f, iy * f], [x1 - s, y0 + t, ix, iy], [x1 - s, y1 - t, ix, iy], [x0 + s, y1 - t, ix * f, iy * f]], true);
  }
  const DRAW = {
    A(w, h, s, t) { const low = Math.min(1, Math.max(.62, h / w)), d = across(s * .98 * low, t * low, w * .34, h), a = (w - d * 1.12) / 2, y = Math.min(h * .72, h - t * 2.05), at = q => a * (1 - q / h); t *= Math.min(1, .3 + low * .7); slant(a, 0, 0, h, d); slant(w - a - d, 0, w - d, h, d); outline([[at(y) + d / 2, y], [w - at(y) - d / 2, y], [w - at(y + t) - d / 2, y + t], [at(y + t) + d / 2, y + t]]); },
    B(w, h, s, t, rx, ry) { const m = h * .485, r = Math.min(ry, m * .46); box(0, 0, s, h); bowl(0, 0, w * .97, m + t / 2, s, t, rx, r, 1); bowl(0, m - t / 2, w, h, s, t, rx, r, 1); },
    C(w, h, s, t, rx, ry) { const a = Math.max(h * .3, ry + .1), l = s / 2, r = w - l; bend([[r, a], [r, t / 2], [l, t / 2], [l, h - t / 2], [r, h - t / 2], [r, h - a]], s, t, rx, ry); },
    D(w, h, s, t, rx, ry) { bowl(0, 0, w, h, s, t, rx, ry, 1); },
    E(w, h, s, t) { const m = (h - t) / 2; box(0, 0, s, h); box(0, 0, w, t); box(0, m, w * .92, m + t); box(0, h - t, w, h); },
    F(w, h, s, t) { const m = (h - t) / 2; box(0, 0, s, h); box(0, 0, w, t); box(0, m, w * .92, m + t); },
    G(w, h, s, t, rx, ry) { const a = Math.max(h * .3, ry + .1), l = s / 2, r = w - l, m = h * .47; bend([[r, a], [r, t / 2], [l, t / 2], [l, h - t / 2], [r, h - t / 2], [r, m + t / 2]], s, t, rx, ry); box(Math.max(s * 1.25, w * .5), m, w, m + t); },
    H(w, h, s, t) { const m = (h - t) / 2; box(0, 0, s, h); box(w - s, 0, w, h); box(0, m, w, m + t); },
    I(w, h, s) { box((w - s) / 2, 0, (w + s) / 2, h); },
    J(w, h, s, t, rx, ry) { const l = s / 2, r = w - l; bend([[r, 0], [r, h - t / 2], [l, h - t / 2], [l, Math.min(h * .66, h - ry - .1)]], s, t, rx, ry); },
    K(w, h, s, t) { const m = h / 2, d = across(s, t, w - 2 * s, m), x = s + d * .58, k = (w - x) / m, y = Math.max(0, (w - d - s) / k); box(0, 0, s, h); outline([[s, y], [w - d, 0], [w, 0], [x, m], [w, h], [w - d, h], [s, h - y], [s * .5, m]]); },
    L(w, h, s, t) { box(0, 0, s, h); box(0, h - t, w, h); },
    M(w, h, s, t) { const v = Math.max(h * .5, h - 3 * w), d = across(s * .98, t, w / 2 - s, v), f = Math.min(d * .3, w * .1), g = w / 2 - f / 2; box(0, 0, s, h); box(w - s, 0, w, h); slant(0, 0, g - (d - f) / 2, v, d); slant(w - d, 0, w / 2 - f / 2 - (d - f) / 2, v, d); },
    N(w, h, s, t) { const d = Math.min(across(s, t, w - s, h), w * .6); box(0, 0, s, h); box(w - s, 0, w, h); slant(0, 0, w - d, h, d); },
    O(w, h, s, t, rx, ry) { bowl(0, 0, w, h, s, t, rx, ry); },
    P(w, h, s, t, rx, ry) { const b = h * .56; box(0, 0, s, h); bowl(0, 0, w, b, s, t, rx, Math.min(ry, b * .46), 1); },
    Q(w, h, s, t, rx, ry) { const e = h - t * .55; bowl(0, 0, w, e, s, t, rx, Math.min(ry, e * .46)); slant(w * .5, e - t * 1.5, w - s * .95, h, s * .95); },
    R(w, h, s, t, rx, ry) { const b = h * .54, d = across(s, t, w * .2, h - b); box(0, 0, s, h); bowl(0, 0, w * .97, b, s, t, rx, Math.min(ry, b * .46), 1); slant(w * .8 - d, b - t / 2, w - d, h, d); },
    S(w, h, s, t, rx, ry) { const l = s / 2, r = w - l, m = h / 2, q = Math.min(ry, h * .24), a = Math.max(h * .26, q + .1); bend([[r, a], [r, t / 2], [l, t / 2], [l, m], [r, m], [r, h - t / 2], [l, h - t / 2], [l, h - a]], s, t, rx, q); },
    T(w, h, s, t) { box(0, 0, w, t); box((w - s) / 2, 0, (w + s) / 2, h); },
    U(w, h, s, t, rx, ry) { const l = s / 2, r = w - l; bend([[l, 0], [l, h - t / 2], [r, h - t / 2], [r, 0]], s, t, rx, ry); },
    V(w, h, s, t) { const d = across(s, t, w * .34, h), a = (w - d * 1.12) / 2; slant(0, 0, a, h, d); slant(w - d, 0, w - a - d, h, d); },
    W(w, h, s, t) { const d = across(s * .9, t, w * .2, h), p = (w - d) / 4; slant(0, 0, p, h, d); slant(2 * p, 0, p, h, d); slant(2 * p, 0, 3 * p, h, d); slant(4 * p, 0, 3 * p, h, d); },
    X(w, h, s, t) { const d = across(s, t, w - s, h); slant(0, 0, w - d, h, d); slant(w - d, 0, 0, h, d); },
    Y(w, h, s, t) { const y = h * .54, a = (w - s) / 2, d = across(s, t, a, y); slant(0, 0, a, y, s === d ? s : d * .5 + s * .5); slant(w - (d * .5 + s * .5), 0, a + s - (d * .5 + s * .5), y, d * .5 + s * .5); box(a, y, a + s, h); },
    Z(w, h, s, t) { const d = across(s, t, w - s, h - 2 * t); box(0, 0, w, t); box(0, h - t, w, h); outline([[w - d, t], [w, t], [d, h - t], [0, h - t]]); },
  };
  // The level strokes give way first when a letter gets low, the uprights when it gets narrow.
  const MOST = { M: .235, W: .21, E: .42, F: .42, L: .44, I: 1, T: .5, A: .33, V: .33 };
  return (ctx, letter, x, y, w, h, s, t) => {
    if (letter === " " || h <= 0 || w <= 0) return;
    c = ctx; X = x; Y = y;
    s = Math.min(s, w * (MOST[letter] || .35)); t = Math.min(t, h * .215);
    const r = Math.min(w * .42, s * 1.35), ry = Math.min(r, h * .42);
    DRAW[letter](w, h, s, t, r, ry);
  };
})();
if (typeof module !== "undefined") module.exports = { glyph };
