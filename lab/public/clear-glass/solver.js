// Finds the shape of the glass for a picture.
//
// 1. Optimal transport: which bit of sunlight should go where, moving all of it as little as possible. Back and forth
//    method of Jacobs and Leger (2020), with a cost that knows that the light comes in at a slant.
// 2. A surface whose slopes send the light there (Snell's law, then a Poisson equation).
// 3. Correction: trace the sun through the real, thick block, see where light is missing, and grind there.
import { activeArea, lockPose, makeTracer, pictureRect } from "./optics.js";

// ---- cosine transform and Poisson equation ----
const plans = new Map();
function plan(n) {
  if (plans.has(n)) return plans.get(n);
  const cos = new Float64Array(n), sin = new Float64Array(n), rev = new Uint16Array(n), c4 = new Float64Array(n), s4 = new Float64Array(n), bits = Math.log2(n);
  for (let i = 0; i < n; i++) {
    cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n);
    c4[i] = Math.cos(Math.PI * i / (2 * n)); s4[i] = Math.sin(Math.PI * i / (2 * n));
    let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << bits - 1 - b; rev[i] = r;
  }
  const p = { n, cos, sin, rev, c4, s4, re: new Float64Array(n), im: new Float64Array(n), a: new Float64Array(n), b: new Float64Array(n), t: new Float64Array(n * n) };
  plans.set(n, p); return p;
}
function fft(p, re, im) {
  const { n, cos, sin, rev } = p;
  for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let s = 2; s <= n; s <<= 1) {
    const h = s >> 1, q = n / s;
    for (let k = 0; k < h; k++) {
      const c = cos[k * q], d = sin[k * q];
      for (let i = k; i < n; i += s) { const j = i + h, x = re[j] * c - im[j] * d, y = re[j] * d + im[j] * c; re[j] = re[i] - x; im[j] = im[i] - y; re[i] += x; im[i] += y; }
    }
  }
}
// Two real rows at a time as one complex row.
function dctRows(p, m) {
  const { n, re, im, c4, s4 } = p;
  for (let r = 0; r < n; r += 2) {
    const A = r * n, B = A + n;
    for (let i = 0, h = n >> 1; i < h; i++) { re[i] = m[A + 2 * i]; im[i] = m[B + 2 * i]; re[n - 1 - i] = m[A + 2 * i + 1]; im[n - 1 - i] = m[B + 2 * i + 1]; }
    fft(p, re, im);
    for (let k = 0; k < n; k++) {
      const j = k ? n - k : 0, ar = .5 * (re[k] + re[j]), ai = .5 * (im[k] - im[j]), br = .5 * (im[k] + im[j]), bi = .5 * (re[j] - re[k]);
      m[A + k] = ar * c4[k] + ai * s4[k]; m[B + k] = br * c4[k] + bi * s4[k];
    }
  }
}
function idctRows(p, m) {
  const { n, re, im, c4, s4 } = p;
  for (let r = 0; r < n; r += 2) {
    const A = r * n, B = A + n;
    for (let k = 0; k < n; k++) {
      // spectrum of the shuffled row: V[k] = (X[k] - i X[n-k]) e^{i pi k / 2n}; conjugated so that a forward FFT inverts it
      const j = n - k, xa = m[A + k], ya = k ? -m[A + j] : 0, xb = m[B + k], yb = k ? -m[B + j] : 0;
      const ar = xa * c4[k] - ya * s4[k], ai = xa * s4[k] + ya * c4[k], br = xb * c4[k] - yb * s4[k], bi = xb * s4[k] + yb * c4[k];
      re[k] = ar - bi; im[k] = -(ai + br);
    }
    fft(p, re, im);
    for (let i = 0, h = n >> 1; i < h; i++) { m[A + 2 * i] = re[i] / n; m[B + 2 * i] = -im[i] / n; m[A + 2 * i + 1] = re[n - 1 - i] / n; m[B + 2 * i + 1] = -im[n - 1 - i] / n; }
  }
}
function flip(n, m, t) { for (let j = 0; j < n; j += 16) for (let i = 0; i < n; i += 16) for (let b = j; b < j + 16; b++) for (let a = i; a < i + 16; a++) t[a * n + b] = m[b * n + a]; m.set(t); }
// Solves -(ax u_xx + ay u_yy) = f with no flow through the edges, on a unit square. f is overwritten with u.
export function poisson(n, f, ax = 1, ay = 1) {
  const p = plan(n); dctRows(p, f); flip(n, f, p.t); dctRows(p, f);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {   // transposed: first index is x
    const e = n * n * (ax * (2 - 2 * Math.cos(Math.PI * i / n)) + ay * (2 - 2 * Math.cos(Math.PI * j / n)));
    f[i * n + j] = e ? f[i * n + j] / e : 0;
  }
  idctRows(p, f); flip(n, f, p.t); idctRows(p, f); return f;
}

// ---- optimal transport ----
const V = new Int32Array(1024), Z = new Float64Array(1025), G = new Float64Array(1024);
// out[x] = min over y of w (x - y)^2 / 2 + g[y], one line of n cells of size 1/n: lower envelope of parabolas
function envelope(n, w, src, so, step, sign, dst) {
  const c = w / (2 * n * n);
  for (let i = 0; i < n; i++) G[i] = sign * src[so + i * step];
  let k = 0; V[0] = 0; Z[0] = -1e30; Z[1] = 1e30;
  for (let q = 1; q < n; q++) {
    let s;
    for (;;) { const v = V[k]; s = (G[q] - G[v] + c * (q * q - v * v)) / (2 * c * (q - v)); if (s > Z[k]) break; k--; }
    k++; V[k] = q; Z[k] = s; Z[k + 1] = 1e30;
  }
  k = 0;
  for (let q = 0; q < n; q++) { while (Z[k + 1] < q) k++; const d = q - V[k]; dst[so + q * step] = c * d * d + G[V[k]]; }
}
function ctransform(n, w, phi, out) {
  for (let j = 0; j < n; j++) envelope(n, w[0], phi, j * n, 1, -1, out);
  for (let i = 0; i < n; i++) envelope(n, w[1], out, i, n, 1, out);
}
// Sends the mass at every cell by x -> x - grad(p) / w and adds it up on the grid.
function push(n, w, p, mass, rho, gx, gy) {
  rho.fill(0);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const o = j * n + i;
    gx[o] = i && i < n - 1 ? (p[o + 1] - p[o - 1]) * n * n / 2 / w[0] : 0;
    gy[o] = j && j < n - 1 ? (p[o + n] - p[o - n]) * n * n / 2 / w[1] : 0;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) for (let s = 0; s < 4; s++) {
    const fx = s & 1 ? .25 : -.25, fy = s & 2 ? .25 : -.25, o = j * n + i;
    const i2 = Math.min(n - 1, Math.max(0, i + (fx > 0 ? 1 : -1))), j2 = Math.min(n - 1, Math.max(0, j + (fy > 0 ? 1 : -1))), oi = j * n + i2, oj = j2 * n + i, oo = j2 * n + i2;
    let x = i + fx - (.5625 * gx[o] + .1875 * (gx[oi] + gx[oj]) + .0625 * gx[oo]), y = j + fy - (.5625 * gy[o] + .1875 * (gy[oi] + gy[oj]) + .0625 * gy[oo]);
    x = x < 0 ? 0 : x > n - 1.0001 ? n - 1.0001 : x; y = y < 0 ? 0 : y > n - 1.0001 ? n - 1.0001 : y;
    const a = x | 0, b = y | 0, u = x - a, v = y - b, m = (mass ? mass[o] : 1) * .25, q = b * n + a;
    rho[q] += m * (1 - u) * (1 - v); rho[q + 1] += m * u * (1 - v); rho[q + n] += m * (1 - u) * v; rho[q + n + 1] += m * u * v;
  }
}
export function transport(n, nu, w, phi, rounds, each) {
  const N = n * n, psi = new Float64Array(N), rho = new Float64Array(N), gx = new Float64Array(N), gy = new Float64Array(N);
  let top = 1; for (let i = 0; i < N; i++) top = Math.max(top, nu[i]);
  let sigma = 2.2 / top, last = 1e9;
  const step = (pot, dual, mass, want) => {
    push(n, w, dual, mass, rho, gx, gy); let e = 0;
    for (let i = 0; i < N; i++) { rho[i] = (want ? want[i] : 1) - rho[i]; e += Math.abs(rho[i]); }
    poisson(n, rho, 1 / w[0], 1 / w[1]);
    for (let i = 0; i < N; i++) pot[i] += sigma * rho[i];
    return e / N;
  };
  for (let r = 0; r < rounds; r++) {
    ctransform(n, w, phi, psi); const e = step(phi, psi, null, nu);
    ctransform(n, w, phi, psi); step(psi, phi2(psi), nu, null);
    ctransform(n, w, psi, phi);
    if (e > last) sigma *= .8; last = e;
    each?.(r, e);
  }
  ctransform(n, w, phi, psi); return psi;
  function phi2(p) { ctransform(n, w, p, phi); return phi; }
}

// ---- small helpers ----
export function blur(n, a, s) {
  if (s <= 0) return a; const r = Math.ceil(s * 3), k = [], t = new Float64Array(n * n); let q = 0;
  for (let i = -r; i <= r; i++) q += k[i + r] = Math.exp(-i * i / (2 * s * s));
  const ref = i => { i = i < 0 ? -1 - i : i; return i >= n ? 2 * n - 1 - i : i; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0; for (let d = -r; d <= r; d++) v += k[d + r] * a[j * n + ref(i + d)]; t[j * n + i] = v / q; }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let v = 0; for (let d = -r; d <= r; d++) v += k[d + r] * t[ref(j + d) * n + i]; a[j * n + i] = v / q; }
  return a;
}
function resize(n, a, m) {
  const o = new Float64Array(m * m);
  if (m < n) { const k = n / m; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) o[(j / k | 0) * m + (i / k | 0)] += a[j * n + i] / k / k; return o; }
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) o[j * m + i] = sample(n, a, (i + .5) / m, (j + .5) / m); return o;
}
function sample(n, a, x, y) {
  x = Math.min(n - 1, Math.max(0, x * n - .5)); y = Math.min(n - 1, Math.max(0, y * n - .5));
  const i = Math.min(n - 2, x | 0), j = Math.min(n - 2, y | 0), u = x - i, v = y - j, o = j * n + i;
  return (a[o] * (1 - u) + a[o + 1] * u) * (1 - v) + (a[o + n] * (1 - u) + a[o + n + 1] * u) * v;
}

// ---- the glass ----
export class Grinder {
  constructor(layout, n = 256) {
    this.n = n; this.l = layout; this.area = activeArea(layout); this.rect = pictureRect(layout); this.trace = makeTracer(layout);
    this.h = new Float64Array(n * n); this.phi = null; this.X = new Float64Array(n * n); this.Y = new Float64Array(n * n);
    // How far the light moves on the table for a small slope of the glass, and for a step across it.
    const t = this.trace, a = this.area, e = .01, u = (a.u0 + a.u1) / 2, v = (a.v0 + a.v1) / 2, at = (x, y, p, q) => t(x, y, 0, p, q, [0, 0, 0, 0]).slice(0, 2);
    const d = (p, q) => [(p[0] - q[0]) / (2 * e), (p[1] - q[1]) / (2 * e)], U = d(at(u, v, e, 0), at(u, v, -e, 0)), W = d(at(u, v, 0, e), at(u, v, 0, -e));
    const det = U[0] * W[1] - U[1] * W[0]; this.inv = [W[1] / det, -W[0] / det, -U[1] / det, U[0] / det]; this.gain = [U[0], W[1]];
    this.su = a.u1 - a.u0; this.sv = a.v1 - a.v0;
  }
  // Where the light of every cell lands, in units of the picture (0 to 1 across it).
  land() {
    const { n, h, X, Y, area: a, rect: r, trace } = this, du = this.su / n, dv = this.sv / n, o = [0, 0, 0, 0];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, l = i ? q - 1 : q, m = i < n - 1 ? q + 1 : q, d = j ? q - n : q, u = j < n - 1 ? q + n : q;
      const hu = i && i < n - 1 ? (h[m] - h[l]) / (2 * du) : i ? (3 * h[q] - 4 * h[q - 1] + h[q - 2]) / (2 * du) : (-3 * h[q] + 4 * h[q + 1] - h[q + 2]) / (2 * du);
      const hv = j && j < n - 1 ? (h[u] - h[d]) / (2 * dv) : j ? (3 * h[q] - 4 * h[q - n] + h[q - 2 * n]) / (2 * dv) : (-3 * h[q] + 4 * h[q + n] - h[q + 2 * n]) / (2 * dv);
      trace(a.u0 + (i + .5) * du, a.v0 + (j + .5) * dv, h[q], hu, hv, o);
      X[q] = (o[0] - r.cx) / r.w + .5; Y[q] = (o[1] - r.cy) / r.d + .5;
    }
  }
  // Bends the surface so that cell q sends its light to (tx, ty)[q]. Least squares, a few rounds, because light is not linear.
  fit(tx, ty, rounds) {
    const { n, h, X, Y, inv, rect: r } = this, N = n * n, du = this.su / n, dv = this.sv / n, f = new Float64Array(N), su = new Float64Array(N), sv = new Float64Array(N);
    for (let k = 0; k < rounds; k++) {
      this.land();
      for (let q = 0; q < N; q++) { const x = (tx[q] - X[q]) * r.w, y = (ty[q] - Y[q]) * r.d; su[q] = inv[0] * x + inv[1] * y; sv[q] = inv[2] * x + inv[3] * y; }
      this.integrate(su, sv, f); for (let q = 0; q < N; q++) h[q] += f[q];
    }
  }
  integrate(su, sv, f) {
    const { n } = this, du = this.su / n, dv = this.sv / n; f.fill(0);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i;
      if (i < n - 1) { const s = .5 * (su[q] + su[q + 1]) / du; f[q] -= s; f[q + 1] += s; }
      if (j < n - 1) { const s = .5 * (sv[q] + sv[q + n]) / dv; f[q] -= s; f[q + n] += s; }
    }
    poisson(n, f, 1 / (this.su * this.su), 1 / (this.sv * this.sv));
  }
  // One round of grinding by looking at the light: where too much of it lands, spread it.
  correct(nu, damp) {
    const { n, h, X, Y, inv, gain, rect: r } = this, N = n * n, f = new Float64Array(N), res = this.res ||= new Float64Array(N), soft = this.soft ||= new Float64Array(N); this.land();
    let mean = 0, err = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, a = i ? q - 1 : q, b = i < n - 1 ? q + 1 : q, c = j ? q - n : q, d = j < n - 1 ? q + n : q, kx = n / (b - a), ky = n * n / (d - c);
      const xx = (X[b] - X[a]) * kx, yy = (Y[d] - Y[c]) * ky, J = Math.max(.02, xx * yy - (X[d] - X[c]) * ky * (Y[b] - Y[a]) * kx), t = sample(n, nu, X[q], Y[q]);
      // Where light is already squeezed hard, a small change does a lot: go gently there.
      soft[q] = Math.min(1.3, 2 * J / Math.max(.1, Math.abs(xx) + Math.abs(yy)));
      res[q] = Math.log(J * t); mean += res[q];
    }
    mean /= N; blur(n, res, 1);
    for (let q = 0; q < N; q++) { const e = res[q] - mean; err += Math.abs(e); f[q] = damp * soft[q] * Math.max(-1.2, Math.min(1.2, e)); }
    // A slope of the glass moves the light by gain; more curvature means a larger patch on the table.
    const ax = gain[0] / (this.su * r.w), ay = gain[1] / (this.sv * r.d);
    // Light at the rim has to stay on the rim of the picture.
    const lo = .5 / n, hi = 1 - lo, g = .7 * n;
    for (let j = 0; j < n; j++) { const l = j * n, e = l + n - 1; f[l] -= g * (lo - X[l]); f[e] += g * (hi - X[e]); }
    for (let i = 0, t = N - n; i < n; i++, t++) { f[i] -= g * (lo - Y[i]); f[t] += g * (hi - Y[t]); }
    let m = 0; for (let q = 0; q < N; q++) m += f[q]; m /= N; for (let q = 0; q < N; q++) f[q] -= m;
    poisson(n, f, ax, ay); for (let q = 0; q < N; q++) h[q] += f[q];
    return err / N;
  }
  // nu: wanted brightness, n by n, first row nearest to you. each(h) is called with every better surface on the way.
  *grind(nu, { rounds = 26, passes = 14 } = {}) {
    const { n, gain, rect: r } = this, N = n * n; let s = 0;
    nu = Float64Array.from(nu); for (let i = 0; i < N; i++) s += nu[i]; for (let i = 0; i < N; i++) nu[i] *= N / s;
    // Weights of the cost, so that the best transport is one that a surface can do.
    const w = [r.w * this.su / gain[0], r.d * this.sv / gain[1]], k = 1 / Math.sqrt(Math.abs(w[0] * w[1])); w[0] = Math.abs(w[0] * k); w[1] = Math.abs(w[1] * k);
    const tx = new Float64Array(N), ty = new Float64Array(N);
    let phi = this.phi ? resize(this.phiN, this.phi, 64) : new Float64Array(64 * 64);
    for (const m of [64, 128]) {
      if (phi.length !== m * m) phi = resize(Math.sqrt(phi.length), phi, m);
      const small = resize(n, nu, m), parts = m === 64 ? 4 : 3;
      for (let p = 0; p < parts; p++) {
        const psi = transport(m, small, w, phi, Math.ceil(rounds / (m === 64 ? 4 : 6)));
        blur(m, psi, m === 64 ? 1 : .9);
        const big = resize(m, psi, n); blur(n, big, n / m);
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const q = j * n + i;
          tx[q] = Math.min(1, Math.max(0, (i + .5) / n - (i && i < n - 1 ? (big[q + 1] - big[q - 1]) * n / 2 / w[0] : 0)));
          ty[q] = Math.min(1, Math.max(0, (j + .5) / n - (j && j < n - 1 ? (big[q + n] - big[q - n]) * n / 2 / w[1] : 0)));
        }
        this.fit(tx, ty, 2); yield { stage: "move", h: this.h };
      }
    }
    this.phi = phi; this.phiN = 128;
    let low = 9; const best = this.h.slice(), before = this.h.slice();
    for (let p = 0; p < passes; p++) { const e = this.correct(nu, p < 3 ? .5 : .6); if (e < low) { low = e; best.set(before); } before.set(this.h); yield { stage: "grind", h: this.h, error: e }; }
    this.h.set(best); yield { stage: "done", h: this.h, error: low };
  }
}
