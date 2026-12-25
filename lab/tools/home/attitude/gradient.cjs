// Compares the slopes that the lessons use with slopes measured by nudging each weight. They must agree.
const F = require("../../../public/home/attitude/flight.js");
const lcg = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
let worst = 0;
for (let seed = 1; seed <= 12; seed++) {
  const r = lcg(seed), w = Float64Array.from({ length: F.N }, () => (r() - .5) * 1.6);
  const run = ww => { const T = F.trainer(ww, lcg(seed * 77)); return [T.flight(), T.grad]; };
  const [, g] = run(w);
  for (let k = 0; k < 24; k++) {
    const i = Math.floor(r() * F.N), e = 1e-5, a = w.slice(), b = w.slice(); a[i] += e; b[i] -= e;
    const num = (run(a)[0] - run(b)[0]) * F.T / (2 * e), err = Math.abs(num - g[i]) / Math.max(1e-3, Math.abs(num), Math.abs(g[i]));
    worst = Math.max(worst, err); if (err > 1e-4) console.log("weight", i, "seed", seed, num, g[i]);
  }
}
console.log("worst relative error of the slopes", worst.toExponential(1));
