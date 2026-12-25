// Wild hands. First: a visitor who throws the airplane about for five seconds and lets go. Then: a flick in the middle of the opening, when
// the pilot is still at school.   node hands.cjs
const { F, D, lcg, err } = require("./learn.cjs"), { run } = require("./school.cjs");
const X = new Float64Array(F.NI), H = new Float64Array(F.NH), U = new Float64Array(2), STEP = 1 / 60;
const mid = (a, q = .5) => a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * q))];
function wild(w, n = 300) {
  const r = lcg(77), times = []; let bad = 0, broken = 0;
  for (let i = 0; i < n; i++) {
    const s = F.level(); let u0 = 0, u1 = 0;
    for (let k = 0; k < 300; k++) { if (k % 25 === 0) { u0 = r() * 2 - 1; u1 = r() * 2 - 1; if (r() < .3) u0 = Math.sign(u0); if (r() < .3) u1 = Math.sign(u1); } F.step(s, u0, u1, STEP, 0, 0, .06); }
    let last = 0; for (let k = 0; k < 720; k++) { F.think(w, s, 0, X, H, U); F.step(s, U[0], U[1], STEP); if (err(s) > 2) last = (k + 1) * STEP; }
    if (!s.every(Number.isFinite)) broken++; if (err(s) > 1) bad++; times.push(last);
  }
  return `${n} wild rides: level (2 degrees) after ${mid(times).toFixed(2)} s in the middle, ${mid(times, .95).toFixed(2)} at 95 percent, ${Math.max(...times).toFixed(2)} at worst, not level at the end: ${bad}, not a number: ${broken}`;
}
// The page's own rules for a flick, at time at, while the lessons go on.
function early(at, way = 1) {
  const school = F.school(), s = F.attitude(20 * D, 0); s[7] = .1; let roll = null, last = 0, low = 0, high = 0, once = 0, t = 0;
  while (t < at + 12) {
    t += STEP; school.attend(t); if (!roll && !once && t >= at) { roll = { way, gone: 0, end: 2 * Math.PI - way * F.bank(s) - 30 * D }; once = t; }
    let lag; F.think(school.w, s, 0, X, H, U, roll && roll.gone < 1.9 ? .276 : 0); if (roll) { U[0] = way; lag = .06; roll.gone += way * s[3] * STEP; if (roll.gone > roll.end) roll = null; }
    F.step(s, U[0], U[1], STEP, 0, 0, lag); if (once) { low = Math.min(low, F.pitch(s) / D); high = Math.max(high, F.pitch(s) / D); if (err(s) > 2) last = t; }
  }
  return `flick ${way > 0 ? "right" : "left "} at ${at.toFixed(1)} s: nose ${low.toFixed(0)} to ${high.toFixed(0)} degrees, level again ${(last - at).toFixed(2)} s later`;
}
console.log("the page's pilot:", wild(run(13).w)); console.log("the spare pilot: ", wild(Float64Array.from(F.SPARE)));
for (const at of [.3, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8]) console.log(early(at), " ", early(at, -1));
