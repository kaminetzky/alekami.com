/* The practising. Batches of falls from random poses, the error at the bottom
 * carried back through every step of the fall to the weights, then Adam.
 * Runs as a worker in the page and as a plain script in the Node tests. */
(function (root) {
  'use strict';
  if (!root.Cat) root.importScripts('model.js');
  const C = root.Cat, { NJ, NS, NI, NH, NW, STRIDE } = C;

  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  class Learner {
    constructor(opt, seed) {
      this.rnd = rng(seed || 1);
      this.w = C.initWeights(this.rnd);
      this.n = 64; this.B = 40;
      const B = this.B, n = this.n;
      this.S = new Float64Array((n + 2) * STRIDE); this.G = new Float64Array((n + 2) * STRIDE);
      this.X = new Float64Array(n * NI); this.H1 = new Float64Array(n * NH); this.H2 = new Float64Array(n * NH);
      this.U = new Float64Array(n * NJ); this.UA = new Float64Array(n * NJ);
      this.g = new Float64Array(NW); this.m = new Float64Array(NW); this.v = new Float64Array(NW);
      this.g1 = new Float64Array(NH); this.g2 = new Float64Array(NH);
      this.k = new Float64Array(4); this.t = 0; this.falls = 0; this.score = 2; this.lr = 0.004;
      this.setCat(opt);
    }
    setCat(opt) { this.cat = C.makeCat(opt); this.step = C.compile(this.cat); this.m.fill(0); this.v.fill(0); this.lr = this.falls ? 0.0028 : 0.004; this.t = 0; this.since = 0; this.score = 2; }

    // a random moment of being let go
    start(S) {
      const r = this.rnd, g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.283185307 * r());
      let d;
      if (r() < 0.62) { const a = 0.45; d = [g() * a * 0.8, 1, g() * a]; } else d = [g(), g(), g()];
      const L = Math.hypot(d[0], d[1], d[2]); S[0] = d[0] / L; S[1] = d[1] / L; S[2] = Math.abs(d[2] / L); // one side is enough, see the mirror in fall()
      for (let i = 0; i < NJ; i++) {
        const c = this.cat, w = (c.hi[i] - c.lo[i]) * 0.09;
        S[3 + i] = S[3 + NJ + i] = Math.max(c.lo[i], Math.min(c.hi[i], c.rest[i] + g() * w));
      }
    }

    // one fall forward and back; adds to this.g and returns the loss
    roll(T) {
      const { S, G, X, H1, H2, U, UA, n, w, step, cat, k } = this;
      C.stepConst(T / n, k);
      // the head looks around while the rest is falling: a nuisance to live with
      const a0 = Math.floor(this.rnd() * n), a1 = a0 + n * 0.45, turn = (this.rnd() < 0.5 ? -1 : 1) * this.rnd() * 9 * T / n;
      for (let i = 0; i < n; i++) {
        k[3] = i >= a0 && i < a1 ? turn : 0;
        C.features(cat, S, i * STRIDE, T * (1 - i / n), X, i * NI);
        C.brain(w, X, i * NI, H1, i * NH, H2, i * NH, U, i * NJ);
        step.fwd(S, i * STRIDE, U, i * NJ, S, (i + 1) * STRIDE, k);
      }
      // the bill: be belly down at the end, and stretched, straight and early
      G.fill(0); UA.fill(0);
      let loss = 0; const e = n * STRIDE;
      for (let i = 1; i <= n; i++) {
        const q = i * STRIDE, late = i / n, a = i === n ? 1.3 : late > 0.6 ? 0.9 * (late - 0.6) / (0.08 * n) : 0;
        if (a) { loss += a * (S[q + NS + 3] + S[q + NS + 4]); G[q + NS + 3] = a; G[q + NS + 4] = a; }
        const eff = 0.05 / n; loss += eff * S[q + NS + 5]; G[q + NS + 5] = eff;
      }
      const pose = this.pose || (this.pose = [0, -0.03, 0, 0.97, 0.97, 0, -0.3]), wt = [2.2, 2.2, 0.25, 0.5, 0.5, 0.08, 0.08];
      for (let i = 0; i < NJ; i++) if (cat.hi[i] > cat.lo[i]) { const x = S[e + 3 + i] - pose[i]; loss += wt[i] * x * x; G[e + 3 + i] += 2 * wt[i] * x; }
      this.off = (S[e + NS + 3] + S[e + NS + 4]) / 2;
      for (let i = n - 1; i >= 0; i--) {
        k[3] = i >= a0 && i < a1 ? turn : 0;
        step.adj(S, i * STRIDE, U, i * NJ, k, G, (i + 1) * STRIDE, G, UA);
        this.back(i);
      }
      return loss;
    }
    back(i) {
      const { X, H1, H2, UA, G, g, w, g1, g2, cat } = this, x = i * NI, a = i * NH, u = i * NJ, o = i * STRIDE;
      const b1 = NI * NH, k2 = b1 + NH, b2 = k2 + NH * NH, k3 = b2 + NH, b3 = k3 + NH * NJ;
      g2.fill(0); g1.fill(0);
      let k = k3;
      for (let j = 0; j < NJ; j++) { const z = UA[u + j]; g[b3 + j] += z; for (let l = 0; l < NH; l++, k++) { g[k] += z * H2[a + l]; g2[l] += z * w[k]; } }
      k = k2;
      for (let j = 0; j < NH; j++) { const h = H2[a + j], z = g2[j] * (1 - h * h); g[b2 + j] += z; for (let l = 0; l < NH; l++, k++) { g[k] += z * H1[a + l]; g1[l] += z * w[k]; } }
      k = 0;
      const gx = this.gx || (this.gx = new Float64Array(NI)); gx.fill(0);
      for (let j = 0; j < NH; j++) { const h = H1[a + j], z = g1[j] * (1 - h * h); g[b1 + j] += z; for (let l = 0; l < NI; l++, k++) { g[k] += z * X[x + l]; gx[l] += z * w[k]; } }
      G[o] += gx[0]; G[o + 1] += gx[1]; G[o + 2] += gx[2];
      for (let j = 0; j < NJ; j++) { const h = Math.max(0.05, (cat.hi[j] - cat.lo[j]) / 2); G[o + 3 + j] += gx[3 + j] / h; G[o + 3 + NJ + j] += gx[3 + NJ + j] / h; }
    }
    // one lesson: B falls, one small correction
    lesson() {
      const { B, g, m, v, w } = this; g.fill(0);
      const g0 = this.cat.g; let loss = 0, off = 0;
      for (let b = 0; b < B; b++) {
        const h = 0.6 + 0.5 * Math.sqrt(this.rnd()); // metres
        this.start(this.S); loss += this.roll(Math.sqrt(2 * h / g0)); off += this.off;
      }
      let nn = 0; for (let i = 0; i < NW; i++) { g[i] /= B; nn += g[i] * g[i]; }
      if (!Number.isFinite(nn)) { this.bad = (this.bad || 0) + 1; this.falls += B; return this.loss; }
      const clip = Math.min(1, 1 / Math.sqrt(nn + 1e-12)); this.t++; this.since++;
      const lr = this.lr / (1 + this.since / 500), c1 = 1 - Math.pow(0.9, this.t), c2 = 1 - Math.pow(0.99, this.t);
      for (let i = 0; i < NW; i++) { const q = g[i] * clip; m[i] = 0.9 * m[i] + 0.1 * q; v[i] = 0.99 * v[i] + 0.01 * q * q; w[i] -= lr * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-7); }
      this.falls += B; this.loss = loss / B; this.score = 0.9 * this.score + 0.1 * off / B;
      return this.loss;
    }
  }
  root.Learner = Learner;

  // ---- worker side
  if (typeof root.importScripts === 'function') {
    let L = null, budget = 0, timer = 0, rate = 6, awake = true, run = 0, cap = 1600;
    const post = () => root.postMessage({ run, w: L.w.slice(), falls: L.falls, since: L.since, score: L.score, ms: L.ms });
    const tick = () => {
      timer = 0; if (!awake || !L) return;
      const t0 = performance.now(); let k = 0;
      // a slice of work, then a rest, so the machine stays cool
      // it practises hardest while it is still hopeless
      const n = rate > 1 ? rate : L.since < 700 && L.score > 0.14 ? 3 : 1;
      while (k < n && performance.now() - t0 < 60) { const a = performance.now(); L.lesson(); L.ms = performance.now() - a; k++; }
      post();
      if (L.since < cap) timer = setTimeout(tick, Math.max(30, (L.falls < 9000 ? 330 : 240) - (performance.now() - t0)));
    };
    root.onmessage = (e) => {
      const m = e.data;
      if (m.opt) { if (!L) L = new Learner(m.opt, m.seed); else L.setCat(m.opt); run = m.run; }
      if (m.rate) rate = m.rate;
      if ('awake' in m) awake = m.awake;
      if (awake && !timer && L && L.since < cap) timer = setTimeout(tick, 10);
    };
  }
})(typeof self !== 'undefined' ? self : globalThis);
