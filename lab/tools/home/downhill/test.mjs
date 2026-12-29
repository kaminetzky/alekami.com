// Checks the learning, the opening and the flying without a browser.
//   node lab/tools/home/downhill/test.mjs [seeds]     with a number: also how often other seeds would end well
import { train, N, RUN, thickness } from "../../../public/home/downhill/net.js";
import { LAYOUT, distance } from "../../../public/home/downhill/letters.js";
import { heights, height } from "../../../public/home/downhill/land.js";
import { hire } from "../../../public/home/downhill/pilot.js";
import { Show } from "../../../public/home/downhill/sky.js";
import { UNIT, KNOT } from "../../../public/home/downhill/flight.js";
import { arrange, project, touch } from "../../../public/home/downhill/view.js";
import { STORED } from "../../../public/home/downhill/stored.js";
let bad = 0; const ok = (is, text) => { console.log((is ? "ok    " : "WRONG ") + text); if (!is) bad++; }, dt = 1 / 60;
const inside = (w, x, y) => { let m = -9; for (let j = 0; j < N; j += 6) { const X = x - w[j], Y = y - w[j + 1], ax = w[j + 2], ay = w[j + 3], bx = w[j + 4], by = w[j + 5], D = Math.abs(ax * by - ay * bx); if (D < 1e-6) continue; m = Math.max(m, Math.min((D - Math.abs(X * by - Y * bx)) / Math.hypot(bx, by), (D - Math.abs(X * ay - Y * ax)) / Math.hypot(ax, ay))); } return m; };
// Edges of the learned name against the drawn letters: pixels of a name 1264 wide that are wrong by more than .75 of a pixel.
function mistakes(kind, w) { const rings = LAYOUT[kind].rings(), h = kind === "wide" ? .15 : .61; let wrong = 0; for (let y = -h; y < h; y += 1 / 460) for (let x = -1.04; x < 1.04; x += 1 / 460) { const d = distance(rings, x, y), m = inside(w, x, y); if (m > 0 !== d > 0 && Math.min(Math.abs(m), Math.abs(d)) > .0012) wrong++; } return wrong; }
// Share of agreement (common area over whole area) of the strips with the letters. From about .55 on the name can be read.
const cells = {}; for (const kind in RUN) { const r = LAYOUT[kind].rings(), c = cells[kind] = [], h = kind === "wide" ? .2 : .7, st = kind === "wide" ? .01 : .02; for (let y = -h; y < h; y += st) for (let x = -1.1; x < 1.1; x += st) c.push([x, y, distance(r, x, y) > 0]); }
const agree = (kind, w) => { let a = 0, b = 0; for (const [x, y, is] of cells[kind]) { const on = inside(w, x, y) > 0; if (on && is) a++; if (on || is) b++; } return a / b; };
for (const kind in RUN) {
  const marks = [], t = performance.now(), w = train(kind, (i, w) => marks[i] = w.slice()), ms = performance.now() - t; let same = true; for (let i = 0; i < N; i++) if (w[i] !== STORED[kind].sheet.end[i]) same = false;
  ok(same, `${kind}: the training gives the stored weights to the last bit, ${Math.round(ms)} ms`); const m = mistakes(kind, w); ok(m < 20, `${kind}: ${m} wrong pixels, ${Array.from({ length: N / 6 }, (_, i) => thickness(w, i * 6) > 0).filter(Boolean).length} strips left of ${N / 6}`);
  if (process.argv[2]) { const r = []; for (let s = 101; s < 101 + +process.argv[2]; s++) r.push(mistakes(kind, train(kind, () => {}, s))); r.sort((a, b) => a - b); console.log(`       ${kind}, ${r.length} other seeds, wrong pixels: ${r.join(" ")}`); }
  for (const [W, H] of kind === "wide" ? [[1440, 900], [844, 390]] : [[390, 844], [360, 640], [768, 1024]]) {
    const place = arrange(W, H), v = place.view, name = `${W}x${H}`, ground = heights(STORED[kind].rings, place.turn), over = p => height(ground, p.x / UNIT, p.z / UNIT) * v.relief * UNIT, school = { ...STORED[kind], marks, turn: place.turn, done: true };
    const fresh = () => { const pilot = hire({ ground, turn: place.turn, view: v }); pilot.arrive(); return pilot; }, pilot = fresh(), show = new Show();
    let low = 1e9, bank = 0, slow = 1e9, fast = 0, roll = 0, away = 0, fell = 0, sank = 0; const size = W < 500 || H < 480 ? 2.6 : 2.5;
    const watch = q => { const p = q.plane, s = project(v, p.x / UNIT, p.y / UNIT, p.z / UNIT), r = 8.2 * size / UNIT * s[2]; low = Math.min(low, p.y - over(p)); bank = Math.max(bank, Math.abs(p.bank) * 57.3); roll = Math.max(roll, Math.abs(p.roll) * 57.3); slow = Math.min(slow, p.speed / KNOT); fast = Math.max(fast, p.speed / KNOT); fell = Math.max(fell, p.climb); sank = Math.min(sank, p.climb); return s[0] - r < 0 || s[0] + r > W || s[1] > H; };
    // The opening: how long the name cannot be read, and how fast the strips move.
    let dark = [], jump = 0, set = 0, home = 0, steady = 0, old = null, round = [1e9, 0]; const corners = w => { const c = []; for (let j = 0; j < N; j += 6) if (thickness(w, j) > .0022) c[j] = [w[j] + w[j + 2] + w[j + 4], w[j + 1] + w[j + 3] + w[j + 5]]; return c; };
    for (let i = 0; i < 60 * 45; i++) {
      pilot.step(dt); show.step(dt, pilot.paper(dt), pilot.arriving, school); const gone = watch(pilot); if (gone) away += dt;
      if (i < 600) { const c = corners(show.w); if (old) for (const j in c) if (old[j]) jump = Math.max(jump, Math.hypot(c[j][0] - old[j][0], c[j][1] - old[j][1]) * place.name.half); old = c; if (i % 6 === 0 && show.set < 1 && agree(kind, show.w) < .55) dark.push(pilot.now); }
      if (!set && pilot.now > 3 && show.set === 1) set = pilot.now; if (!home && pilot.phase === "home") home = pilot.now; if (pilot.now > 14) { round[0] = Math.min(round[0], pilot.plane.y); round[1] = Math.max(round[1], pilot.plane.y); if (show.set < 1) steady++; }
    }
    ok(dark.length && dark.at(-1) - dark[0] < 2.6, `${name}: the name is unreadable from ${dark[0]?.toFixed(1)} to ${dark.at(-1)?.toFixed(1)} s, exact at ${set.toFixed(1)} s, over the valley at ${home.toFixed(1)} s, a corner moves at most ${jump.toFixed(0)} px a frame`);
    ok(!away && round[1] - round[0] < 6 && !steady, `${name}: always inside the window, circles between ${round[0].toFixed(0)} and ${round[1].toFixed(0)} m, name exact all the time`);
    // Twenty minutes: how often the name is apart, and for how long.
    let apart = 0, one = 0, longest = 0, n = 0; away = 0; for (let i = 0; i < 60 * 1200; i++) { pilot.step(dt); show.step(dt, pilot.paper(dt), pilot.arriving, school); if (watch(pilot)) away += dt; if (show.set < 1) { apart += dt; longest = Math.max(longest, one += dt); } else one = 0; }
    ok(low > 14 && away < 1, `${name}: 20 minutes, never lower than ${low.toFixed(0)} m, outside for ${away.toFixed(1)} s, bank up to ${bank.toFixed(0)}, roll ${roll.toFixed(0)} a second, ${slow.toFixed(0)} to ${fast.toFixed(0)} knots, ${sank.toFixed(0)} to ${fell.toFixed(0)} m/s`);
    ok(apart / 1200 < .15 && longest < 24, `${name}: the name is apart ${(apart / 12).toFixed(0)} percent of the time, at most ${longest.toFixed(0)} s at once`);
    // A restless hand.
    let rnd = 1, back = 0; low = 1e9; bank = 0; for (let k = 0; k < 60; k++) { const r = () => (rnd = rnd * 16807 % 2147483647) / 2147483647; for (let q = 0; q < 3; q++) { pilot.hold(...touch(v, r() * W, r() * H)); for (let i = 0; i < 90; i++) { pilot.step(dt); watch(pilot); } } pilot.release(); let t = 0; while (pilot.phase !== "home" && t < 60) { pilot.step(dt); watch(pilot); t += dt; } back = Math.max(back, t); }
    ok(back < 25 && low > 8, `${name}: after a hand it is back within ${back.toFixed(1)} s, lowest ${low.toFixed(0)} m, bank up to ${bank.toFixed(0)}`);
    // A hand that stays: the plane circles inside the window, wherever it is held.
    let gone = 0; for (const fx of [.05, .3, .5, .95]) for (const fy of [.1, .3, .6, .7, .8, .97]) { const q = fresh(); q.settle(); q.hold(...touch(v, fx * W, fy * H)); let n = 0; for (let i = 0; i < 60 * 40; i++) { q.step(dt); if (watch(q)) n++; } gone = Math.max(gone, n / 24); }
    ok(gone < 12, `${name}: held for 40 s at 24 places the plane is partly outside for at most ${gone.toFixed(0)} percent of the time`);
    // How soon the name is whole after a hand, at any moment of the flight, and that it then stays whole while the plane is still on its way.
    let soon = 0, twice = 0, tried = 0; jump = 0;
    for (const start of [0, 2.5, 5, 30, 163, 172]) for (const hold of [.6, 1, 4, 10, 25]) for (const [fx, fy] of [[.1, .3], [.5, .3], [.9, .3], [.5, .1], [.95, .7], [.05, .6]]) {
      const q = fresh(), s = new Show(); let whole = 0, old = null; const go = () => { q.step(dt); s.step(dt, q.paper(dt), q.arriving, school); }; while (q.now < start) go(); q.hold(...touch(v, fx * W, fy * H)); for (let i = 0; i < hold * 60; i++) go(); q.release(); tried++;
      for (let i = 0; i < 60 * 40; i++) { go(); if (!whole && s.set === 1) whole = i / 60; else if (whole && s.set < 1) twice++; if (i < 180) { const c = corners(s.w); if (old) for (const j in c) if (old[j]) jump = Math.max(jump, Math.hypot(c[j][0] - old[j][0], c[j][1] - old[j][1]) * place.name.half); old = c; } } soon = Math.max(soon, whole || 99);
    }
    ok(soon < 2.2 && !twice, `${name}: let go after ${tried} different holds, the name is whole within ${soon.toFixed(1)} s and stays so, a corner moves at most ${jump.toFixed(0)} px a frame`);
  }
}
process.exit(bad ? 1 : 0);
