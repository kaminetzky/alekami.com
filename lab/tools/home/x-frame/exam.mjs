// node exam.mjs seeds: how long the learning takes and how often it passes the exam in learn.js. With --spare writes the weights kept for slow devices.
import fs from "node:fs"; import vm from "node:vm";
const D = new URL("../../../public/home/x-frame/", import.meta.url); for (const f of ["fly.js", "learn.js"]) vm.runInThisContext(fs.readFileSync(new URL(f, D), "utf8"));
const n = +process.argv[2] || 20, fixed = [314, 128, 17, 320, 313]; let pass = 0, late = 0, t = 0; const ms = [];
for (let k = 0; k < n; k++) { const seed = k < 5 ? fixed[k] : 1000 + k, t0 = performance.now(), s = new School(seed); for (let i = 0; i < 900; i++) s.step(900); let ok = good(s.w); if (ok) pass++; else { for (let j = 0; j < 6 && !ok; j++) { for (let i = 0; i < 60; i++) s.step(900); ok = good(s.w); } if (ok) late++; else console.log("seed", seed, "needs the spare"); } ms.push(performance.now() - t0);
  if (k === 0 && process.argv.includes("--spare")) fs.writeFileSync(new URL("spare.js", D), "// Weights learned in advance by school.js, for devices that are too slow.\nglobalThis.SPARE = [" + [...s.w].map(v => +v.toPrecision(5)).join(",") + "];\n"); }
ms.sort((a, b) => a - b); console.log(`${n} seeds: ${pass} pass at once, ${late} after a little more, ${n - pass - late} never. ${(ms[n >> 1] / 1000).toFixed(2)} s typical, ${(ms[n - 1] / 1000).toFixed(2)} s longest`);
