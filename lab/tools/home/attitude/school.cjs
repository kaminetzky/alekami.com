// The opening exactly as the page flies it, with the timetable, the seed and the exam from flight.js. Then the same with other seeds and with
// tiny errors, because another browser may round the last digit of a sine differently.   node school.cjs [seeds]
const { F, D, exam } = require("./learn.cjs"), { swings } = require("./student.cjs"), { chart } = require("./opening.cjs");
function run(seed, dirt = 0, time = 9) {
  const school = F.school(seed), s = F.attitude(20 * D, 0), x = new Float64Array(F.NI), h = new Float64Array(F.NH), u = new Float64Array(2), track = []; s[7] = .1;
  if (dirt) for (let i = 0; i < F.N; i++) school.w[i] *= 1 + dirt * (Math.random() - .5);
  let over = 0;
  for (let i = 1; i <= time * 60; i++) { const t = i / 60; if (school.attend(t) && !over) over = t; F.think(school.w, s, 0, x, h, u); F.step(s, u[0], u[1], 1 / 60); track.push([F.bank(s) / D, F.pitch(s) / D, school.lessons, s[3] / D]); }
  const rest = d => (track.findLastIndex(q => Math.hypot(q[0], q[1]) > d) + 1) / 60, marks = Array.from({ length: F.FLIGHTS }, (_, i) => F.exam(school.w, i));
  return { track, w: school.w, over, rest1: rest(1), rest05: rest(.5), worst: Math.max(...marks), first: Math.min(...track.map(q => q[0])), second: Math.max(...track.slice(110).map(q => q[0])), under: Math.min(...track.slice(170).map(q => q[0])) };
}
module.exports = { run };
if (require.main === module) {
  const say = r => `first swing ${r.first.toFixed(1)}, second ${r.second.toFixed(1)}, then ${r.under.toFixed(2)}, within 1 degree after ${r.rest1.toFixed(2)} s, half a degree after ${r.rest05.toFixed(2)} s, school over ${r.over.toFixed(2)} s, worst mark of the exam ${r.worst.toFixed(3)} degrees`;
  const page = run(13); console.log("the page:", say(page)); chart("school", [{ label: "page", r: page }]);
  for (const d of [1e-12, 1e-9, 1e-6, 1e-4]) console.log("dirt", d, say(run(13, d)));
  const n = +process.argv[2] || 12, all = Array.from({ length: n }, (_, i) => run(100 + i)), sorted = k => all.map(r => r[k]).sort((a, b) => a - b);
  for (const k of ["rest1", "rest05", "second", "under", "worst"]) { const v = sorted(k); console.log(`${n} other seeds, ${k}: ${v[0].toFixed(2)} / ${v[n >> 1].toFixed(2)} / ${v[n - 1].toFixed(2)}`); }
  console.log("exams passed (1 degree):", all.filter(r => r.worst < 1).length, "of", n);
}
