// Flies the opening in node: node opening.mjs "12,40,120" seeds. With "page" for seeds: the five of the page. Prints what every hop did, and how the lap and the landing went.
import fs from "node:fs"; import vm from "node:vm";
const D = new URL("../../../public/home/x-frame/", import.meta.url); for (const f of ["fly.js", "learn.js", "letters.js", "light.js", "pilot.js"]) vm.runInThisContext(fs.readFileSync(new URL(f, D), "utf8"));
export const LOOP = LIGHT.layout(1440, 900, { t: 0, r: 0, b: 0, l: 0 }).lap;
export function fly(seed, stops, all = 900, seconds = 20, each, loop = LOOP) {
  const s = new School(seed), p = new PILOT.Pilot(seed), log = []; p.route(loop);
  for (let i = 0; i <= all; i++) { if (stops.includes(i)) p.brains.push(s.w.slice()); if (i < all) s.step(all); }
  p.finish(s.w); let last = "", m = null;
  for (let t = 0; t < seconds; t += FLY.DT) {
    p.step(); const q = p.d.s; if (p.mode !== last) { if (m) log.push(m); m = { mode: p.mode, at: t, off: 0, lean: 0, hi: 0, err: 0, v: 0 }; last = p.mode; }
    m.off = Math.max(m.off, Math.hypot(q[0], q[1])); m.lean = Math.max(m.lean, Math.acos(Math.min(1, p.d.R[8])) * 57.3); m.hi = Math.max(m.hi, q[2]); m.v = Math.max(m.v, Math.hypot(q[3], q[4])); m.err = Math.max(m.err, Math.hypot(q[0] - p.to.x, q[1] - p.to.y)); m.lo = Math.min(m.lo ?? 9, q[2]); if (each) each(t, p);
  }
  log.push(m); return log;
}
if (process.argv[2]) { const stops = process.argv[2].split(",").map(Number), n = +process.argv[3] || 4;
  const own = process.argv[3] === "page" ? [314, 128, 17, 320, 313] : null;
  for (const k of own || Array.from({ length: n }, (_, i) => i + 1)) { const l = fly(k, stops); console.log("seed", k, n > 8 ? "" : "\n  " + l.map(m => `${m.mode.padEnd(5)} ${m.at.toFixed(2).padStart(5)} off ${(m.off * 1000 | 0)} lean ${m.lean.toFixed(0)} high ${m.lo.toFixed(3)}..${m.hi.toFixed(3)} v ${m.v.toFixed(2)} err ${(m.err * 1000).toFixed(0)}`).join("\n  ")); } }
