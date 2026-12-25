// The network that writes the name, and the plane through the space of its weights that the land is made of.
//
// Two layers of soft logic. A unit of the first layer says "between these two parallel lines", two of them multiplied make a
// slanted box, and the output says "inside at least one box": 1 - (1 - box)(1 - box)... A box has six weights: its centre and
// its two half sides. Everything here uses only + - * / and square roots, which every browser rounds in the same way, so the
// same seed learns the same name to the last bit on every device.
import { LAYOUT, distance } from "./letters.js";

export const BOXES = 72, N = BOXES * 6;
export const RUN = {
  wide: { seed: 27, lr: .006, soft: .05 },
  tall: { seed: 14, lr: .012, soft: .15 },
};
const STEPS = 2000, BATCH = 768, POOL = BATCH * 24, SHARP = .003;

export function random(seed) {
  let s = Math.imul(seed, 0x9E3779B1) | 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
// Points in the sky and their distance to the edge of a letter. A share of them lies right at the edges.
export function points(kind, n, seed, near) {
  const { box } = LAYOUT[kind], rings = LAYOUT[kind].rings(), r = random(seed), wide = kind === "wide";
  const x = new Float32Array(n), y = new Float32Array(n), d = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const edge = r() < near, far = !edge && r() < .25;
    for (let k = 0; k < 40; k++) {
      if (far) { x[i] = (r() * 2 - 1) * box[0]; y[i] = (r() * 2 - 1) * box[1]; }
      else { x[i] = (r() * 2 - 1) * 1.04; y[i] = wide ? (r() * 2 - 1) * .155 : -.63 + r() * 1.26; }
      d[i] = distance(rings, x[i], y[i]);
      if (!edge || Math.abs(d[i]) < .012) break;
    }
  }
  return { x, y, d, n };
}
// Before it has learned anything: strips of paper thrown on the sky, more of them upright than lying.
export function untrained(kind, seed = RUN[kind].seed) {
  const r = random(seed), w = new Float32Array(N), tall = kind === "tall";
  for (let i = 0, j = 0; i < BOXES; i++, j += 6) {
    const up = r() < .68, a = r(), b = r();
    if (tall) { w[j] = ((i + a) / BOXES * 2 - 1) * .97; w[j + 1] = (i % 3 ? -.32 : .32) + (b - .5) * .3; } else { w[j] = ((i + .5) / BOXES * 2 - 1) * .98 + (a - .5) * .1; w[j + 1] = (b - .5) * .17; }
    const lean = (r() - .5) * (tall ? .24 : .12), p = r(), q = r(), s = tall ? 1.4 : 1;
    w.set(up ? [(.022 + p * .012) * s, 0, lean, (tall ? .23 : .1) * (.6 + q * .5)] : [(.035 + p * .03) * s, (q - .5) * .02, lean * .16, (.02 + q * .008) * (tall ? 2 : 1)], j + 2);
  }
  return w;
}
// A strip thinner than a hair is not a strip.
export const thickness = (w, j) => Math.abs(w[j + 2] * w[j + 5] - w[j + 3] * w[j + 4]) / Math.sqrt(Math.max(w[j + 2] ** 2 + w[j + 3] ** 2, w[j + 4] ** 2 + w[j + 5] ** 2) + 1e-12);

// Gradient descent (Adam) on the squared error, from blurred to sharp. Calls out(step, weights) 64 times on the way, slowly at first.
export const MARKS = Array.from({ length: 65 }, (_, i) => Math.round(STEPS * (i / 64) * Math.sqrt(i / 64) * (.5 + i / 128)));
export function train(kind, out, seed = RUN[kind].seed) {
  const { lr, soft } = RUN[kind], { x: px, y: py, d: pd } = points(kind, POOL, 7, .4), w = untrained(kind, seed);
  const g = new Float32Array(N), m = new Float32Array(N), v = new Float32Array(N), one = new Float64Array(BOXES * BATCH), ga = new Float64Array(BOXES * BATCH), gb = new Float64Array(BOXES * BATCH);
  const none = new Float64Array(BATCH), err = new Float64Array(BATCH);
  let b1 = 1, b2 = 1, mark = 0;
  for (let t = 0; t < STEPS; t++) {
    while (MARKS[mark] === t) out(mark++, w);
    const u = t / STEPS, k = Math.min(1, u / .8), blur = SHARP + (soft - SHARP) * (1 - k) * (1 - k) * (1 - k * .3), it = 1 / blur;
    const rate = (lr * (1 - u) * (1 - u * .5) + lr * .01) * Math.min(1, (t + 1) / 10), o = t * BATCH % POOL;
    none.fill(1);
    for (let i = 0, j = 0, q = 0; i < BOXES; i++, j += 6, q += BATCH) {
      const cx = w[j], cy = w[j + 1], ax = w[j + 2], ay = w[j + 3], bx = w[j + 4], by = w[j + 5], D = Math.abs(ax * by - ay * bx);
      const la = it / Math.sqrt(ax * ax + ay * ay + 1e-9), lb = it / Math.sqrt(bx * bx + by * by + 1e-9);
      for (let p = 0; p < BATCH; p++) {
        const x = px[o + p] - cx, y = py[o + p] - cy, da = (D - Math.abs(x * by - y * bx)) * lb, db = (D - Math.abs(x * ay - y * ax)) * la;
        const ra = 1 / Math.sqrt(1 + da * da), rb = 1 / Math.sqrt(1 + db * db), sa = .5 + .5 * da * ra, sb = .5 + .5 * db * rb, box = sa * sb * .9999;
        ga[q + p] = .5 * ra * ra * ra * sb; gb[q + p] = .5 * rb * rb * rb * sa; one[q + p] = box; none[p] *= 1 - box;
      }
    }
    for (let p = 0; p < BATCH; p++) { const d = pd[o + p] * it; err[p] = 2 * (.5 - none[p] - .5 * d / Math.sqrt(1 + d * d)) * none[p] / BATCH; }
    b1 *= .9; b2 *= .99;
    for (let i = 0, j = 0, q = 0; i < BOXES; i++, j += 6, q += BATCH) {
      const cx = w[j], cy = w[j + 1], ax = w[j + 2], ay = w[j + 3], bx = w[j + 4], by = w[j + 5], qa = ax * ax + ay * ay + 1e-9, qb = bx * bx + by * by + 1e-9;
      const la = it / Math.sqrt(qa), lb = it / Math.sqrt(qb), turn = ax * by - ay * bx, D = Math.abs(turn);
      let a0 = 0, a1 = 0, ax1 = 0, ay1 = 0, ad = 0, b0 = 0, b3 = 0, bx1 = 0, by1 = 0, bd = 0;
      for (let p = 0; p < BATCH; p++) {
        const e = err[p] / (1 - one[q + p]), x = px[o + p] - cx, y = py[o + p] - cy, xb = x * by - y * bx, xa = x * ay - y * ax, ea = e * ga[q + p], eb = e * gb[q + p], fa = xb < 0 ? -ea : ea, fb = xa < 0 ? -eb : eb;
        a0 += ea; a1 += fa; ax1 += fa * x; ay1 += fa * y; ad += ea * (D - Math.abs(xb));
        b0 += eb; b3 += fb; bx1 += fb * x; by1 += fb * y; bd += eb * (D - Math.abs(xa));
      }
      const z = (a0 * lb + b0 * la) * (turn < 0 ? -1 : 1); ad *= lb / qb; bd *= la / qa;
      g[j] = a1 * lb * by + b3 * la * ay; g[j + 1] = -a1 * lb * bx - b3 * la * ax;
      g[j + 2] = z * by + by1 * la - bd * ax; g[j + 3] = -z * bx - bx1 * la - bd * ay;
      g[j + 4] = -z * ay + ay1 * lb - ad * bx; g[j + 5] = z * ax - ax1 * lb - ad * by;
    }
    for (let i = 0; i < N; i++) { const q = g[i]; m[i] = .9 * m[i] + .1 * q; v[i] = .99 * v[i] + .01 * q * q; w[i] -= rate * m[i] / (1 - b1) / (Math.sqrt(v[i] / (1 - b2)) + 1e-6); }
  }
  // What has become thinner than a hair, or has ended up beside the letters, is swept away.
  const rings = LAYOUT[kind].rings();
  for (let j = 0; j < N; j += 6) if (thickness(w, j) < .005 || distance(rings, w[j], w[j + 1]) < -.02) w.fill(0, j + 2, j + 6);
  out(mark, w);
  return w;
}
// Mean squared error of the weights w over some points, at one fixed sharpness.
const FOCUS = 1 / .006;
export function error(w, { x: px, y: py, d: pd, n }) {
  let sum = 0;
  for (let p = 0; p < n; p++) {
    const X = px[p], Y = py[p], d = pd[p] * FOCUS; let none = 1;
    for (let j = 0; j < N; j += 6) {
      const x = X - w[j], y = Y - w[j + 1], ax = w[j + 2], ay = w[j + 3], bx = w[j + 4], by = w[j + 5], D = Math.abs(ax * by - ay * bx); if (D < 1e-9) continue;
      const da = (D - Math.abs(x * by - y * bx)) / Math.sqrt(bx * bx + by * by + 1e-9) * FOCUS, db = (D - Math.abs(x * ay - y * ax)) / Math.sqrt(ax * ax + ay * ay + 1e-9) * FOCUS;
      none *= 1 - (.5 + .5 * da / Math.sqrt(1 + da * da)) * (.5 + .5 * db / Math.sqrt(1 + db * db));
    }
    const e = .5 - none - .5 * d / Math.sqrt(1 + d * d); sum += e * e;
  }
  return sum / n;
}
// The flat sheet through the space of weights: from the end of the training towards its start (u), and the direction in which
// the way there bends most (v), found by power iteration. xy: where each mark of the training lies on that sheet.
export function sheet(marks) {
  const end = marks[marks.length - 1], away = marks.map(w => Float64Array.from(w, (a, i) => a - end[i])), dot = (a, b) => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * b[i]; return s; };
  const size = Math.sqrt(dot(away[0], away[0])), u = away[0].map(a => a / size), rest = away.map(a => { const c = dot(a, u); return a.map((q, i) => q - c * u[i]); });
  let v = rest[rest.length >> 1].slice();
  for (let k = 0; k < 40; k++) { const q = new Float64Array(N); for (const r of rest) { const c = dot(r, v); for (let i = 0; i < N; i++) q[i] += c * r[i]; } const l = Math.sqrt(dot(q, q)); v = q.map(a => a / l); }
  v = v.map(a => -a); // either sign is right, with this one the way comes in from the left
  return { end, u: Float32Array.from(u, a => a * size), v: Float32Array.from(v, a => a * size), xy: away.map(a => [dot(a, u) / size, dot(a, v) / size]) };
}
export function weights(s, x, y, out) { for (let i = 0; i < N; i++) out[i] = s.end[i] + x * s.u[i] + y * s.v[i]; return out; }
