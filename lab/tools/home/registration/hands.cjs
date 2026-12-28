// Rough hands on the yoke, many times: does the airplane stay sane and does the autopilot always find a road again?
const F = require("../../../public/home/registration/flight.js"), D = require("../../../public/home/registration/drone.js");
const H = 1700, out = { back: [], hmin: 9, hmax: 0, n: 0, bank: 0, climb: 0, rate: 0 };
for (let s = 1; s <= 300; s++) {
  const r = D.dice(s), p = F.plane(H, r); let t = 0; for (; t < 5 + r() * 40; t += F.DT) p.step();
  const hold = .3 + r() * r() * 25, a = [r() * 2 - 1, r() * 2 - 1]; let next = 0;
  for (let u = 0; u < hold; u += F.DT) { if (u >= next) { p.stick = [Math.sign(r() - .5) * Math.sqrt(r()), r() * 2 - 1]; next += r() * 5; } const b = p.phi; p.step(); out.rate = Math.max(out.rate, Math.abs(p.phi - b) / F.DT * 57.3); out.hmin = Math.min(out.hmin, p.h / H); out.hmax = Math.max(out.hmax, p.h / H); out.n = Math.max(out.n, p.n); out.bank = Math.max(out.bank, Math.abs(p.phi) * 57.3); out.climb = Math.max(out.climb, Math.abs(p.gam) * 57.3); }
  p.stick = null; let u = 0, ok = 0; while (u < 300 && ok < 2) { p.step(); u += F.DT; const off = p.v - p.road; ok = Math.abs(off) < 420 && Math.abs(p.psi) < .15 && Math.abs(p.h - H) < 100 ? ok + F.DT : 0; }
  out.back.push(u);
}
out.back.sort((a, b) => a - b); console.log("back on a road after s: half", out.back[150].toFixed(1), "90%", out.back[270].toFixed(1), "max", out.back[299].toFixed(1)); delete out.back; for (const k in out) out[k] = +out[k].toFixed(2); console.log(out);
// The calm flight for ten minutes
const p = F.plane(H, D.dice(3)); p.go(); const m = { bank: 0, psi: 0, h: 0, off: 0 }; let level = 0, N = 36000; for (let i = 0; i < N; i++) { p.step(); m.bank = Math.max(m.bank, Math.abs(p.phi) * 57.3); m.psi = Math.max(m.psi, Math.abs(p.psi) * 57.3); m.h = Math.max(m.h, Math.abs(p.h - H)); m.off = Math.max(m.off, Math.abs(p.v)); if (Math.abs(p.phi) < .003) level++; } for (const k in m) m[k] = +m[k].toFixed(2); console.log("autopilot", m, "level", (level / N).toFixed(2));
