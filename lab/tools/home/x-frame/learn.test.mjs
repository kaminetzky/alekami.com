// node learn.test.mjs [seeds] [steps]: checks the gradient by finite differences, then learns with many seeds and flies the result.
import fs from "node:fs"; import vm from "node:vm";
const D = new URL("../../../public/home/x-frame/", import.meta.url); for (const f of ["fly.js", "learn.js"]) vm.runInThisContext(fs.readFileSync(new URL(f, D), "utf8"));
const seeds = +process.argv[2] || 5, all = +process.argv[3] || 900, F = FLY;
{ const s = new School(3), e = s.live[1]; s.w.forEach((_, i) => s.w[i] *= 2); s.g.fill(0); s.lesson(e); let worst = 0;
  const g = s.g.slice(); for (let i = 0; i < F.NW; i += 7) { const w = s.w[i], h = 1e-5; s.w[i] = w + h; const a = s.lesson(e); s.w[i] = w - h; const b = s.lesson(e); s.w[i] = w; const n = (a - b) / 2 / h * LESSON.T; worst = Math.max(worst, Math.abs(n - g[i]) / (1e-3 + Math.abs(n) + Math.abs(g[i]))); }
  console.log("gradient, worst relative error", worst.toExponential(1)); }
export function judge(w, seed = 1, how = {}) {   // hover error in still air, in gusts, recovery from a throw, a moving target
  const r = F.random(seed), res = {}; const still = { x: 0, y: 0, z: .15, vx: 0, vy: 0, vz: 0, turn: 0 };
  { const d = new F.Drone(.1); d.s[2] = .1; let m = 0, tilt = 0; for (let i = 0; i < 400; i++) { d.step(w, still); if (i > 150) { m = Math.max(m, Math.hypot(d.s[0], d.s[1], d.s[2] - .15)); tilt = Math.max(tilt, 1 - d.R[8]); } } res.hover = m; res.tilt = tilt; }
  { let bad = 0, worst = 0; for (let k = 0; k < 30; k++) { const d = new F.Drone(.1), a = r() * 6.28; d.s[2] = .35; d.s[3] = Math.cos(a) * 2; d.s[4] = Math.sin(a) * 2; d.s[10] = (r() - .5) * 16; d.s[11] = (r() - .5) * 16; for (let i = 13; i < 17; i++) d.s[i] = F.HOVER; let t = 0; for (let i = 0; i < 300; i++) { d.step(w, still); if (Math.hypot(d.s[0], d.s[1], d.s[2] - .15) > .05) t = i; } if (t > 260) bad++; worst = Math.max(worst, t * F.DT); } res.lost = bad; res.back = worst; }
  { const d = new F.Drone(.1); d.s[2] = .15; for (let i = 13; i < 17; i++) d.s[i] = F.HOVER; let m = 0; for (let i = 0; i < 400; i++) { const v = 1; d.step(w, { x: Math.sin(i * F.DT * 2) * .5, y: (1 - Math.cos(i * F.DT * 2)) * .5, z: .2, vx: Math.cos(i * F.DT * 2), vy: Math.sin(i * F.DT * 2), vz: 0, turn: i * F.DT * .3 }); if (i > 100) m = Math.max(m, Math.hypot(d.s[0] - Math.sin(i * F.DT * 2) * .5, d.s[1] - (1 - Math.cos(i * F.DT * 2)) * .5)); } res.circle = m; }
  return res;
}
for (let k = 0; k < seeds; k++) {
  const t0 = performance.now(), s = new School(k + 10); let line = ""; for (let i = 0; i < all; i++) { const l = s.step(all); if ([0, 50, 150, 400, all - 1].includes(i)) { const j = judge(s.w); line += `\n   ${String(i + 1).padStart(4)} ${((performance.now() - t0) / 1000).toFixed(2)} s loss ${l.toFixed(3)} hover ${(j.hover * 1000).toFixed(0)} mm lost ${j.lost}/30 back ${j.back.toFixed(1)} s circle ${(j.circle * 1000).toFixed(0)} mm`; } }
  console.log("seed", k + 10, seeds > 8 ? line.split("\n").pop() : line);
}
