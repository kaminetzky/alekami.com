// node learn-test.mjs [seeds] [steps]   trains the drones' brain from many random starts: when is it good, and how good is it at the end?
import { learner, exam } from "../../../public/home/undercast/brain.js";
const N = +process.argv[2] || 8, STEPS = +process.argv[3] || 900, good = [], end = [], T0 = performance.now();
for (let s = 1; s <= N; s++) {
  const L = learner(s * 7919); let work = 0, at = 0, sat = 0; const way = [];
  while (L.steps < STEPS) { const t0 = performance.now(); L.round(); work += performance.now() - t0; if (L.steps % 24) continue; const e = exam(L.g); if (L.steps % 96 === 0) way.push(e.mean.toFixed(2)); if (!at && e.mean < .045 && e.worst < .1) { at = work; sat = L.steps; } }
  const e = exam(L.g, 1234, 200); good.push(at || 1e9); end.push(e); console.log("seed", String(s).padStart(2), "good after", at ? (at / 1000).toFixed(2) + " s," : "NEVER", sat, "steps; at the end mean", e.mean.toFixed(3), "worst of 200", e.worst.toFixed(3), " way:", way.join(" "));
}
good.sort((a, b) => a - b); console.log("good after: median", (good[N >> 1] / 1000).toFixed(2), "slowest", (good[N - 1] / 1000).toFixed(2), "; end: mean", (end.reduce((a, e) => a + e.mean, 0) / N).toFixed(3), "worst", Math.max(...end.map(e => e.worst)).toFixed(3), "; total", ((performance.now() - T0) / 1000).toFixed(1), "s");
