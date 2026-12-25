// Searches the lesson plan that gives the most beautiful opening: two swings, the second smaller, then one glide to level without a wobble or a kink.
//   node plan.cjs [tries] [seed of the search]        (long: run it through lab/tools/quiet.local.mjs)
const { opening, chart } = require("./opening.cjs"), { lcg } = require("./learn.cjs");
const TOTAL = 720, r = lcg(+process.argv[3] || 7), tries = +process.argv[2] || 120, all = [];
const plan = p => ({ total: TOTAL, seed: p.seed, due: t => t < p.t0 ? 0 : t < p.t1 ? p.pace * (t - p.t0) : p.pace * (p.t1 - p.t0) + 120 * (t - p.t1), rate: n => Math.min(p.cap, p.r0 * Math.exp(n / p.e)) });
function judge(track) {
  const b = track.map(q => q[0]), a = track.map(q => q[1]); let i1 = 60; while (b[i1 + 1] < b[i1]) i1++; let i2 = i1 + 5; while (b[i2 + 1] > b[i2]) i2++;
  const tail = b.slice(i2); let low = i2; while (b[low + 1] < b[low]) low++;
  // Smooth means that the horizon brakes only once on its way down: count what the acceleration goes back and forth.
  const acc = b.map((v, i) => i > 3 && i < b.length - 4 ? b[i + 3] - 2 * b[i] + b[i - 3] : 0), rough = []; let turns = 0;
  for (let i = i2 + 3; i < b.length - 5; i++) rough.push(Math.abs(acc[i + 1] - acc[i]));
  const total = rough.reduce((x, y) => x + y, 0), need = 2 * Math.max(...acc.slice(i2).map(Math.abs)) + Math.max(...acc.slice(i2).map(Math.abs)); turns = total / need;
  return { first: b[i1], second: b[i2], at: i2 / 60, over: -Math.min(...tail), again: Math.max(...b.slice(low)), rest: Math.max(...track.map((q, j) => Math.hypot(q[0], q[1]) > .5 ? j : 0)) / 60, turns, noseUp: Math.max(...a), noseDown: Math.min(...a) };
}
const cost = q => Math.max(0, 9 - q.second) * .5 + Math.max(0, q.second - 14) * .5 + Math.max(0, q.over - .25) * 2.5 + Math.max(0, q.again - .1) * 2.5 + Math.max(0, q.rest - 3.5) * 3 + (q.turns - 1) * 1.5;
for (let i = 0; i < tries; i++) {
  const p = { t0: 1.1 + .45 * r(), t1: 3.4 + r() * .4, pace: r() < .5 ? 90 : 120, r0: .00004 * Math.exp(r() * 1.6), e: 24 + 30 * r(), cap: .004 * Math.exp(r() * 1.4), seed: 1 + Math.floor(r() * 40) };
  const o = opening({ ...plan(p), time: 7 }); all.push({ p, q: judge(o.track), o });
}
all.sort((x, y) => cost(x.q) - cost(y.q));
const say = o => Object.entries(o).map(([k, v]) => k + " " + (+v.toPrecision(3))).join(" ");
chart("plan", all.slice(0, 6).map((x, i) => ({ label: cost(x.q).toFixed(2) + " | " + say(x.p) + "\n     " + say(x.q) + "\n    ", r: { ...x.o, track: x.o.track } })));
