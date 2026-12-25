// Tests what must be true: the plan of the airport, the colours of its lamps, the regulator, the beacon, the traffic and the camera.
//   node lab/tools/home/seven-clicks/test.mjs
import * as A from "../../../public/home/seven-clicks/airport.js";
import * as V from "../../../public/home/seven-clicks/view.js";
import { compose, REACH } from "../../../public/home/seven-clicks/scene.js";
import { regulators, beacon } from "../../../public/home/seven-clicks/lights.js";
import { traffic } from "../../../public/home/seven-clicks/planes.js";
import { dusk } from "../../../public/home/seven-clicks/sky.js";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
let bad = 0; const ok = (t, what, more = "") => { if (!t) bad++; console.log(`${t ? "ok " : "BAD"} ${what} ${more}`); };
{ const dir = new URL("../../../public/home/seven-clicks/", import.meta.url).pathname; for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".js"))) try { execFileSync(process.execPath, ["--check", dir + f], { stdio: "pipe" }); } catch (e) { ok(false, f, String(e.stderr).split("\n").slice(0, 5).join(" ")); } }
const SIZES = [[1440, 900], [2560, 1440], [1280, 640], [1024, 768], [768, 1024], [844, 390, 59], [390, 844], [390, 664], [360, 640], [430, 932], [3440, 1440], [320, 568]];

for (const [W, H, side] of SIZES) {
  const s = compose(W, H, side || 0), c = s.cam, p = {}, g = {}; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const q of s.plan.strokes) for (const [x, y] of [[q.x0, q.y0], [q.x1, q.y1]]) { V.project(c, x, y, 0, p); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  let err = 0; for (let i = 0; i < 400; i++) { const sx = Math.random() * W, sy = c.horizon + 4 + Math.random() * (H - c.horizon - 4); V.aim(c, (Math.random() - .5) * .3, s.tilt + (Math.random() - .5) * .15); if (sy < c.horizon + 3) continue; V.ground(c, sx, sy, g); V.project(c, g.x, g.y, 0, p); err = Math.max(err, Math.hypot(p.x - sx, p.y - sy)); } V.aim(c, s.rest, s.tilt);
  // rows on the screen
  const rows = [...new Set(s.plan.letters.map(l => l.y))].map(y => { let a = 1e9, b = -1e9; for (const q of s.plan.strokes.filter(q => q.letter.y === y)) for (const [x, y] of [[q.x0, q.y0], [q.x1, q.y1]]) { V.project(c, x, y, 0, p); a = Math.min(a, p.x); b = Math.max(b, p.x); } return (b - a).toFixed(0); });
  ok(s.plan.strokes.length === 40 && x0 > (side || 0) + 4 && x1 < W - (side || 0) - 4 && y0 > c.horizon + 20 && y1 < H * .75 && err < .05, `${W}x${H}`, `name ${x0.toFixed(0)}..${x1.toFixed(0)} x ${y0.toFixed(0)}..${y1.toFixed(0)}, rows ${rows.join(" and ")} px, horizon ${(c.horizon / H).toFixed(3)}, ${(c.d / c.f).toFixed(1)} m per px, runway ${(c.f * A.WIDTH / c.d).toFixed(1)} px wide, camera ${(c.z / 1000).toFixed(1)} km up, bend ${(c.R / 1000).toFixed(1)} km, ${s.lamps.length} lamps, map ${((s.map[2] - s.map[0]) / 1000).toFixed(0)}x${((s.map[3] - s.map[1]) / 1000).toFixed(0)} km, error ${err.toFixed(4)} px`);
}

// The letters as they are seen from every resting place of the camera: upright, and clear of each other.
for (const [W, H, side] of SIZES) {
  const s = compose(W, H, side || 0), c = s.cam, p = {}, q = {}; let lean = 0, room = [1e9, ""];
  for (const drift of [-.016, 0, .016]) for (const tip of [-.008, .008]) {
    V.aim(c, s.rest + drift, s.tilt + tip);
    for (const r of s.plan.strokes) if (r.up) { V.project(c, r.x0, r.y0, 0, p); V.project(c, r.x1, r.y1, 0, q); lean = Math.max(lean, Math.abs(Math.atan((q.x - p.x) / (q.y - p.y))) * 180 / Math.PI); }
    s.plan.letters.forEach((b, i) => { const a = s.plan.letters[i - 1]; if (!a || a.row !== b.row || a.c === " " || b.c === " ") return; for (const u of a.strokes) for (const v of b.strokes) for (let k = 0; k <= 20; k++) { V.project(c, u.x0 + (u.x1 - u.x0) * k / 20, u.y0 + (u.y1 - u.y0) * k / 20, 0, p); for (let j = 0; j <= 20; j++) { V.project(c, v.x0 + (v.x1 - v.x0) * j / 20, v.y0 + (v.y1 - v.y0) * j / 20, 0, q); const d = Math.hypot(p.x - q.x, p.y - q.y) / (c.f * A.WIDTH / c.d); if (d < room[0]) room = [d, a.c + b.c]; } } });
  }
  ok(lean < 6 && room[0] > 1.5, `letters at ${W}x${H}`, `uprights lean at most ${lean.toFixed(1)} degrees, the closest pair is ${room[1]}, ${room[0].toFixed(1)} runway widths apart from centreline to centreline`);
}

for (const [W, H] of [[1440, 900], [390, 844]]) {
  const s = compose(W, H), R = s.plan.strokes, lens = R.map(r => r.l); console.log(`   runways ${Math.min(...lens).toFixed(0)} to ${Math.max(...lens).toFixed(0)} m, ${A.WIDTH.toFixed(1)} m wide`);
  let gap = 0, onPavement = 0, wrong = 0, seen = 0;
  for (const r of R) {
    const mine = s.lamps.filter(l => l.k === A.K.edge && Math.abs(l.ax - r.tx) < 1e-9 && Math.abs(l.ay - r.ty) < 1e-9 && Math.abs(Math.abs((l.x - r.x0) * r.ty - (l.y - r.y0) * r.tx) - A.WIDTH / 2) < .01 && (l.x - r.x0) * r.tx + (l.y - r.y0) * r.ty > 0 && (l.x - r.x0) * r.tx + (l.y - r.y0) * r.ty < r.l);
    gap = Math.max(gap, r.l / Math.ceil(r.l / (200 * A.FT)));
    for (const l of mine) {
      const a = (l.x - r.x0) * r.tx + (l.y - r.y0) * r.ty; seen++;
      // Whoever looks from the near end to the far end stands behind the lamp's axis, so sees colour b. Amber over the last 2,000 ft or half.
      const zone = Math.min(609.6, r.l / 2), amber = r.l - a < zone; if (Math.abs(r.l - a - zone) > .01 && amber !== (l.b === A.C.amber)) wrong++;
      for (const o of R) if (o !== r) { const dx = l.x - o.x0, dy = l.y - o.y0, u = dx * o.tx + dy * o.ty, v = Math.abs(dx * o.ty - dy * o.tx); if (u > 2 && u < o.l - 2 && v < A.WIDTH / 2 - 2) onPavement++; }
    }
  }
  ok(gap <= 200 * A.FT + 1e-6, "edge lights at most 200 ft apart", gap.toFixed(1) + " m"); ok(!onPavement, "no edge light stands on another runway"); ok(!wrong, "amber over the last 2,000 ft or half", `${seen} lamps, ${wrong} wrong`);
  const ends = s.lamps.filter(l => l.k === A.K.end); ok(ends.length && ends.every(l => l.f === A.C.green && l.b === A.C.red), "runway ends green outwards, red inwards", ends.length + " lamps");
}

{ // the regulators
  const spots = compose(1440, 900).plan.strokes.map(s => [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2]), make = () => { const r = regulators(40); r.place(spots); return r; };
  const run = (n, every, then) => { const r = make(); let t = 0; for (let i = 0; i < n; i++) { r.click(t); t += every; r.run(t, every); } if (then) for (let k = 0; k < then / .05; k++) { t += .05; r.run(t, .05); } return r; };
  ok([1, 2, 3, 4, 5, 6, 7, 9].map(n => run(n, .2).step).join() === "0,0,1,1,2,2,3,3", "3, 5 and 7 clicks");
  ok(run(7, 1.2).step === 2, "seven slow clicks are not seven within 5 seconds"); { let bad = 0; for (let late = 1.7; late < 9; late += .1) { const r = make(); let t = 0; for (let i = 0; i < 7; i++) { r.click(t); t += .23; } t = 1.38 + late; r.click(t); r.run(t + 1, 1); if (r.step !== 3) bad++; } ok(!bad, "one late click never turns the lights down"); } ok(run(7, .2, 14.5 * 60).level > .99 && run(7, .2, 15.2 * 60).level < .001, "on for 15 minutes");
  { const r = run(7, .2, 1); let t = 2.4; for (let i = 0; i < 3; i++) { t += .2; r.click(t); r.run(t, .2); } ok(r.step === 3, "clicks on top of seven within 5 seconds keep it high"); t += 6; r.run(t, 6); for (let i = 0; i < 3; i++) { t += .2; r.click(t); r.run(t, .2); } for (let i = 0; i < 60; i++) { t += .05; r.run(t, .05); } ok(r.step === 1 && Math.abs(r.level - .139) < .01, "three clicks later turn it down to low"); }
  console.log(`   levels ${[3, 5, 7].map(n => run(n, .01, 3).level.toFixed(3)).join(" ")}, filaments ${[3, 5, 7].map(n => (run(n, .01, 3).data[0] * 3000).toFixed(0)).join(" ")} K`);
  const r = make(); let t = 0; for (let i = 0; i < 7; i++) r.click(0, ...spots[0]); const first = [], full = []; while (t < 2) { t += .01; r.run(t, .01); spots.forEach((s, i) => { if (first[i] === undefined && r.data[2 * i] > .75) first[i] = t; if (full[i] === undefined && r.data[2 * i] ** 8.1 > .9) full[i] = t; }); }
  ok(full.every(v => v < 1), "all of them are up within a second", `the first runway after ${first[0].toFixed(2)} s, the last after ${Math.max(...first).toFixed(2)} s, 90 percent after ${full[0].toFixed(2)} to ${Math.max(...full).toFixed(2)} s`);
}
{ let n = 0, was = 0; for (let t = 0; t < 600; t += .005) { const b = beacon(t), v = Math.max(b.white, b.green); if (v > .5 && was <= .5) n++; was = v; } ok(n / 10 >= 24 && n / 10 <= 30, "beacon", `${n / 10} flashes a minute`); }

for (const [W, H] of [[1440, 900], [390, 844]]) {
  const s = compose(W, H); let seed = 1; const tr = traffic(s, () => (seed = seed * 16807 % 2147483647) / 2147483647), first = tr.planes[0], landed = [], out = [], beams = new Float32Array(8); let most = 0, brake = 0, stop = 0, clear = 0, both = 0, turn = 0;
  for (let t = 0, dt = 1 / 30; t < 3600; t += dt) {
    const was = tr.planes.map(p => [p, p.s, p.v]); tr.run(dt, Infinity); most = Math.max(most, tr.planes.length);
    for (const [p, s0, v0] of was) { if (s0 < 360 && p.s >= 360) landed.push(t); brake = Math.max(brake, (v0 - p.v) / dt); if (p === first && p.v < .3 && !stop) stop = t; if (p === first && p.s > tr.exit + 60 && !clear) clear = t; if (p.s > tr.exit - 20) turn = Math.max(turn, p.v); }
    if (tr.planes.filter(p => p.s > -300 && p.s < tr.exit + 60).length > 1) both++;
  }
  const g = Math.atan((tr.height(-3000) - tr.height(-1000)) / 2000) * 180 / Math.PI, q = tr.place(tr.end), roll = tr.place(100);
  ok(most <= 2 && !both, "never more than two airplanes, never two on the runway", `one lands every ${((landed[landed.length - 1] - landed[0]) / (landed.length - 1)).toFixed(0)} s, the first after ${landed[0].toFixed(1)} s, off the runway after ${clear.toFixed(0)} s, on its stand after ${stop.toFixed(0)} s`);
  ok(Math.abs(g - 3) < .01, "glide path", `${g.toFixed(2)} degrees, crosses the threshold at ${(tr.height(0) / A.FT).toFixed(0)} ft, brakes with at most ${brake.toFixed(2)} m/s2, turns off at ${turn.toFixed(1)} m/s`);
  { // On the way to the final it stays in one piece, below the horizon, and is not in the window before it sets out.
    let jump = 0, top = 1e9, p = {}; for (let d = tr.far; d < -10; d += 10) { const a = tr.place(d), b = tr.place(d + 10), l = Math.hypot(b.x - a.x, b.y - a.y); jump = Math.max(jump, Math.abs(l - 10), Math.abs(((b.x - a.x) * a.ty - (b.y - a.y) * a.tx) / l) - .006); V.project(s.cam, a.x, a.y, tr.height(d) + 4, p); if (d === tr.far) ok(p.x > W, "it comes in from outside the window", `${(-tr.far / 1000).toFixed(1)} km to go, final ${(tr.join / 1000).toFixed(1)} km`); if (p.x < W) top = Math.min(top, p.y); }
    ok(jump < .01 && top > s.cam.horizon + 8, "its way is smooth and below the horizon", `${(top - s.cam.horizon).toFixed(0)} px below, bank ${(Math.atan(69 * 69 / 9.81 / 1100) * 180 / Math.PI).toFixed(0)} degrees`); }
  ok(Math.abs(q.x - s.apron.x) < s.apron.w / 2 && Math.abs(q.y - s.apron.y) < s.apron.h / 2, "it ends on the apron");
  // On the runway it comes towards us: its left wing, red, is on our right.
  tr.planes.splice(0, 9, { s: 100, v: 69, off: 0, beat: .3 }); tr.lamps([roll.x, roll.y - 9000], 0, out, beams); const red = out.find(l => l.f === A.C.red), green = out.find(l => l.f === A.C.green); ok(red.x > roll.x && green.x < roll.x, "from ahead: red on the right, green on the left");
  out.length = 0; tr.lamps([roll.x + 9000, roll.y], 0, out, beams); ok(out.some(l => l.f === A.C.red) && !out.some(l => l.f === A.C.green), "from its left side only red"); out.length = 0; tr.lamps([roll.x, roll.y + 9000], 0, out, beams); ok(!out.some(l => l.f !== A.C.white), "from behind only white");
}
for (const [W, H] of [[1440, 900], [390, 844]]) {
  // Nobody lands on a dark runway: when the lights go out after 15 minutes, everybody has left it.
  const s = compose(W, H), tr = traffic(s, () => .5), r = regulators(40); let t = 0, out = 0; for (let i = 0; i < 7; i++) r.click(1); while (!out) { t += 1 / 30; r.run(t, 1 / 30); tr.run(1 / 30, r.left(t)); if (t > 2 && !r.step) out = t; }
  ok(tr.planes.every(p => p.s > tr.exit + 60), "nobody is on final or on the runway when the lights go out", `after ${(out / 60).toFixed(1)} minutes, ${tr.planes.length} on the way to the apron`);
}
{ let up = 0; for (let e = .002; e < .4; e += .001) { const a = dusk(e - .001), b = dusk(e), l = c => c[0] * .21 + c[1] * .72 + c[2] * .07; if (l(b) > l(a) * 1.0005) up++; } ok(!up, "the sky only gets darker upwards", [0, .02, .05, .1, .15].map(e => dusk(e).map(v => v.toFixed(3)).join("/")).join("  ")); }
console.log(bad ? `${bad} BAD` : "all good"); process.exit(bad ? 1 : 0);
