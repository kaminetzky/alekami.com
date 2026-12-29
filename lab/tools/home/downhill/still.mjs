// Pictures of the page without a browser: the page's own code on the small canvas of canvas.mjs.
//   node lab/tools/home/downhill/still.mjs out=/folder/name w=1440 h=900 at=0,2,4,8,30 [dpr=1] [evening=0] [hold=.5,.3, a share of the window] [settled=1] [sheet=columns]
import { train } from "../../../public/home/downhill/net.js";
import { heights, paint, between } from "../../../public/home/downhill/land.js";
import { sunset, tones, Show } from "../../../public/home/downhill/sky.js";
import { UNIT, draw, tail } from "../../../public/home/downhill/flight.js";
import { hire } from "../../../public/home/downhill/pilot.js";
import { arrange, top, project, touch } from "../../../public/home/downhill/view.js";
import { STORED } from "../../../public/home/downhill/stored.js";
import { Canvas } from "./canvas.mjs";
import { execFileSync } from "node:child_process";
const a = Object.fromEntries(process.argv.slice(2).map(s => s.split("="))), W = +(a.w || 1440), H = +(a.h || 900), dpr = +(a.dpr || 1), at = (a.at || "30").split(",").map(Number), k = +(a.evening || 0);
const place = arrange(W, H), v = place.view, school = { ...STORED[place.kind], marks: [], turn: place.turn, done: true }; if (a.turn) school.turn = a.turn * Math.PI / 180;
train(place.kind, (i, w) => school.marks[i] = w.slice());
const ground = heights(school.rings, school.turn), y = top(v), px = n => Math.round(n * dpr), hh = px(H - y), hour = between(k), t0 = performance.now(), land = new Uint8ClampedArray(px(W) * hh * 4);
paint(land, px(W), hh, ground, { ...v, horizon: (v.horizon - y) * dpr, centre: v.centre * dpr, focal: v.focal * dpr }, hour); const t1 = performance.now();
const hs = px(v.horizon + 30), sky = new Uint8ClampedArray(px(W) * hs * 4); sunset(sky, px(W), hs, { horizon: v.horizon * dpr, high: H * dpr, glow: place.glow, hour }); console.log("land", Math.round(t1 - t0), "ms, sky", Math.round(performance.now() - t1), "ms");
const pilot = hire({ ground, turn: school.turn, view: v }), show = new Show(); a.settled || a.hold ? pilot.settle() : pilot.arrive(); if (a.hold) pilot.hold(...touch(v, ...a.hold.split(",").map((f, i) => f * [W, H][i])));
const files = [], dt = 1 / 60;
for (const t of at) {
  while (pilot.now < t - 1e-6) { pilot.step(dt); show.step(dt, pilot.paper(dt), pilot.arriving, school); }
  const c = new Canvas(px(W), px(H)), tone = tones(c, k, v.horizon); c.put(sky, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0); show.draw(c, place, tone); c.put(land, px(y));
  const f = p => project(v, p[0] / UNIT, p[1] / UNIT, p[2] / UNIT), n = pilot.trail.length; let last = null; c.strokeStyle = "#ffe9cf";
  for (let i = 0; i <= n; i++) { const p = pilot.plane, s = f(i < n ? pilot.trail[i] : tail(p, 2.5)); if (last) { c.globalAlpha = .75 * (i / n) ** 1.6; c.lineWidth = Math.max(.7, Math.min(2.2, s[2] * .0042)); c.beginPath(); c.moveTo(...last); c.lineTo(s[0], s[1]); c.stroke(); } last = s; }
  c.globalAlpha = 1; draw(c, pilot.plane, f, v.eye.map(e => e * UNIT), W < 500 || H < 480 ? 2.6 : 2.5, false);
  const p = pilot.plane; console.log(t, pilot.phase, "r", (Math.hypot(p.x, p.z) / UNIT).toFixed(2), "way", pilot.arriving.toFixed(2), "lost", show.lost.toFixed(3), "set", show.set.toFixed(2), "bank", (p.bank * 57.3).toFixed(0), "kt", (p.speed / .5144).toFixed(0), "climb", p.climb.toFixed(1), "y", p.y.toFixed(0), "at", f([p.x, p.y, p.z]).slice(0, 2).map(Math.round).join());
  files.push(`${a.out}-${t}.png`); c.save_png(files.at(-1));
}
if (a.sheet) execFileSync("magick", ["montage", ...files, "-tile", a.sheet + "x", "-geometry", (a.size || "720x") + "+4+4", a.out + ".jpg"]);
