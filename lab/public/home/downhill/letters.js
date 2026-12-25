// The name as outlines made of straight strokes, and the signed distance to them. No font: the network learns these shapes.
// A glyph is drawn in a box w wide and 1 high, y up. s: width of a stem, b: height of a bar, d: width of a slanted stroke, all as they lie.
const GLYPH = {
  I: (w, s) => [[[0, 0], [0, 1], [s, 1], [s, 0]]],
  L: (w, s, b) => [[[0, 0], [0, 1], [s, 1], [s, b], [w, b], [w, 0]]],
  E: (w, s, b) => [[[0, 0], [0, 1], [w, 1], [w, 1 - b], [s, 1 - b], [s, .5 + b * .48], [w * .94, .5 + b * .48], [w * .94, .5 - b * .48], [s, .5 - b * .48], [s, b], [w, b], [w, 0]]],
  T: (w, s, b) => [[[0, 1], [w, 1], [w, 1 - b], [(w + s) / 2, 1 - b], [(w + s) / 2, 0], [(w - s) / 2, 0], [(w - s) / 2, 1 - b], [0, 1 - b]]],
  N: (w, s, b, d) => [[[0, 0], [0, 1], [d, 1], [w - s, 1 - (w - s - d) / (w - d)], [w - s, 1], [w, 1], [w, 0], [w - d, 0], [s, 1 - s / (w - d)], [s, 0]]],
  M: (w, s, b, d) => { const t = 2 * d / w, k = (1 - t) / (w / 2 - d); return [[[0, 0], [0, 1], [d, 1], [w / 2, t], [w - d, 1], [w, 1], [w, 0], [w - s, 0], [w - s, 1 - s * k], [w / 2, 0], [s, 1 - s * k], [s, 0]]]; },
  A: (w, s, b, d) => { const a = d * .96, k = (w - a) / 2, c = .15, e = c + b * .8, x = d + c * k, z = d + e * k; return [[[0, 0], [k, 1], [k + a, 1], [w, 0], [w - d, 0], [w - x, c], [x, c], [d, 0]], [[z, e], [w / 2, (w / 2 - d) / k], [w - z, e]]]; },
  X: (w, s, b, d) => { const y = (w / 2 - d) / (w - d); return [[[0, 0], [(w - d) / 2, .5], [0, 1], [d, 1], [w / 2, 1 - y], [w - d, 1], [w, 1], [(w + d) / 2, .5], [w, 0], [w - d, 0], [w / 2, y], [d, 0]]]; },
  K: (w, s, b, d) => { const p = .6, m = (1 - p) / (w - d - s); return [[[0, 0], [0, 1], [s, 1], [s, p], [w - d, 1], [w, 1], [w - .5 / m, .5], [w, 0], [w - d, 0], [s, 1 - p], [s, 0]]]; },
  Z: (w, s, b, d) => [[[0, 1], [w, 1], [w, 1 - b], [d * 1.08, b], [w, b], [w, 0], [0, 0], [0, b], [w - d * 1.08, 1 - b], [0, 1 - b]]],
  Y: (w, s, b, d) => { const j = .4, k = (1 - j) / ((w - s) / 2); return [[[0, 1], [d, 1], [w / 2, 1 - (w / 2 - d) * k], [w - d, 1], [w, 1], [(w + s) / 2, j], [(w + s) / 2, 0], [(w - s) / 2, 0], [(w - s) / 2, j]]]; },
};
const WIDE = { A: 1.24, L: .8, E: .84, X: 1.14, K: 1.12, M: 1.36, N: 1.08, T: .92, Z: .95, Y: 1.1 };
const KERN = { AL: .75, EX: .62, KA: .45, AM: .75, ET: .8, TZ: .8, ZK: .85, KY: .42 };

// One line, x from -1 to 1. high: height of the capitals, stem: width of a stem, bar: height of a bar, gap: space between two stems, all in half widths of the name.
function line(text, y0, { high, stem, bar, gap, word }) {
  const out = [], put = (u) => { let x = 0, last = ""; out.length = 0;
    for (const c of text) {
      if (c === " ") { x += word - gap; last = ""; continue; }
      if (last) x += gap * (KERN[last + c] ?? 1);
      const w = c === "I" ? stem : WIDE[c] * u;
      const d = stem * (c === "A" || c === "X" || c === "Y" || c === "K" ? 1.1 : 1.04);
      for (const ring of GLYPH[c](w, stem, bar / high, d)) out.push(ring.map(p => [x + p[0], y0 + p[1] * high]));
      x += w; last = c;
    } return x; };
  // The widths of the letters give way until the line is exactly as wide as it has to be.
  let lo = 0, hi = 2; for (let i = 0; i < 40; i++) { const u = (lo + hi) / 2; put(u) > 2 ? hi = u : lo = u; }
  put(lo); for (const r of out) for (const p of r) p[0] -= 1;
  return out;
}
export const LAYOUT = {
  wide: { box: [1.16, .56], rings: () => line("ALEX KAMINETZKY", -.115, { high: .23, stem: .048, bar: .046, gap: .025, word: .085 }) },
  tall: { box: [1.18, 1.05], rings: () => [...line("ALEX", .06, { high: .52, stem: .135, bar: .115, gap: .045 }), ...line("KAMINETZKY", -.58, { high: .52, stem: .064, bar: .094, gap: .034 })] },
};
// Signed distance to the outlines, positive inside.
export function distance(rings, x, y) {
  let d = 9, inside = false;
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, ay] = r[j], [bx, by] = r[i], ex = bx - ax, ey = by - ay, px = x - ax, py = y - ay;
    const t = Math.max(0, Math.min(1, (px * ex + py * ey) / (ex * ex + ey * ey))), qx = px - ex * t, qy = py - ey * t;
    d = Math.min(d, qx * qx + qy * qy);
    if ((ay > y) !== (by > y) && px < ex * py / ey) inside = !inside;
  }
  return inside ? Math.sqrt(d) : -Math.sqrt(d);
}
