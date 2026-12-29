// The learning: Adam on the temperatures of the layers, until every row of the picture sees the height it should see.
import { UNIT } from "./scene.js";
const STEPS = 390, KEEP = 3, PULL = 1.5e3;
export function train(scene, start) {
  const air = scene.air(), n = air.count, w = air.w, g = new Float64Array(n), m = new Float64Array(n), v = new Float64Array(n);
  const { eye, D, slopes, want, rows, forecast } = scene, weight = new Float64Array(rows.length), clip = 15 * D * UNIT, last = rows[rows.length - 1], kept = [];
  w.set(start); let error = 0;
  for (let k = 0; ; k++) {
    // First the feet, then the middle, then the roofs.
    const up = k / STEPS * 3 * last; for (let i = 0; i < weight.length; i++) weight[i] = .04 + 1 / (1 + Math.exp((rows[i] - up) / 14));
    if (k % KEEP === 0 || k === STEPS) kept.push(Float32Array.from(w));
    error = Math.sqrt(air.fill().learn(eye, slopes, want, weight, D, clip, g)) / D / UNIT;
    if (k === STEPS) return { kept, error };
    // Neighbouring layers may not differ wildly. This holds the air together at first and is let go at the end.
    const late = k > STEPS * .6, hold = 3e4 / (100 + k) * (late ? .1 : 1), rate = late ? .015 : .05;
    for (let i = 1; i < n - 1; i++) { const c = (w[i - 1] - 2 * w[i] + w[i + 1]) * hold; g[i - 1] += c; g[i] -= 2 * c; g[i + 1] += c; }
    // The layers just under the eye hardly touch the name: there the forecast decides.
    for (let j = 0, i = n - forecast.length; i < n; i++, j++) g[i] += PULL * (w[i] - forecast[j]);
    for (let i = 0; i < n; i++) { m[i] = .9 * m[i] + .1 * g[i]; v[i] = .99 * v[i] + .01 * g[i] * g[i]; w[i] -= rate * (m[i] / (1 - .9 ** (k + 1))) / (Math.sqrt(v[i] / (1 - .99 ** (k + 1))) + 1e-9); }
  }
}
// How far the picture is from right, in units.
export function miss(scene, air) {
  let s = 0; const ray = {}; for (let i = 0; i < scene.rows.length; i++) { air.trace(scene.eye, scene.slopes[i], scene.D, ray); const e = ray.hit ? 25 * scene.D * UNIT : ray.z - scene.want[i]; s += e * e; }
  return Math.sqrt(s / scene.rows.length) / scene.D / UNIT;
}
