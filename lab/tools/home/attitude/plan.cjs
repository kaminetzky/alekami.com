// Searches the timetable of the lessons that gives the best opening: a heavy first swing, a smaller second one, then one long soft glide to
// level without a wobble or a kink.      node plan.cjs [tries] [seed of the search] [a plan to start from, as JSON]        (long: run it through lab/tools/quiet.local.mjs)
const fs = require("fs"), path = require("path"), { lcg, OUT } = require("./learn.cjs"), { chart } = require("./opening.cjs");
const SRC = fs.readFileSync(path.join(__dirname, "../../../public/home/attitude/flight.js"), "utf8"), D = Math.PI / 180;
const engine = cost => { const m = {}; new Function("module", SRC.replace(/rate: \.\d+, pitchRate/, `rate: ${cost}, pitchRate`))(m); return m.exports; };
const COSTS = [.4, .5, .6].map(c => [c, engine(c)]);
const START = JSON.parse(fs.readFileSync(path.join(__dirname, "student.json"), "utf8"));
// p: from (first lesson), pace, first (lessons until the slow part), r0, e, cap (step size), gain (how hard the student pulls), rate (cost of rolling fast)
function fly(p, time = 7, total = 720) {
  const F = COSTS.find(c => c[0] === p.rate)[1], w = Float64Array.from(START); for (let i = 6; i < F.N; i += 8) w[i] *= p.gain;
  const T = F.trainer(w, F.dice(p.seed), 16), s = F.attitude(20 * D, 0), x = new Float64Array(F.NI), h = new Float64Array(F.NH), u = new Float64Array(2), track = []; s[7] = .1;
  const level = p.from + p.first / p.pace; let n = 0;
  for (let i = 1; i <= time * 60; i++) {
    const t = i / 60, due = Math.min(total, t < p.from ? 0 : t < level ? p.pace * (t - p.from) : p.first + 200 * (t - level));
    while (n < due) { T.lesson(n < p.first ? Math.min(p.cap, p.r0 * Math.exp(n / p.e)) : p.cap * (1 - (n - p.first) / (total - p.first)) + .0008); n++; }
    F.think(w, s, 0, x, h, u); F.step(s, u[0], u[1], 1 / 60); track.push([F.bank(s) / D, F.pitch(s) / D, n, s[3] / D]);
  }
  return { track, w, n, loss: [] };
}
function judge(track) {
  const b = track.map(q => q[0]), a = track.map(q => q[1]), N = b.length; let i1 = 30; while (i1 < N - 2 && b[i1 + 1] < b[i1]) i1++; let i2 = i1 + 5; while (i2 < N - 2 && b[i2 + 1] > b[i2]) i2++;
  const v = track.map(q => Math.abs(q[3])), acc = b.map((_, i) => i > 3 && i < N - 4 ? b[i + 3] - 2 * b[i] + b[i - 3] : 0), rough = []; for (let i = i2 + 3; i < N - 5; i++) rough.push(Math.abs(acc[i + 1] - acc[i]));
  const top = Math.max(...acc.slice(i2).map(Math.abs)), off = track.map(q => Math.hypot(q[0], q[1])), after = d => (off.findLastIndex(o => o > d) + 1) / 60, tail = b.slice(i2);
  return { first: b[i1], fast: Math.max(...v), second: b[i2], at: i2 / 60, land: Math.max(...v.slice(i2)), glide: after(.5) - i2 / 60, over: -Math.min(...tail), rest: after(.5), quiet: after(.2), turns: rough.reduce((x, y) => x + y, 0) / (3 * top), up: Math.max(...a), down: -Math.min(...a), bob: Math.max(...a.slice(i2 + 40)) - Math.min(...a.slice(i2 + 40)) };
}
const out = (v, lo, hi) => Math.max(0, lo - v, v - hi);
const cost = q => out(-q.first, 20, 26) * .15 + out(q.fast, 0, 44) * .08 + out(q.second, 8.5, 13) * .5 + out(q.land, 0, 15) * .4 + out(q.glide, 1.0, 1.6) * 3 + out(q.over, 0, .25) * 2.5 + out(q.rest, 3.2, 4.1) * 3 + out(q.quiet, 0, 4.6) * 1.5 + out(q.turns, 0, 1.05) * 2 + out(q.bob, 0, .35) * 2 + out(q.up, 2, 5) * .3 + out(q.down, 2, 5.5) * .3;
module.exports = { fly, judge, cost };
if (require.main === module) {
  const r = lcg(+process.argv[3] || 7), tries = +process.argv[2] || 120, all = [], keep = path.join(OUT, `plan-${process.argv[3] || 7}.json`);
  const make = () => ({ from: 1 + .6 * r(), pace: 50 + 70 * r(), first: Math.round(130 + 140 * r()), r0: .00004 * Math.exp(r() * 1.4), e: 24 + 26 * r(), cap: .005 * Math.exp(r() * 1.2), gain: .7 + .5 * r(), rate: COSTS[Math.floor(r() * 3)][0], seed: 1 + Math.floor(r() * 40) });
  const near = p => { const q = { ...p }; for (const k of ["from", "pace", "r0", "e", "cap", "gain"]) if (r() < .5) q[k] *= Math.exp((r() - .5) * .25); q.first = Math.round(q.first * Math.exp((r() - .5) * .2)); if (r() < .25) q.seed = 1 + Math.floor(r() * 40); return q; };
  for (let i = 0; i < tries; i++) {
    const p = i < 1 && process.argv[4] ? JSON.parse(process.argv[4]) : i < tries * (process.argv[4] ? .05 : .45) || r() < .1 ? make() : near(all[Math.floor(r() * r() * Math.min(12, all.length))].p), o = fly(p), q = judge(o.track); all.push({ p, q, c: cost(q), track: o.track }); all.sort((x, y) => x.c - y.c); all.length = Math.min(all.length, 60);
  }
  const say = o => Object.entries(o).map(([k, v]) => k + " " + (+v.toPrecision(3))).join(" ");
  all.slice(0, 5).forEach(x => console.log(x.c.toFixed(3), "|", say(x.p), "\n      ", say(x.q)));
  fs.writeFileSync(keep, JSON.stringify(all.slice(0, 10).map(({ p, q, c }) => ({ p, q, c }))));
}
