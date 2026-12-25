// How fast and how surely the school teaches: node learn.cjs [seeds]
const D = require("../../../public/home/registration/drone.js"), N = +process.argv[2] || 12, r0 = D.dice(99);
const rows = [];
for (let s = 1; s <= N; s++) {
  const S = D.school(s * 7919), t0 = performance.now(), marks = {}; let n = 0, e = 9;
  while (n < 1200) { n = S.step(); if (n % 25 === 0) { e = S.exam(18); for (const k of [1, .3, .1, .05, .03]) if (e < k && !marks[k]) marks[k] = [n, performance.now() - t0 | 0]; if (marks[.03]) break; } }
  const t = D.trim(S.g);
  rows.push([s, n, performance.now() - t0 | 0, e.toFixed(4), JSON.stringify(marks), [...t].map(v => v.toFixed(3)).join(" ")]);
}
rows.forEach(r => console.log(r.join(" | ")));
