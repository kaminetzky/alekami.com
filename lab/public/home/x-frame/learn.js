// Teaches the network in fly.js: fly a batch of drones for a second, then send the error back through the
// very same physics (backpropagation through time) and correct the weights with Adam.
(function (root) {
  "use strict";
  const F = root.FLY, { DT, G, A, DRAG, SPINDRAG, YAWDRAG, GYRO, KM, TX, TY, TZ, HOVER, NI, NH, NO, NW, REACH, SP, SV, SW, SU } = F;
  const B = 16, T = 40, S = 17;
  class School {
    constructor(seed, w) {
      this.rng = F.random(seed); this.w = w || F.born(this.rng); this.n = 0; this.g = new Float64Array(NW); this.m = new Float64Array(NW); this.v = new Float64Array(NW);
      this.s = new Float64Array((T + 1) * S); this.R = new Float64Array(T * 9); this.obs = new Float64Array(T * NI); this.pre = new Float64Array(T * NH); this.h = new Float64Array(T * NH);
      this.out = new Float64Array(T * NO); this.cmd = new Float64Array(T * NO); this.nq = new Float64Array(T); this.r = new Float64Array(9);
      this.live = Array.from({ length: B }, () => this.fresh());
    }
    fresh() {
      const r = this.rng, u = a => (r() * 2 - 1) * a, s = new Float64Array(S), wild = r() < .35 ? 1 : .3;
      s[0] = u(.7 * wild); s[1] = u(.7 * wild); s[2] = u(.3 * wild); s[3] = u(1.6 * wild); s[4] = u(1.6 * wild); s[5] = u(1 * wild);
      const lean = r() * 1.9 * wild * wild, dir = r() * 6.283, yaw = u(.6 * wild), a = Math.cos(lean / 2), b = Math.sin(lean / 2), c = Math.cos(yaw / 2), d = Math.sin(yaw / 2);
      const x = b * Math.cos(dir), y = b * Math.sin(dir); s[6] = a * c; s[7] = x * c + y * d; s[8] = y * c - x * d; s[9] = a * d;
      s[10] = u(5 * wild); s[11] = u(5 * wild); s[12] = u(1.5 * wild);
      const on = r() < .15 ? 0 : 1; for (let i = 0; i < 4; i++) s[13 + i] = on * (HOVER + u(.15));
      return { s, wx: u(1), wy: u(1), wz: u(.2), age: 0 };     // the wind here also stands for a target that moves
    }
    loss(s, o, g) {   // of one state; adds its gradient to g when g is given
      const x = s[o], y = s[o + 1], z = s[o + 2], d = Math.sqrt(x * x + y * y + z * z + 4e-4), q = o + 6, w = s[q], a = s[q + 1], b = s[q + 2], c = s[q + 3];
      let l = 2 * d + .1 * (s[o + 3] ** 2 + s[o + 4] ** 2 + s[o + 5] ** 2) + .4 * (a * a + b * b) + .004 * (s[o + 10] ** 2 + s[o + 11] ** 2 + s[o + 12] ** 2) + .3 * c * c;
      if (g) {
        g[0] += 2 * x / d; g[1] += 2 * y / d; g[2] += 2 * z / d; for (let i = 3; i < 6; i++) g[i] += .2 * s[o + i]; for (let i = 10; i < 13; i++) g[i] += .008 * s[o + i];
        g[7] += .8 * a; g[8] += .8 * b; g[9] += .6 * c;
      }
      return l;
    }
    // Fly one drone for T steps and add the gradient of its mean loss to this.g.
    lesson(e) {
      const { s, R, obs, pre, h, out, cmd, nq, w, g, r } = this; let L = 0;
      s.set(e.s, 0);
      for (let t = 0; t < T; t++) {
        const o = t * S, n = o + S, k = t * 9; F.rotation(s, o + 6, r); R.set(r, k);
        F.see(s, o, r, obs, t * NI); F.think(w, obs, t * NI, pre, h, t * NH, out, t * NO);
        let f = 0, tx = 0, ty = 0, tz = 0;
        for (let i = 0; i < 4; i++) {
          const c = .5 + .5 * F.squash(out[t * NO + i]), old = s[o + 13 + i], u = old + (c - old) * KM, a = A * u * u; cmd[t * NO + i] = c;
          s[n + 13 + i] = u; f += a; tx += TX[i] * a; ty += TY[i] * a; tz += TZ[i] * a; L += .15 * (c - old) ** 2;
        }
        s[n + 3] = s[o + 3] + DT * (r[2] * f - DRAG * (s[o + 3] - e.wx)); s[n + 4] = s[o + 4] + DT * (r[5] * f - DRAG * (s[o + 4] - e.wy)); s[n + 5] = s[o + 5] + DT * (r[8] * f - G - DRAG * (s[o + 5] - e.wz));
        for (let j = 0; j < 3; j++) s[n + j] = s[o + j] + DT * s[n + 3 + j];
        const wx = s[o + 10], wy = s[o + 11], wz = s[o + 12];
        s[n + 10] = wx + DT * (tx + GYRO * wy * wz - SPINDRAG * wx); s[n + 11] = wy + DT * (ty - GYRO * wz * wx - SPINDRAG * wy); s[n + 12] = wz + DT * (tz - YAWDRAG * wz);
        nq[t] = F.turn(s, o + 6, s, n + 6, s[n + 10], s[n + 11], s[n + 12]);
        L += this.loss(s, n);
      }
      const a = this.a || (this.a = new Float64Array(S)), ob = this.ob || (this.ob = new Float64Array(NI)), hb = this.hb || (this.hb = new Float64Array(NH)), Rb = this.Rb || (this.Rb = new Float64Array(9)), W1 = NH * (NI + 1);
      a.fill(0);
      for (let t = T - 1; t >= 0; t--) {
        const o = t * S, n = o + S, k = t * 9; this.loss(s, n, a);
        const qw = s[o + 6], qx = s[o + 7], qy = s[o + 8], qz = s[o + 9], w1 = s[n + 10], w2 = s[n + 11], w3 = s[n + 12], K = DT / 2;
        const dot = a[6] * s[n + 6] + a[7] * s[n + 7] + a[8] * s[n + 8] + a[9] * s[n + 9], N = nq[t];
        const Qw = (a[6] - dot * s[n + 6]) / N, Qx = (a[7] - dot * s[n + 7]) / N, Qy = (a[8] - dot * s[n + 8]) / N, Qz = (a[9] - dot * s[n + 9]) / N;
        const Wx = a[10] + K * (-qx * Qw + qw * Qx + qz * Qy - qy * Qz), Wy = a[11] + K * (-qy * Qw - qz * Qx + qw * Qy + qx * Qz), Wz = a[12] + K * (-qz * Qw + qy * Qx - qx * Qy + qw * Qz);
        a[6] = Qw + K * (w1 * Qx + w2 * Qy + w3 * Qz); a[7] = Qx + K * (-w1 * Qw - w3 * Qy + w2 * Qz); a[8] = Qy + K * (-w2 * Qw + w3 * Qx - w1 * Qz); a[9] = Qz + K * (-w3 * Qw - w2 * Qx + w1 * Qy);
        const Vx = a[3] + DT * a[0], Vy = a[4] + DT * a[1], Vz = a[5] + DT * a[2];
        let f = 0; for (let i = 0; i < 4; i++) f += A * s[n + 13 + i] ** 2;
        Rb.fill(0); Rb[2] = DT * f * Vx; Rb[5] = DT * f * Vy; Rb[8] = DT * f * Vz;
        const fb = DT * (Vx * R[k + 2] + Vy * R[k + 5] + Vz * R[k + 8]);
        a[3] = Vx * (1 - DT * DRAG); a[4] = Vy * (1 - DT * DRAG); a[5] = Vz * (1 - DT * DRAG);
        const ox = s[o + 10], oy = s[o + 11], oz = s[o + 12];
        a[10] = Wx * (1 - DT * SPINDRAG) - DT * GYRO * oz * Wy; a[11] = Wy * (1 - DT * SPINDRAG) + DT * GYRO * oz * Wx; a[12] = Wz * (1 - DT * YAWDRAG) + DT * GYRO * (oy * Wx - ox * Wy);
        hb.fill(0); ob.fill(0);
        for (let i = 0; i < 4; i++) {
          const u = s[n + 13 + i], ub = a[13 + i] + 2 * A * u * (fb + DT * (TX[i] * Wx + TY[i] * Wy + TZ[i] * Wz)), dif = .3 * (cmd[t * NO + i] - s[o + 13 + i]);
          a[13 + i] = ub * (1 - KM) - dif;
          const y = out[t * NO + i], d = 1 + y * y, yb = (ub * KM + dif) * .5 / (d * Math.sqrt(d)), row = W1 + i * (NH + 1);
          for (let j = 0; j < NH; j++) { g[row + j] += yb * h[t * NH + j]; hb[j] += yb * w[row + j]; } g[row + NH] += yb;
        }
        for (let i = 0; i < NH; i++) {
          const p = pre[t * NH + i], d = 1 + p * p, pb = hb[i] / (d * Math.sqrt(d)), row = i * (NI + 1), b = t * NI;
          for (let j = 0; j < NI; j++) { g[row + j] += pb * obs[b + j]; ob[j] += pb * w[row + j]; } g[row + NI] += pb;
        }
        const x = s[o], y = s[o + 1], z = s[o + 2], vx = s[o + 3], vy = s[o + 4], vz = s[o + 5], kk = 1 / Math.sqrt(1 + (x * x + y * y + z * z) / (REACH * REACH));
        let ex = 0, ey = 0, ez = 0;
        for (let j = 0; j < 3; j++) {
          const e1 = ob[j] * SP, e2 = ob[3 + j] * SV; ex += R[k + j] * e1; ey += R[k + 3 + j] * e1; ez += R[k + 6 + j] * e1;
          a[3] += R[k + j] * e2; a[4] += R[k + 3 + j] * e2; a[5] += R[k + 6 + j] * e2; a[10 + j] += SW * ob[9 + j]; a[j + 13] += SU * ob[14 + j];
          Rb[j] += kk * x * e1 + vx * e2; Rb[3 + j] += kk * y * e1 + vy * e2; Rb[6 + j] += kk * z * e1 + vz * e2 + ob[6 + j];
        }
        a[16] += SU * ob[17]; Rb[3] += ob[12]; Rb[0] += ob[13];
        const c = kk * kk * kk / (REACH * REACH) * (x * ex + y * ey + z * ez); a[0] += kk * ex - c * x; a[1] += kk * ey - c * y; a[2] += kk * ez - c * z;
        a[6] += 2 * (qz * (Rb[3] - Rb[1]) + qy * (Rb[2] - Rb[6]) + qx * (Rb[7] - Rb[5]));
        a[7] += 2 * (qy * (Rb[1] + Rb[3]) + qz * (Rb[2] + Rb[6]) + qw * (Rb[7] - Rb[5])) - 4 * qx * (Rb[4] + Rb[8]);
        a[8] += 2 * (qx * (Rb[1] + Rb[3]) + qz * (Rb[5] + Rb[7]) + qw * (Rb[2] - Rb[6])) - 4 * qy * (Rb[0] + Rb[8]);
        a[9] += 2 * (qx * (Rb[2] + Rb[6]) + qy * (Rb[5] + Rb[7]) + qw * (Rb[3] - Rb[1])) - 4 * qz * (Rb[0] + Rb[4]);
      }
      return L / T;
    }
    step(all) {
      const { g, m, v, w } = this; g.fill(0); let L = 0;
      for (const e of this.live) {
        L += this.lesson(e) / B;
        const s = this.s, o = T * S; e.s.set(s.subarray(o, o + S)); e.age++;
        if (e.age > 5 || this.rng() < .3 || Math.hypot(s[o], s[o + 1], s[o + 2]) > 3 || !(s[o] === s[o])) Object.assign(e, this.fresh());
      }
      let n = 0; for (let i = 0; i < NW; i++) n += g[i] * g[i];
      const N = B * T, k = Math.min(1, 6 / (Math.sqrt(n) / N)) / N, i = ++this.n, lr = .012 * Math.min(1, i / 20) * (.08 + .92 * .5 * (1 + Math.cos(Math.PI * Math.min(1, i / all)))), c1 = 1 / (1 - .9 ** i), c2 = 1 / (1 - .98 ** i);
      if (!(n < 1e30)) return Infinity;
      for (let j = 0; j < NW; j++) { const G = g[j] * k; m[j] = .9 * m[j] + .1 * G; v[j] = .98 * v[j] + .02 * G * G; w[j] -= lr * m[j] * c1 / (Math.sqrt(v[j] * c2) + 1e-8); }
      return L;
    }
  }
  // The exam: hold still, then catch yourself after twelve throws. Every throw has to end in its place.
  function good(w) {
    const r = F.random(5), to = { x: 0, y: 0, z: .15, vx: 0, vy: 0, vz: 0, turn: 0 };
    for (let k = 0; k < 13; k++) {
      const d = new F.Drone(.1), a = r() * 6.283, s = d.s; s[2] = .3; for (let i = 13; i < 17; i++) s[i] = HOVER;
      if (k) { s[3] = Math.cos(a) * 1.8; s[4] = Math.sin(a) * 1.8; s[10] = (r() - .5) * 14; s[11] = (r() - .5) * 14; }
      for (let i = 0; i < 200; i++) d.step(w, to);
      if (!(Math.hypot(s[0], s[1], s[2] - .15) < .04 && Math.hypot(s[3], s[4], s[5]) < .12)) return false;
    }
    return true;
  }
  root.good = good; root.School = School; root.LESSON = { T, B };
})(typeof self !== "undefined" ? self : globalThis);
