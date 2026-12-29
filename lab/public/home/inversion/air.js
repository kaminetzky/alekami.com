// Light through layers of air over the round sea. Metres, radians, kelvin.
// The sea is laid out flat, so a ray bends up by the curve of the earth and down where the air thins out above it:
//   z'' = 1 / earth - (n - 1) / T * (dT/dz + g / Rgas)
const EARTH = 6.371e6, BEND = .963e-6, AUTO = .0342, LAPSE = -.0065;
export const K0 = 1 / EARTH - BEND * (LAPSE + AUTO);         // what is left of the curve in ordinary air
export const NEUTRAL = K0 / BEND;                            // kelvin per metre: here light follows the sea for ever
const DZ = .25, TOP = 320, N = TOP / DZ + 2;                 // the air is a table every 25 cm
const STEP = 250, STRIDE = 400;                              // metres light walks at a time, while learning and for the picture
export const RANGE = 72e3;                                   // the city, at the widest layout

const spline = u => { u = Math.abs(u); return u < 1 ? 2 / 3 - u * u + u * u * u / 2 : u < 2 ? (2 - u) ** 3 / 6 : 0; };
export const dip = h => Math.sqrt(2 * K0 * h);               // how far the sea horizon lies below level

// What the atmosphere above our layers still bends (Bennett 1982): slope in, bending out.
function above(p) { const a = Math.max(p, -.004) * 180 / Math.PI; return 1 / Math.tan((a + 7.31 / (a + 4.4)) * Math.PI / 180) / 60 * Math.PI / 180; }

export class Air {
  // `count` temperatures, one every `spacing` metres from the water up, are what is learnt.
  constructor(count, spacing) {
    this.count = count; this.w = new Float64Array(count);
    this.fixed = new Float64Array(N); this.thin = new Float64Array(N); this.T = new Float64Array(N); this.g = new Float64Array(N); this.back = new Float64Array(N); this.walk = new Float64Array(400); this.U = new Float64Array(N);
    this.first = new Int16Array(N); this.basis = new Float32Array(N * 4);
    for (let k = 0; k < N; k++) { const u = k * DZ / spacing; this.first[k] = Math.floor(u) - 1; for (let j = 0; j < 4; j++) this.basis[k * 4 + j] = spline(u - this.first[k] - j); }
  }
  // The weather nobody can train away: warm water, and the thin warm layers just under the eye.
  // thin: the part of it that is only those layers, which can be weakened.
  weather(f, thin = () => 0) { for (let k = 0; k < N; k++) { this.fixed[k] = f(k * DZ); this.thin[k] = thin(k * DZ); } return this; }
  // Temperatures to bending. wave(z): what is passing through at the moment. less: how much of the thin layers is gone.
  fill(w = this.w, wave, less = 0) {
    const { T, g, U, fixed, thin, first, basis, count } = this;
    for (let k = 0; k < N; k++) {
      let t = fixed[k] - less * thin[k]; for (let j = 0; j < 4; j++) { const i = first[k] + j; if (i >= 0 && i < count) t += w[i] * basis[k * 4 + j]; }
      T[k] = wave ? t + wave(k * DZ) : t;
    }
    for (let k = 0; k < N; k++) { const a = Math.max(0, k - 1), b = Math.min(N - 1, k + 1); g[k] = K0 - BEND * (T[b] - T[a]) / ((b - a) * DZ); if (k) U[k] = U[k - 1] + DZ * (g[k - 1] + g[k]) / 2; }
    return this;
  }
  // One ray from the eye at height h with slope p. Fills in: z, the height at distance D (NaN if the water came first),
  // hit, the distance to the water (0: none), exit, the direction in which it leaves for the sky,
  // and late, how many metres longer than in ordinary air it stayed low.
  // Every step takes the mean bending of all the heights it crosses. That keeps energy exactly, so no thin layer is
  // jumped over: 400 m at a time are as good as 20 m, and the edge of the sun is smooth instead of a saw.
  trace(h, p, D, ray) {
    const { g, U } = this, p0 = p; let z = h, x = 0, u = z / DZ, k = u | 0, f = u - k, here = g[k] + (g[k + 1] - g[k]) * f, e = U[k] + DZ * f * (g[k] + here) / 2; ray.hit = 0; ray.z = NaN;
    while (x < 3e5) {
      const guess = z + STRIDE * (p + here * STRIDE / 2);
      if (guess >= TOP) {
        if (x < D) { const r = D - x; ray.z = z + p * r + K0 * r * r / 2; }
        ray.exit = p - x / EARTH - above(p); ray.late = x - (Math.sqrt(p0 * p0 + 2 * K0 * Math.max(0, z - h)) - p0) / K0; return ray;
      }
      let q = p + STRIDE * here;
      if (guess > 0 && Math.abs(guess - z) > .02) { const v = guess / DZ, j = v | 0, r = v - j; q = p + STRIDE * (U[j] + DZ * r * (g[j] + (g[j + 1] - g[j]) * r / 2) - e) / (guess - z); }
      const next = z + STRIDE * (p + q) / 2; if (next <= 0) { ray.hit = x + STRIDE * z / (z - next); ray.exit = -1; ray.late = 0; return ray; }
      if (x < D && x + STRIDE >= D) { const r = D - x; ray.z = z + p * r + (q - p) / STRIDE * r * r / 2; }
      z = next; p = q; x += STRIDE; u = z / DZ; k = Math.min(N - 2, u | 0); f = u - k; here = g[k] + (g[k + 1] - g[k]) * f; e = U[k] + DZ * f * (g[k] + here) / 2;
    }
    ray.exit = p - x / EARTH; ray.late = x; return ray;
  }
  // One look at the error: the weighted mean square of (height seen - height wanted), and its slope for every
  // temperature, carried back along each ray. Far misses pull no harder than `clip` metres.
  learn(h, slopes, want, weight, D, clip, grad) {
    const n = Math.round(D / STEP), { g, walk, back, first, basis, count } = this; let loss = 0, sum = 0; back.fill(0);
    for (let r = 0; r < slopes.length; r++) {
      let p = slopes[r], z = h + p * STEP / 2;
      for (let i = 0; i < n; i++) { walk[i] = z; const u = Math.min(Math.max(z, 0), TOP) / DZ, k = u | 0; p += STEP * (g[k] + (g[k + 1] - g[k]) * (u - k)); z += STEP * p; }
      z -= p * STEP / 2; const e = z - want[r], c = weight[r]; loss += c * e * e; sum += c;
      let lz = 2 * c * Math.min(clip, Math.max(-clip, e)), lp = -STEP / 2 * lz;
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
