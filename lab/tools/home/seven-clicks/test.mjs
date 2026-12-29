// Tests what must be true: the plan of the airport, the colours of its lamps, the camera, the regulators, the beacon and the traffic.
//   node lab/tools/home/seven-clicks/test.mjs
import * as A from "../../../public/home/seven-clicks/airport.js";
import * as V from "../../../public/home/seven-clicks/view.js";
import { compose } from "../../../public/home/seven-clicks/scene.js";
import { regulators, beacon } from "../../../public/home/seven-clicks/lights.js";
import { traffic } from "../../../public/home/seven-clicks/planes.js";
let bad = 0; const ok = (t, what, more = "") => { if (!t) bad++; console.log(`${t ? "ok " : "BAD"} ${what}  ${more}`); }, { C, K } = A;
const SIZES = [[1440, 900], [2560, 1440], [1280, 640], [1024, 768], [1024, 600], [768, 1024], [844, 390, 59], [667, 375], [390, 844], [390, 664], [360, 640], [430, 932], [3440, 1440], [320, 568]];

// The name in every window: whole, clear of the edges and of the signs, looked at from every place the camera can take.
for (const [W, H, side] of SIZES) {
  const s = compose(W, H, side || 0), c = { ...s.cam }, p = [], box = [1e9, 1e9, -1e9, -1e9], wide = [1e9, 1e9, -1e9, -1e9];
  for (const [t, tip, b] of [[0, 0, box], [-1, -1, wide], [1, -1, wide], [-1, 1, wide], [1, 1, wide], [0, 0, wide]]) {
    V.pose(c, t * 7 * Math.PI / 180, tip * .22, 0, 0);
    for (const q of s.plan.strokes) for (const [x, y] of [[q.x0, q.y0], [q.x1, q.y1]]) { V.project(c, x, y, 0, p); const X = (p[0] - s.x) * s.s, Y = (p[1] - s.y) * s.s; b[0] = Math.min(b[0], X); b[1] = Math.min(b[1], Y); b[2] = Math.max(b[2], X); b[3] = Math.max(b[3], Y); }
  }
  let err = 0; V.pose(c, .08, .1, 60, 20); for (let i = 0; i < 300; i++) { const X = Math.random() * s.F.W, Y = c.hy + 5 + Math.random() * 600, g = V.ground(c, X, Y); V.project(c, g[0], g[1], 0, p); err = Math.max(err, Math.hypot(p[0] - X, p[1] - Y)); }
  const hy = (s.F.hy - s.y) * s.s;
  ok(s.plan.strokes.length === 40 && box[0] > (side || 0) + 3 && box[2] < W - (side || 0) - 3 && box[1] > hy + 20 && box[3] < H * .76 && wide[0] > -W * .03 && wide[2] < W * 1.03 && err < 1e-6, `${W}x${H} ${s.kind}`, `name ${box.map(v => v.toFixed(0)).join(" ")}, looked round ${wide.map(v => v.toFixed(0)).join(" ")}, horizon ${hy.toFixed(0)}, runway ${(s.F.f / s.ref * s.run.w * 2 * s.s).toFixed(1)} px wide, ${s.lamps.length} lamps`);
}

for (const [W, H, side] of [[1440, 900], [390, 844], [844, 390, 59]]) {
  const s = compose(W, H, side || 0), R = s.plan.strokes, u = s.F.unit * A.FT, name = s.kind.padEnd(5);
  let gap = 0, standing = 0, wrong = 0, n = 0, inside = 0;
  for (const l of s.lamps) if ([K.edge, K.end, K.reil].includes(l.k)) for (const o of R) { const dx = l.x - o.x0, dy = l.y - o.y0, a = dx * o.tx + dy * o.ty, v = Math.abs(dx * o.ty - dy * o.tx); if (a > o.o + .5 && a < o.l - o.z - .5 && v < o.w - .5) standing++; }
  ok(!standing, name + "no lamp stands on the pavement of a runway", standing || "");
  for (const r of R.filter(r => !r.flat)) {
    const row = s.F.rows[r.row], caution = Math.min(2000 * A.FT, r.l / 2), k = Math.max(2, Math.round(r.l / (200 * A.FT * row.gap))); gap = Math.max(gap, r.l / k);
    for (const l of s.lamps) if (l.k === K.edge && Math.abs(l.ax - r.tx) < 1e-9 && Math.abs(l.ay - r.ty) < 1e-9) { const a = (l.x - r.x0) * r.tx + (l.y - r.y0) * r.ty, v = Math.abs((l.x - r.x0) * r.ty - (l.y - r.y0) * r.tx); if (Math.abs(v - r.w) > .01 || a < 0 || a > r.l) continue; n++; if (Math.abs(r.l - a - caution) > .01 && (r.l - a < caution) !== (l.b === C.amber)) wrong++; }
  }
  ok(gap <= 200 * A.FT * 1.05, name + "edge lights at most 200 ft apart", gap.toFixed(1) + " m"); ok(!wrong && n > 500, name + "amber over the last 2,000 ft or half", `${n} lamps, ${wrong} wrong`);
  const ends = s.lamps.filter(l => l.k === K.end); ok(ends.length && ends.every(l => l.f === C.green && l.b === C.red), name + "ends green outwards, red inwards", ends.length + " lamps");
  const near = s.lamps.filter(l => l.k === K.approach), far = near.map(l => ((l.x - s.run.x0) * -s.run.tx + (l.y - s.run.y0) * -s.run.ty) / u), bars = [...new Set(far.map(v => Math.round(v)))]; ok(bars.join() === "200,400,600,800,1000,1200,1400" && near.every(l => l.f === C.lamp), name + "approach lights: white, every 200 ft to 1,400 ft", near.length + " lamps");
  const run = s.lamps.filter(l => l.k === K.flasher).map(l => Math.round(((l.x - s.run.x0) * -s.run.tx + (l.y - s.run.y0) * -s.run.ty) / u)); ok(run.join() === "2400,2200,2000,1800,1600", name + "five flashers in front of them, the outermost first");
  // Whatever is red or green or blue is no more than a thread in the picture: from our side the green is at the near ends, the red at the far ones.
  let mixed = 0; for (const l of ends) { const facing = l.ax * -l.x + l.ay * -l.y > 0; for (const r of R) if (Math.hypot(l.x - r.x0, l.y - r.y0) < r.w + 1 && !facing && r.p % 2 === 0) mixed++; } ok(!mixed, name + "from our side the near ends are green");
  // No end lamp stands alone, and no edge has a gap on the side where nothing crosses.
  let alone = 0, holes = 0; for (const l of ends) if (!ends.some(q => q !== l && Math.hypot(q.x - l.x, q.y - l.y) < 6)) alone++; ok(!alone, name + "no end lamp stands alone", alone || "");
  for (const r of R.filter(r => !r.flat)) for (const c of [-1, 1]) { const a = s.lamps.filter(l => l.k === K.edge && Math.abs((l.x - r.x0) * r.ty - (l.y - r.y0) * r.tx + c * r.w) < .01 && l.ax === r.tx && l.ay === r.ty).map(l => (l.x - r.x0) * r.tx + (l.y - r.y0) * r.ty).sort((p, q) => p - q); for (let i = 1; i < a.length; i++) if (a[i] - a[i - 1] > 62 && !R.some(o => o !== r && [.25, .5, .75].every(t => { const m = a[i - 1] + (a[i] - a[i - 1]) * t, x = r.x0 + r.tx * m - r.ty * c * r.w, y = r.y0 + r.ty * m + r.tx * c * r.w, dx = x - o.x0, dy = y - o.y0, e = dx * o.tx + dy * o.ty; return e > -20 && e < o.l + 20 && Math.abs(dx * o.ty - dy * o.tx) < o.w + 20; }))) holes++; }
  ok(!holes, name + "no gap in an edge where nothing crosses", holes || ""); ok(s.plan.taxi.reduce((n, l) => n + l.length - 1, 0) <= 30 && s.always.length <= 7, name + "taxiways and yards have their places", s.plan.taxi.reduce((n, l) => n + l.length - 1, 0) + " and " + s.always.length);
}

{ // the regulators
  const run = (n, every, then = 0) => { const r = regulators(); let t = 0; for (let i = 0; i < n; i++) { r.click(t, 0, 0); t += every; r.run(t, every); } for (let k = 0; k < then / .05; k++) { t += .05; r.run(t, .05); } return r; };
  ok([1, 2, 3, 4, 5, 6, 7, 9].map(n => run(n, .2).step).join() === "0,0,1,1,2,2,3,3", "3, 5 and 7 clicks"); ok(run(7, 1.2).step === 2, "seven slow clicks are not seven within 5 seconds");
  let low = 0; for (let late = 1.7; late < 9; late += .1) { const r = regulators(); let t = 0; for (let i = 0; i < 7; i++) { r.click(t); t += .27; } t = 1.62 + late; r.click(t); r.run(t + 1, 1); if (r.step !== 3) low++; } ok(!low, "one late click never turns the lights down");
  ok(run(7, .2, 14.5 * 60).level > .99 && run(7, .2, 15.2 * 60).level < .06, "on for 15 minutes, then embers", run(7, .2, 15.2 * 60).level.toFixed(3));
  console.log(`    levels ${[0, 3, 5, 7].map(n => run(n, .01, 4).level.toFixed(3)).join(" ")}`);
  const r = regulators(), done = []; let t = 0; for (let i = 0; i < 7; i++) r.click(0); while (t < 3) { t += .01; r.run(t, .01); for (const i of [0, 12, 23]) if (done[i] === undefined && r.data[3 * i] > .9) done[i] = t; } ok(done[0] < .7 && done[23] < 1.6 && done[0] < done[12] && done[12] < done[23], "the light runs over the field", `90 percent after ${[0, 12, 23].map(i => done[i].toFixed(2)).join(", ")} s`);
}
{ let w = 0, g = 0, a = beacon(0), up = [0, 0]; for (let t = 0; t < 60; t += .002) { const b = beacon(t); if (b.white > .5 && a.white <= .5) w++; if (b.green > .5 && a.green <= .5) g++; a = b; } ok(w + g >= 24 && w + g <= 30 && Math.abs(w - g) <= 1, "the beacon: 24 to 30 flashes a minute, white and green in turn", `${w} white, ${g} green`); }

for (const [W, H, side] of [[1440, 900], [390, 844], [844, 390, 59]]) { // the traffic
  const s = compose(W, H, side || 0), F = s.F, name = s.kind.padEnd(5), seed = A.random(5), tr = traffic(s, seed), p = tr.add(F.H * F.craft.from); let t = 0, down = 0, lift = 0, cross = 0, worst = 0, sink = 0, before = p.z, most = 0, side2 = 0, n = 1; const span = q => { const v = V.project(s.cam, q.x, q.y, q.z); return F.f / v[2] * 35.4 * q.size * s.s; }, first = span(tr.see(p));
  for (; t < 400; t += 1 / 60) {
    if (tr.run(1 / 60)) n++; if (p.state === 0 && p.s < F.craft.down - 250 * F.craft.u) worst = Math.max(worst, Math.abs(Math.atan2(before - p.z, p.v / 60) * 180 / Math.PI - 3)); if (p.state === 0) sink = (before - p.z) * 60; before = p.z;
    if (!down && p.state === 1) down = t; if (!lift && p.state === 2) lift = t; const q = tr.see(p); if (!cross && V.project(s.cam, q.x, q.y, q.z)[1] < F.hy) cross = t; most = Math.max(most, Math.abs(q.bank), Math.abs(q.pitch)); side2 = Math.max(side2, tr.planes.length);
    const roll = (p.s - F.craft.down) / F.craft.u; if (p.state === 1 && p.s > s.run.l) worst = 99;
  }
  ok(worst < .15 && sink < 1.2 * F.craft.u, name + "down the glide path at 3 degrees, soft touchdown", `error ${worst.toFixed(2)} degrees, ${sink.toFixed(2)} m/s at the ground`);
  ok(down > 8 && down < 24 && lift - down < 9 && cross > lift && most < 12 * Math.PI / 180, name + "touch and go", `span ${first.toFixed(0)} px at first, on the ground after ${down.toFixed(1)} s, off again after ${lift.toFixed(1)} s, over the horizon after ${cross.toFixed(0)} s, ${n} airplanes in 400 s, at most ${side2} at once`);
}
console.log(bad ? `\n${bad} BAD` : "\nall right"); process.exit(bad ? 1 : 0);
