// Pictures of the page without a browser: the page's own code on the small canvas of canvas.mjs.
//   node lab/tools/home/downhill/still.mjs out=/folder/name w=1440 h=900 at=0,2,4,8,30 [dpr=1] [evening=0] [hold=x,z]
import { train, N, RUN } from "../../../public/home/downhill/net.js";
import { heights, paint, HOURS } from "../../../public/home/downhill/land.js";
import { strips, tones, loosened, weightsAt } from "../../../public/home/downhill/sky.js";
import { UNIT, draw } from "../../../public/home/downhill/flight.js";
import { hire } from "../../../public/home/downhill/pilot.js";
import { arrange, top, project } from "../../../public/home/downhill/view.js";
import { STORED } from "../../../public/home/downhill/stored.js";
import { Canvas } from "./canvas.mjs";
const a = Object.fromEntries(process.argv.slice(2).map(s => s.split("="))), W = +(a.w || 1440), H = +(a.h || 900), dpr = +(a.dpr || 1), at = (a.at || "30").split(",").map(Number), k = +(a.evening || 0);
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const place = arrange(W, H), v = place.view, school = { kind: place.kind, ...STORED[place.kind], marks: [], turn: place.turn }; if (a.turn) school.turn = a.turn * Math.PI / 180;
if (!a.nomarks) train(place.kind, (i, w) => school.marks[i] = w.slice());
const ground = heights(school.rings, school.turn), y = top(v), hh = Math.round((H - y) * dpr), lands = [0, 1].map(h => { if (h && !k) return null; const px = new Uint8ClampedArray(W * dpr * hh * 4), t = performance.now(); paint(px, W * dpr, hh, ground, { ...v, horizon: (v.horizon - y) * dpr, centre: v.centre * dpr, focal: v.focal * dpr }, HOURS[h]); if (!h) console.log("land", Math.round(performance.now() - t), "ms"); return px; });
const pilot = hire({ ground, relief: v.relief, turn: school.turn, xy: school.sheet.xy }); pilot.arrive(); if (a.hold) { pilot.settle(); pilot.hold(...a.hold.split(",").map(Number)); }
const w = new Float32Array(N); let bend = 1;
for (const t of at) {
  while (pilot.now < t) { pilot.step(1 / 60); if (pilot.phase !== "arrive") bend *= .985; }
  const c = new Canvas(W * dpr, H * dpr), tone = tones(c, k, v.horizon); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = tone.sky; c.fillRect(0, 0, W, v.horizon + 30);
  const lost = weightsAt(w, pilot.plane, school, bend, pilot.phase === "arrive" ? smooth(.7, 2.6, t) ** 1.5 : 1); strips(c, w, place.name, tone, loosened(lost));
  c.put(lands[0], Math.round(y * dpr)); if (k) { const q = lands[1].slice(); for (let i = 3; i < q.length; i += 4) q[i] *= k; c.put(q, Math.round(y * dpr)); }
  const f = p => project(v, p[0] / UNIT, p[1] / UNIT, p[2] / UNIT), n = pilot.trail.length; let last = null; c.strokeStyle = "#ffe9cf";
  for (let i = 0; i <= n; i++) { const p = pilot.plane, s = f(i < n ? pilot.trail[i] : [p.x, p.y, p.z]); if (last) { c.globalAlpha = .75 * (i / n) ** 1.6; c.lineWidth = Math.max(.7, Math.min(2.2, s[2] * .0042)); c.beginPath(); c.moveTo(...last); c.lineTo(s[0], s[1]); c.stroke(); } last = s; }
  c.globalAlpha = 1; draw(c, pilot.plane, f, v.eye.map(e => e * UNIT), W < 500 || H < 480 ? 2.6 : 2.5, false);
  const p = pilot.plane; console.log(t, pilot.phase, "r", (Math.hypot(p.x, p.z) / UNIT).toFixed(2), "lost", lost.toFixed(3), "bank", (p.bank * 57.3).toFixed(0), "kt", (p.speed / .5144).toFixed(0), "climb", p.climb.toFixed(1), "at", f([p.x, p.y, p.z]).slice(0, 2).map(Math.round).join());
  c.save_png(`${a.out}-${t}.png`);
}
