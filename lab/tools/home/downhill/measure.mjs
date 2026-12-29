// What is measured once, before: the sheet through the space of weights, the land on it, and how far the strips travel while they learn.
import { points, weights, N } from "../../../public/home/downhill/net.js";
import { reach, TURNS, RINGS, EDGE } from "../../../public/home/downhill/land.js";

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
export function sheet(marks, mirror) {
  const end = marks[marks.length - 1], away = marks.map(w => Float64Array.from(w, (a, i) => a - end[i])), dot = (a, b) => { let s = 0; for (let i = 0; i < N; i++) s += a[i] * b[i]; return s; };
  const size = Math.sqrt(dot(away[0], away[0])), u = away[0].map(a => a / size), rest = away.map(a => { const c = dot(a, u); return a.map((q, i) => q - c * u[i]); });
  let v = rest[rest.length >> 1].slice();
  for (let k = 0; k < 40; k++) { const q = new Float64Array(N); for (const r of rest) { const c = dot(r, v); for (let i = 0; i < N; i++) q[i] += c * r[i]; } const l = Math.sqrt(dot(q, q)); v = q.map(a => a / l); }
  if (mirror) v = v.map(a => -a); // either sign is right, one gives the mirror image of the land of the other
  return { end, u: Float32Array.from(u, a => a * size), v: Float32Array.from(v, a => a * size), xy: away.map(a => [dot(a, u) / size, dot(a, v) / size]) };
}
// The land in rings around the valley: the error, turned into height by a rising curve that is drawn so that the ground keeps falling,
// sheet by sheet, down to the lowest place, although the error itself is almost flat there. What is left of the unevenness of the
// measurement is smoothed out along the rings and a little across.
export function survey(kind, sheet, count = 2400) {
  const p = points(kind, count, 99, 0), n = TURNS * RINGS, raw = new Float64Array(n), out = new Uint16Array(n), w = new Float32Array(N); let low = 1, top = 0;
  for (let r = 0, i = 0; r < RINGS; r++) for (let t = 0; t < TURNS; t++, i++) { const R = reach(EDGE * r / (RINGS - 1)), a = t / TURNS * 2 * Math.PI, e = raw[i] = error(weights(sheet, R * Math.cos(a), R * Math.sin(a), w), p); low = Math.min(low, e); top = Math.max(top, e); }
  const tall = raw.map(v => { const e = (v - low) / (top - low); return .6 * e ** .28 + .4 * e * e; });
  for (let r = 0; r < RINGS; r++) for (let t = 0; t < TURNS; t++) {
    let a = 0, m = 0; for (let i = -2; i <= 2; i++) for (let j = -16; j <= 16; j++) { const k = Math.exp(-i * i / 1.6 - j * j / (60 + 900 / (1 + r * r))), q = r + i; a += k * (q < 0 ? tall[-q * TURNS + (t + j + TURNS * 1.5) % TURNS] : tall[Math.min(RINGS - 1, q) * TURNS + (t + j + TURNS) % TURNS]); m += k; }
    out[r * TURNS + t] = Math.round(a / m * 65535);
  }
  return out;
}
// How far the corners of the strips have come at every mark, 0 at the start and 1 at the end. Shown by this measure the strips move evenly.
export function way(marks) {
  const last = marks.at(-1), far = [0]; let s = 0;
  for (let i = 1; i < marks.length; i++) { let d = 0, n = 0; for (let j = 0; j < N; j += 6) if (last[j + 2] || last[j + 3]) { const q = k => marks[i][j + k] - marks[i - 1][j + k]; d += Math.hypot(q(0), q(1)) + Math.hypot(q(2), q(3)) + Math.hypot(q(4), q(5)); n++; } s += d / n; far.push(s); }
  return far.map(v => v / s);
}
