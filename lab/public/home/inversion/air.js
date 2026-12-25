// Light through layers of air over the round sea. Metres, radians, kelvin.
// The sea is laid out flat, so a ray bends up by the curve of the earth and down where the air thins out above it:
//   z'' = 1 / earth - (n - 1) / T * (dT/dz + g / Rgas)
const EARTH = 6.371e6, BEND = .963e-6, AUTO = .0342, LAPSE = -.0065;
export const K0 = 1 / EARTH - BEND * (LAPSE + AUTO);         // what is left of the curve in ordinary air
export const NEUTRAL = K0 / BEND;                            // kelvin per metre: here light follows the sea for ever
const DZ = .25, TOP = 320, N = TOP / DZ + 2, STEP = 500;     // the air is a table every 25 cm, light walks 500 m at a time
export const RANGE = 72e3;                                   // the city, at the widest layout

const spline = u => { u = Math.abs(u); return u < 1 ? 2 / 3 - u * u + u * u * u / 2 : u < 2 ? (2 - u) ** 3 / 6 : 0; };
export const dip = h => Math.sqrt(2 * K0 * h);               // how far the sea horizon lies below level

// What the atmosphere above our layers still bends (Bennett 1982): slope in, bending out.
function above(p) { const a = Math.max(p, -.004) * 180 / Math.PI; return 1 / Math.tan((a + 7.31 / (a + 4.4)) * Math.PI / 180) / 60 * Math.PI / 180; }

export class Air {
  // `count` temperatures, one every `spacing` metres from the water up, are what is learnt.
  constructor(count, spacing) {
    this.count = count; this.w = new Float64Array(count);
    this.fixed = new Float64Array(N); this.T = new Float64Array(N); this.g = new Float64Array(N); this.back = new Float64Array(N); this.walk = new Float64Array(400);
    this.first = new Int16Array(N); this.basis = new Float32Array(N * 4);
    for (let k = 0; k < N; k++) { const u = k * DZ / spacing; this.first[k] = Math.floor(u) - 1; for (let j = 0; j < 4; j++) this.basis[k * 4 + j] = spline(u - this.first[k] - j); }
  }
  // The weather nobody can train away: warm water, and the thin warm layers just under the eye.
  weather(f) { for (let k = 0; k < N; k++) this.fixed[k] = f(k * DZ); return this; }
  // Temperatures to bending. wave(z): what is passing through at the moment.
  fill(w = this.w, wave) {
    const { T, g, fixed, first, basis, count } = this;
    for (let k = 0; k < N; k++) {
      let t = fixed[k]; for (let j = 0; j < 4; j++) { const i = first[k] + j; if (i >= 0 && i < count) t += w[i] * basis[k * 4 + j]; }
      T[k] = wave ? t + wave(k * DZ) : t;
    }
    for (let k = 0; k < N; k++) { const a = Math.max(0, k - 1), b = Math.min(N - 1, k + 1); g[k] = K0 - BEND * (T[b] - T[a]) / ((b - a) * DZ); }
    return this;
  }
  // One ray from the eye at height h with slope p. Fills in: z, the height at distance D (NaN if the water came first),
  // hit, the distance to the water (0: none), exit, the direction in which it leaves for the sky,
  // and late, how many metres longer than in ordinary air it stayed low.
  trace(h, p, D, ray, step = STEP) {
    const g = this.g, p0 = p; let z = h, x = 0; ray.hit = 0; ray.z = NaN;
    while (x < 3e5) {
      const u = z / DZ, k = u | 0;
      if (k >= N - 2) {
        if (x < D) { const r = D - x; ray.z = z + p * r + K0 * r * r / 2; }
        ray.exit = p - x / EARTH - above(p); ray.late = x - (Math.sqrt(p0 * p0 + 2 * K0 * Math.max(0, TOP - h)) - p0) / K0; return ray;
      }
      const was = z; p += step * (g[k] + (g[k + 1] - g[k]) * (u - k)); z += step * p; x += step;
      if (z <= 0) { ray.hit = x - step * z / (z - was); ray.exit = -1; ray.late = 0; return ray; }
      if (x >= D && x - step < D) ray.z = z - p * (x - D);
    }
    ray.exit = p - x / EARTH; ray.late = x; return ray;
  }
  // One look at the error: the weighted mean square of (height seen - height wanted), and its slope for every
  // temperature, carried back along each ray. Far misses pull no harder than `clip` metres.
  learn(h, slopes, want, weight, D, clip, grad) {
    const n = Math.round(D / STEP), { g, walk, back, first, basis, count } = this; let loss = 0, sum = 0; back.fill(0);
    for (let r = 0; r < slopes.length; r++) {
      let z = h, p = slopes[r];
      for (let i = 0; i < n; i++) { walk[i] = z; const u = Math.min(Math.max(z, 0), TOP) / DZ, k = u | 0; p += STEP * (g[k] + (g[k + 1] - g[k]) * (u - k)); z += STEP * p; }
      const e = z - want[r], c = weight[r]; loss += c * e * e; sum += c;
      let lz = 2 * c * Math.min(clip, Math.max(-clip, e)), lp = 0;
      for (let i = n - 1; i >= 0; i--) {
        lp += STEP * lz; const u = walk[i] / DZ; if (u <= 0 || u >= N - 2) continue;
        const k = u | 0, f = u - k; back[k] += STEP * lp * (1 - f); back[k + 1] += STEP * lp * f; lz += STEP * lp * (g[k + 1] - g[k]) / DZ;
      }
    }
    grad.fill(0);
    for (let k = 0; k < N; k++) {
      if (!back[k]) continue; const a = Math.max(0, k - 1), b = Math.min(N - 1, k + 1), v = -BEND * back[k] / sum / ((b - a) * DZ);
      for (let j = 0; j < 4; j++) { const q = first[b] + j, s = first[a] + j; if (q >= 0 && q < count) grad[q] += v * basis[b * 4 + j]; if (s >= 0 && s < count) grad[s] -= v * basis[a * 4 + j]; }
    }
    return loss / sum;
  }
}
