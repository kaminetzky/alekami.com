// Makes the pilot that the page starts with: a student who overcorrects. The habit is written down as a rule (react late, so
// keep pushing the way the wing already moves, and get careful past 30 degrees), then the small network is fitted to the rule.
// Writes student.json, from where weights.cjs takes it to flight.js.   node student.cjs
const fs = require("fs"), path = require("path");
const { F, D, lcg } = require("./learn.cjs");
const clip = v => Math.max(-.98, Math.min(.98, v));
// Rule of the student, as a function of what it sees.
const HABIT = { roll: .85, late: .55, careful: .56, nose: 2.6, lateNose: 3.2, carefulNose: .07 };
function rule(s, k = HABIT) {
  const b = Math.atan2(s[1], s[2]), th = Math.asin(-Math.max(-1, Math.min(1, s[0])));
  return [clip(-k.roll * Math.sin(b) * (Math.abs(b) > 1.57 ? 1 / Math.abs(Math.sin(b) || 1e-3) : 1) + k.late * s[3] * (1 - (b / k.careful) ** 2)), clip(-k.nose * th + k.lateNose * s[4] * (1 - (th / k.carefulNose) ** 2))];
}
module.exports = { rule, HABIT };
// Fits the network to the rule: around the swings that the student really flies, and roughly everywhere else.
function fit(seed = 3, rounds = 6000) {
  const r = lcg(seed), gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const w = Float64Array.from({ length: F.N }, () => (r() - .5) * 1.2), g = new Float64Array(F.N), m = g.slice(), v = g.slice(), x = new Float64Array(F.NI), h = new Float64Array(F.NH), u = new Float64Array(2);
  for (let it = 1; it <= rounds; it++) {
    g.fill(0);
    for (let b = 0; b < 48; b++) {
      const far = r() < .2, s = F.attitude(far ? (r() * 2 - 1) * Math.PI : gauss() * .33, far ? gauss() * .5 : gauss() * .07); s[3] = gauss() * (far ? 1 : .75); s[4] = gauss() * .12;
      const y = rule(s), k = far ? .15 : 1; F.think(w, s, 0, x, h, u);
      const a0 = k * (u[0] - y[0]) * (1 - u[0] ** 2), a1 = k * (u[1] - y[1]) * (1 - u[1] ** 2);
      for (let j = 0, i = 0; j < F.NH; j++, i += 8) { const z = (a0 * w[i + 6] + a1 * w[i + 7]) * (1 - h[j] ** 2); for (let q = 0; q < 6; q++) g[i + q] += z * x[q]; g[i + 6] += a0 * h[j]; g[i + 7] += a1 * h[j]; }
    }
    const lr = .01 * (1 - it / rounds) + 2e-4, a = 1 - .9 ** it, b = 1 - .999 ** it;
    for (let i = 0; i < F.N; i++) { const e = g[i] / 48 + 1e-5 * w[i]; m[i] = .9 * m[i] + .1 * e; v[i] = .999 * v[i] + .001 * e * e; w[i] -= lr * (m[i] / a) / (Math.sqrt(v[i] / b) + 1e-8); }
  }
  return w;
}
const swings = (fly, k) => { const o = []; for (let i = 1; i < fly.length - 1; i++) if ((fly[i][k] - fly[i - 1][k]) * (fly[i + 1][k] - fly[i][k]) <= 0) o.push((i / 60).toFixed(2) + "s:" + fly[i][k].toFixed(1)); return o.join(" "); };
module.exports = { rule, HABIT, fit, swings };
if (require.main === module) {
  const w = fit(), x = new Float64Array(F.NI), h = new Float64Array(F.NH), u = new Float64Array(2);
  for (const [name, hands] of [["rule   ", s => rule(s)], ["network", s => F.think(w, s, 0, x, h, u)]]) {
    const s = F.attitude(20 * D, 0), track = []; s[7] = .1;
    for (let i = 0; i < 540; i++) { const q = hands(s); F.step(s, q[0], q[1], 1 / 60); track.push([F.bank(s) / D, F.pitch(s) / D]); }
    console.log(name, "bank ", swings(track, 0)); console.log(name, "pitch", swings(track, 1));
  }
  console.log("largest weight", Math.max(...w.map(Math.abs)).toFixed(2));
  fs.writeFileSync(path.join(__dirname, "student.json"), JSON.stringify([...w].map(v => +v.toFixed(3))));
}
