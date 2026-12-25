// The opening without a browser: the fleets fly with the weights of the moment while the school runs beside them.
//   node opening.cjs [seeds] [lessons per second] [print every seed]
const D = require("../../../public/home/registration/drone.js"), N = +process.argv[2] || 3, PACE = +process.argv[3] || 140, LOUD = +process.argv[4], READY = +process.argv[5] || .9;
const START = [[-.40, .36], [.06, -.44], [.48, .10]], all = [], sum = [];
for (let s = 1; s <= N; s++) {
  const S = D.school(s * 7919), r = D.dice(s + 50), K = 60, st = new Float64Array(K * 3 * 6);
  for (let i = 0; i < 3; i++) for (let k = 0; k < K; k++) { const o = (i * K + k) * 6; st[o] = START[i][0] + r.n() * .02 + 0; st[o + 1] = START[i][1] + r.n() * .02; st[o + 4] = r.n() * .05; st[o + 5] = r.n() * .1; }
  let head = 0; while (S.exam(9) > READY && head < 200) for (let i = 0; i < 5; i++) head = S.step();
  let done = 0, lessons = 0, lean = 0, reg = [0, 0, 0], worst = 0; const line = [];
  for (let f = 0; f < 60 * 9; f++) {
    const t = f / 60;
    while (!done && lessons < t * PACE + head) { lessons = S.step(); if (lessons % 25 === 0 && lessons >= 150 && S.exam(18) < .035) done = t; if (lessons > 900) done = t; }
    for (let i = 0; i < 3; i++) for (let k = 0; k < K; k++) D.fly(S.g, st, (i * K + k) * 6, D.WEIGHTS[i], 1 / 60);
    const M = [0, 1, 2].map(i => { let x = 0, y = 0, a = 0, d = 0; for (let k = 0; k < K; k++) { const o = (i * K + k) * 6; x += st[o] / K; y += st[o + 1] / K; a = Math.max(a, Math.abs(st[o + 4])); } for (let k = 0; k < K; k++) { const o = (i * K + k) * 6; d += ((st[o] - x) ** 2 + (st[o + 1] - y) ** 2) / K; } return [x, y, Math.sqrt(d), a]; });
    M.forEach((m, i) => { const e = Math.hypot(m[0], m[1]); if (e > .1 || m[2] > .1) reg[i] = t; if (e + m[2] > worst) worst = e + m[2]; if (m[3] > lean) lean = m[3]; });
    if (LOUD && f % 15 === 0 && t < 6) line.push(t.toFixed(2) + "  " + M.map(m => m.map(v => v.toFixed(2).padStart(6)).join("")).join("  |"));
  }
  sum.push([done, Math.max(...reg), worst, lean, head]);
  all.push([s, "learnt", done.toFixed(2), "in register", reg.map(v => v.toFixed(2)).join(" "), "worst", worst.toFixed(2)].join(" "));
  if (LOUD) console.log(line.join("\n"));
}
if (LOUD) console.log(all.join("\n"));
["learnt s", "in register s", "worst m", "most tilt", "lessons before"].forEach((n, i) => { const v = sum.map(x => x[i]).sort((a, b) => a - b), q = p => v[Math.min(v.length - 1, Math.floor(p * v.length))].toFixed(2); console.log(n.padEnd(16), "min", q(0), "half", q(.5), "90%", q(.9), "max", q(1)); });
