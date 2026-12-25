// What the drone is asked to fly, and which of its flights are shown. Used by the page, by the worker and by the tests in node.
import { DT, course, dice, fly } from "./drone.js";
import { curve, even, pace } from "./name.js";
import { DECK, METRE, stroke } from "./place.js";

export const GRIP = 6, TOP = 6, FEET = .1;                                   // the plan: m/s2 in the bends, m/s at most; the lamp hangs so high when it stands
export const HOME = [-.42, DECK + FEET];

// A path in metres with a time for every point becomes a course: one row for every tick, and how bright the lamp is.
function timed(path, t, lamp) {
  const end = t[t.length - 1], n = Math.ceil(end / DT) + 1, q = new Float64Array(2 * n), l = new Float32Array(n); let k = 1;
  for (let i = 0; i < n; i++) {
    const w = Math.min(end, i * DT); while (k < t.length - 1 && t[k] < w) k++;
    const f = (w - t[k - 1]) / (t[k] - t[k - 1] || 1), a = path[k - 1], b = path[k];
    q[2 * i] = a[0] + (b[0] - a[0]) * f; q[2 * i + 1] = a[1] + (b[1] - a[1]) * f; l[i] = lamp(a[2] + (b[2] - a[2]) * f);
  }
  return Object.assign(course(q), { lamp: l });
}
const plan = (path, o = {}) => { const p = even(path, .01); return [p, pace(p, { grip: GRIP, top: TOP, near: 5 * METRE, ds: .01, ...o })]; };

// From the jetty up to the first letter, in the dark, and then the name without a stop.
export function signature(p, haste = {}, hand) {
  const s = even(stroke(p, hand), .01), [x, y] = s[0], up = curve([[...HOME, 90, 90, 9], [x - .16, y + .55, 20, 20, 9], [x, y, -98, -98, 9]], .01);
  const [path, t] = plan([...up, ...s.slice(1)], haste), c = timed(path, t, d => d > 1 ? 0 : 1 - .93 * d);
  let i = 0; while (c.lamp[i] === 0) i++;
  return Object.assign(c, { on: i, speed: s.length * .01 / ((c.n - i) * DT) });    // the tick at which the lamp goes on, and the mean speed while writing
}
// Back home under the name, close to the water, and down on the jetty like an egg.
export function home(p, x, y, u = 0, v = 0) {
  const low = Math.min(1.15, y), far = x - HOME[0], fast = Math.hypot(u, v) > 1.5, back = curve([...(fast ? [[x, y, Math.atan2(v, u) * 57.3], [x + .5, y + .1, 230]] : [[x, y, 215]]), [x - Math.min(2.5, far * .25), low, 182], [HOME[0] + Math.min(2, far * .3), low + .1, 178], [HOME[0], HOME[1] + .5, 268], [...HOME, 270]], .01);
  const [path, t] = plan(back, { grip: 3.2, top: 5, down: 0 });
  // The last half metre is slow.
  let late = 0; for (let i = 1; i < path.length; i++) { const h = path[i][1] - HOME[1], dt = t[i] - t[i - 1], near = Math.abs(path[i][0] - HOME[0]) < .3; if (near && h < .5) late += Math.max(0, .01 / (.22 + 1.2 * h) - dt); t[i] += 0; path[i][3] = late; }
  for (let i = 1; i < path.length; i++) t[i] += path[i][3];
  return timed(path, t, () => 0);
}

// Practice lines: sums of a few slow waves, as lively as handwriting.
export function practice(r, T) {
  const n = T + 16, q = new Float64Array(2 * n), k = 3, f = [], a = [], h = [];
  for (let j = 0; j < 2 * k; j++) { f.push(1.2 + 5 * r()); a.push((1 + 6 * r()) / k); h.push(6.283 * r()); }
  for (let i = 0; i < n; i++) for (let d = 0; d < 2; d++) { let v = 0; for (let j = 0; j < k; j++) { const w = f[d * k + j]; v += a[d * k + j] / (w * w) * Math.sin(w * i * DT + h[d * k + j]); } q[2 * i + d] = v; }
  return { c: course(q), at: 0 };
}
// What the brain trains on: mostly short pieces of the name itself.
export const lesson = c => (r, T) => r() < .6 ? { c, at: r() * (c.n - T - 1) | 0 } : practice(r, T);
export const RATE = (i, n) => .02 * (i < n * .3 ? 1 : .02 + .98 * (.5 + .5 * Math.cos(Math.PI * (i / n - .3) / .7)));

const START = [...HOME, 0, 0, 0, 0];
export const flight = (g, c, seed, more) => fly(g, c, { seed, start: START, floor: 0, ...more });
// How far a flight is from its course while the lamp is on (metres, root of the mean square), and the worst moment.
export function miss(f, c) {
  let s = 0, worst = 0, k = 0; for (let i = c.on; i < f.n; i++) { const d = Math.hypot(f.log[5 * i] - c.x[i], f.log[5 * i + 1] - c.y[i]); s += d * d; k++; worst = Math.max(worst, d); }
  return { rms: Math.sqrt(s / Math.max(1, k)), worst };
}

// First flight: it gets off the jetty, wobbles, and comes down in the water, not on the wood. All that under the name, which
// still stands in the sky. Higher is better, zero is useless.
export function clumsy(f) {
  if (!f.wet || f.n < 60 || f.n > 125) return 0;
  let top = 0, lean = 0; const x = f.log[5 * (f.n - 1)];
  for (let i = 0; i < f.n; i++) { const h = f.log[5 * i + 1]; top = Math.max(top, h); if (f.log[5 * i] < .25 && i > 20 && h < DECK + .03) return 0; if (i) lean += Math.abs(f.log[5 * i + 2] - f.log[5 * i - 3]); }
  if (x < .45 || x > 4.6 || top < .95) return 0;
  return Math.exp(-(((top - 1.6) / (top < 1.6 ? .6 : .35)) ** 2)) * Math.exp(-(((x - 2) / 1.9) ** 2)) * (.45 + .55 * Math.min(1, lean / 5));
}
// Second exposure: nearly a word. It writes on until it loses the line, and that should happen after the K and before the end,
// with a fall that can be seen, inside the picture. Leaves the moment of the loss in f.lost.
export function nearly(f, c, p) {
  if (!f.wet) return 0;
  let i = f.n - 1; while (i > c.on && Math.hypot(f.log[5 * i] - c.x[i], f.log[5 * i + 1] - c.y[i]) > .3) i--;
  f.lost = i;
  const got = (i - c.on) / (c.n - c.on), fall = (f.n - i) / 60, x = p.jetty + f.log[5 * (f.n - 1)] * p.S;
  if (fall < .45 || fall > 2.4 || x < p.W * .08 || x > p.W * .95 || got > .93) return 0;
  return Math.exp(-(((got - (p.tall ? .55 : .6)) / .25) ** 2)) * Math.exp(-(((fall - 1.15) / .75) ** 2));
}
