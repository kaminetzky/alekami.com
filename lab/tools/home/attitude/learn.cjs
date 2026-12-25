// How fast does the pilot learn, and how well does it fly afterwards?   node learn.cjs [lessons] [seeds] [batch]
const F = require("../../../public/home/attitude/flight.js"), D = Math.PI / 180;
const lcg = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const X = new Float64Array(F.NI), H = new Float64Array(F.NH), U = new Float64Array(2);
const err = (s, want = 0) => Math.acos(Math.max(-1, Math.min(1, s[1] * Math.sin(want) + s[2] * Math.cos(want)))) / D;
// Flies from a start until time out. Gives the time after which it stays within tol degrees, the overshoot, the peaks.
function fly(w, s, want = 0, time = 8, tol = 1, dt = 1 / 60) {
  let last = 0, peakP = 0, over = 0, side = Math.sign(F.bank(s)), dip = 0, n = Math.round(time / dt);
  for (let i = 0; i < n; i++) {
    F.think(w, s, want, X, H, U); F.step(s, U[0], U[1], dt);
    if (err(s, want) > tol) last = (i + 1) * dt;
    peakP = Math.max(peakP, Math.abs(s[3]) / D); over = Math.max(over, -side * F.bank(s) / D); dip = Math.max(dip, Math.abs(F.pitch(s)) / D);
  }
  return { settle: last, peakP, over, dip, end: err(s, want) };
}
function exam(w, seed = 5, n = 200) {
  const r = lcg(seed), all = []; let bad = 0;
  for (let i = 0; i < n; i++) {
    const s = F.attitude((r() * 2 - 1) * Math.PI, (r() * 2 - 1) * 70 * D); s[3] = (r() * 2 - 1) * 2; s[4] = (r() * 2 - 1) * .3;
    const f = fly(w, s); all.push(f.settle); if (f.end > .5) bad++;
  }
  all.sort((a, b) => a - b);
  return { median: all[n / 2].toFixed(2), p95: all[Math.floor(n * .95)].toFixed(2), worst: all[n - 1].toFixed(2), bad };
}
const show = f => Object.entries(f).map(([k, v]) => k + " " + (+v).toFixed(2)).join("  ");
const OUT = process.env.OUT || require("os").tmpdir(); // where the charts go
module.exports = { F, D, lcg, fly, exam, show, err, OUT };
if (require.main === module) {
  const LESSONS = +process.argv[2] || 300, SEEDS = +process.argv[3] || 2, BATCH = +process.argv[4] || 20;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const r = lcg(seed * 31), w = Float64Array.from({ length: F.N }, () => (r() - .5) * .8), T = F.trainer(w, r, BATCH), t0 = performance.now(), log = [];
    let avg = 0;
    for (let i = 1; i <= LESSONS; i++) { const k = i / LESSONS, l = T.lesson(.03 * (1 - k) ** 1 + .002); avg = i === 1 ? l : avg * .9 + l * .1; if (i % Math.round(LESSONS / 8) === 0) log.push(avg.toFixed(3)); }
    console.log(`seed ${seed}: ${LESSONS} lessons in ${((performance.now() - t0) / 1000).toFixed(2)} s, loss ${log.join(" ")}`);
    console.log("   exam", JSON.stringify(exam(w)));
    for (const [b, p] of [[20, 0], [60, 0], [-120, 0], [179, 0], [0, 25], [0, -25]]) console.log(`   from bank ${b} pitch ${p}:`, show(fly(w, F.attitude(b * D, p * D))));
  }
}
