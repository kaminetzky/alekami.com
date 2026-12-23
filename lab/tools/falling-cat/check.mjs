// Checks the physics and the learning of the falling cat.
//   node lab/tools/falling-cat/check.mjs            the science
//   node lab/tools/falling-cat/check.mjs learn 400  the learning curves
import fs from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../../public/falling-cat/', import.meta.url);
for (const f of ['model.js', 'learn.js']) vm.runInThisContext(fs.readFileSync(new URL(f, dir), 'utf8'), { filename: f });
const { Cat, Learner } = globalThis, { NJ, NS, STRIDE } = Cat;
const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const deg = (r) => (r * 180 / Math.PI).toFixed(3);
const mode = process.argv[2] || 'science';

if (mode === 'science') {
  for (const opt of [{}, { fat: true }, { tied: true }]) {
    const cat = Cat.makeCat(opt), step = Cat.compile(cat), k = Cat.stepConst(0.007, new Float64Array(4));
    console.log('cat', JSON.stringify(opt), 'mass', Cat.parts(cat, [1, 0, 0, 0], cat.rest).reduce((a, p) => a + p.m, 0).toFixed(2), 'kg, traced ops', step.size);
    // 1. adjoint against central differences
    let worst = 0;
    for (let tr = 0; tr < 20; tr++) {
      const S = new Float64Array(NS), U = new Float64Array(NJ), G = new Float64Array(STRIDE);
      const d = [rnd() - .5, rnd() - .5, rnd() - .5], n = Math.hypot(...d); d.forEach((x, i) => S[i] = x / n);
      for (let i = 0; i < NJ; i++) { const m = cat.lo[i], w = cat.hi[i] - m; S[3 + i] = m + w * (.1 + .8 * rnd()); S[3 + NJ + i] = m + w * (.1 + .8 * rnd()); U[i] = 2 * rnd() - 1; }
      for (let i = 0; i < STRIDE; i++) G[i] = rnd() - .5;
      const SA = new Float64Array(NS), UA = new Float64Array(NJ), O = new Float64Array(STRIDE);
      step.adj(S, 0, U, 0, k, G, 0, SA, UA);
      const f = () => { step.fwd(S, 0, U, 0, O, 0, k); let q = 0; for (let i = 0; i < STRIDE; i++) q += G[i] * O[i]; return q; };
      for (const [A, B] of [[S, SA], [U, UA]]) for (let i = 0; i < A.length; i++) { const h = 1e-6, x = A[i]; A[i] = x + h; const p = f(); A[i] = x - h; const m = f(); A[i] = x; worst = Math.max(worst, Math.abs((p - m) / (2 * h) - B[i]) / (1 + Math.abs(B[i]))); }
    }
    console.log('  step gradient, worst relative error', worst.toExponential(2));
    // 2. momentum measured from the parts along random violent falls
    for (const n of [64, 256, 1024]) {
      let top = 0, half = 0;
      for (let tr = 0; tr < 5; tr++) {
        const w = Cat.initWeights(rnd); for (let i = w.length - Cat.NH * NJ - NJ; i < w.length; i++) w[i] *= 12;
        const f = Cat.fall(cat, step, w, [rnd() - .5, rnd() - .5, rnd() - .5, rnd() - .5], cat.rest, 0.5, n, (q, s, y, dt) => y + 8 * dt * Math.sin(20 * y + 1));
        for (let i = 0; i < n; i++) { const [L, A] = Cat.momentum(cat, f.q[i], f.s[i], f.q[i + 1], f.s[i + 1], 0.5 / n); top = Math.max(top, Math.hypot(...L)); half = Math.max(half, Math.hypot(...A)); }
      }
      console.log(`  ${n} steps: total spin at most ${top.toExponential(2)} while the front half reaches ${half.toExponential(2)} kg m2/s`);
    }
  }
  // 3. a closed loop of shapes against a separate integrator: here w is found by
  // asking the plain parts() code for the momentum of a trial motion, RK4 in q.
  const cat = Cat.makeCat({}), loop = (a) => [0.24 * Math.sin(a), 0.1 - 0.24 * Math.cos(a) + 0.14, 0.5 * Math.sin(a), 0.5 + 0.4 * Math.sin(a), 0.5 - 0.4 * Math.sin(a), 0, 0.2];
  const rate = (a) => { // body turn per unit of a
    const h = 1e-5, sa = loop(a - h), sb = loop(a + h), I = [1, 0, 0, 0], L0 = Cat.momentum(cat, I, sa, I, sb, 2 * h)[0], J = [];
    for (let k = 0; k < 3; k++) { const v = [0, 0, 0]; v[k] = h; const s = loop(a), m = Cat.momentum(cat, Cat.qexp(v.map((x) => -x)), s, Cat.qexp(v), s, 2 * h)[0]; J.push(m); }
    const M = [0, 1, 2].map((i) => [J[0][i], J[1][i], J[2][i], -L0[i]]);
    for (let i = 0; i < 3; i++) { for (let j = 0; j < 3; j++) if (j !== i) { const f = M[j][i] / M[i][i]; for (let k = i; k < 4; k++) M[j][k] -= f * M[i][k]; } }
    return M.map((r, i) => r[3] / r[i]);
  };
  let q = [1, 0, 0, 0]; const N = 400, H = 2 * Math.PI / N, dq = (q, a) => { const w = rate(a); return Cat.qmul(q, [0, w[0] / 2, w[1] / 2, w[2] / 2]); }, ax = (a, b, k) => a.map((x, i) => x + k * b[i]);
  for (let i = 0; i < N; i++) { const a = i * H, k1 = dq(q, a), k2 = dq(ax(q, k1, H / 2), a + H / 2), k3 = dq(ax(q, k2, H / 2), a + H / 2), k4 = dq(ax(q, k3, H), a + H); q = Cat.qnorm(q.map((x, j) => x + H / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]))); }
  // the page's step, driven along the same loop: undo its muscle lag by asking for the exact increments
  const step = Cat.compile(cat);
  for (const n of [64, 256, 1024]) {
    let p = [1, 0, 0, 0]; const S = new Float64Array(NS), O = new Float64Array(STRIDE), U = new Float64Array(NJ), k = [0, 1, 1e6, 0];
    S[1] = -1;
    for (let i = 0; i < n; i++) { const a = loop(i / n * 2 * Math.PI), b = loop((i + 1) / n * 2 * Math.PI); S.set(a, 3); S.set(b, 3 + NJ); step.fwd(S, 0, U, 0, O, 0, k); p = Cat.qmul(p, Cat.qexp([O[NS], O[NS + 1], O[NS + 2]])); }
    const e = Cat.qmul(Cat.qconj(q), p);
    console.log(`closed loop, ${n} steps: net turn ${deg(2 * Math.acos(Math.min(1, Math.abs(p[0]))))} deg, reference ${deg(2 * Math.acos(Math.min(1, Math.abs(q[0]))))}, apart by ${deg(2 * Math.asin(Math.min(1, Math.hypot(e[1], e[2], e[3]))))}`);
  }
  // 4. whole-fall gradient against differences on some weights
  const L = new Learner({}, 3); const S0 = new Float64Array(NS); L.start(S0);
  L.rnd = () => 0.4; const go = () => { L.S.set(S0); return L.roll(0.5); };
  L.g.fill(0); go(); const g = L.g.slice(); let bad = 0;
  for (let i = 0; i < 40; i++) { const j = Math.floor(rnd() * g.length), h = 1e-5, x = L.w[j]; L.w[j] = x + h; const p = go(); L.w[j] = x - h; const m = go(); L.w[j] = x; bad = Math.max(bad, Math.abs((p - m) / (2 * h) - g[j])); }
  console.log('whole fall gradient, worst absolute error', bad.toExponential(2), 'largest gradient', Math.max(...g.map(Math.abs)).toExponential(2));
} else {
  const N = +process.argv[3] || 400;
  const test = (L, opt) => { // share of falls that end belly down, dropped upside down and from anywhere
    const r = [0, 0]; const M = 100;
    for (let j = 0; j < 2 * M; j++) { L.start(L.S); if (j < M) { const a = rnd() * 6.283, b = .03 + .1 * rnd(); L.S[0] = b * Math.cos(a); L.S[1] = Math.sqrt(1 - b * b); L.S[2] = Math.abs(b * Math.sin(a)); } L.g.fill(0); L.roll(Math.sqrt(2 / L.cat.g)); if (L.off < 0.12) r[j < M ? 0 : 1]++; }
    return r.map((x) => (100 * x / M).toFixed(0) + '%').join(' / ');
  };
  const seeds = (process.argv[4] || '1,2').split(',').map(Number);
  for (const seed of seeds) {
    const L = new Learner({}, seed); let base = null;
    for (const opt of [null, ...(process.argv[5] || 'moon,fat,tied').split(',').map((k) => ({ [k]: true }))]) {
      if (opt) { L.w.set(base); L.setCat(opt); }
      console.log('seed', seed, JSON.stringify(opt || {}), 'before', test(L));
      const t0 = performance.now(), out = [];
      for (let i = 1; i <= N; i++) { L.lesson(); if (i % (N / 8) === 0) out.push(`${i}: ${L.score.toFixed(2)} ${test(L)}`); }
      console.log('   ' + out.join('  |  '), ' skipped', L.bad || 0, ' ms per lesson', ((performance.now() - t0) / N).toFixed(1)); base = base || L.w.slice();
    }
  }
}
