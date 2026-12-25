// Checks the learning and the flying without a browser.
//   node lab/tools/home/downhill/test.mjs [seeds]     with a number: also how often other seeds would end well
import { train, N, RUN, thickness } from "../../../public/home/downhill/net.js";
import { LAYOUT, distance } from "../../../public/home/downhill/letters.js";
import { heights, height, toSheet } from "../../../public/home/downhill/land.js";
import { hire } from "../../../public/home/downhill/pilot.js";
import { UNIT, KNOT } from "../../../public/home/downhill/flight.js";
import { arrange } from "../../../public/home/downhill/view.js";
import { STORED } from "../../../public/home/downhill/stored.js";
let bad = 0; const ok = (is, text) => { console.log((is ? "ok    " : "WRONG ") + text); if (!is) bad++; };
// Hard edges of the learned name against the drawn letters: pixels of a name 1264 wide that are wrong by more than .75 of a pixel.
function mistakes(kind, w) {
  const rings = LAYOUT[kind].rings(), h = kind === "wide" ? .15 : .61; let wrong = 0;
  for (let y = -h; y < h; y += 1 / 460) for (let x = -1.04; x < 1.04; x += 1 / 460) {
    const d = distance(rings, x, y); let m = -9;
    for (let j = 0; j < N; j += 6) { const X = x - w[j], Y = y - w[j + 1], ax = w[j + 2], ay = w[j + 3], bx = w[j + 4], by = w[j + 5], D = Math.abs(ax * by - ay * bx); if (D < 1e-9) continue; m = Math.max(m, Math.min((D - Math.abs(X * by - Y * bx)) / Math.hypot(bx, by), (D - Math.abs(X * ay - Y * ax)) / Math.hypot(ax, ay))); }
    if (m > 0 !== d > 0 && Math.min(Math.abs(m), Math.abs(d)) > .0012) wrong++;
  }
  return wrong;
}
for (const kind in RUN) {
  const t = performance.now(), w = train(kind, () => {}), ms = performance.now() - t; let same = true; for (let i = 0; i < N; i++) if (w[i] !== STORED[kind].sheet.end[i]) same = false;
  ok(same, `${kind}: the training gives the stored weights to the last bit, ${Math.round(ms)} ms`); const m = mistakes(kind, w); ok(m < 20, `${kind}: ${m} wrong pixels, ${Array.from({ length: N / 6 }, (_, i) => thickness(w, i * 6) > 0).filter(Boolean).length} strips left of ${N / 6}`);
  if (process.argv[2]) { const r = []; for (let s = 101; s < 101 + +process.argv[2]; s++) r.push(mistakes(kind, train(kind, () => {}, s))); r.sort((a, b) => a - b); console.log(`       ${kind}, ${r.length} other seeds, wrong pixels: ${r.join(" ")}`); }
  // Twenty minutes of flying, then a restless hand.
  const place = arrange(...(kind === "wide" ? [1440, 900] : [390, 844])), rings = STORED[kind].rings, ground = heights(rings, place.turn), over = p => height(ground, p.x / UNIT, p.z / UNIT) * place.view.relief * UNIT;
  const pilot = hire({ ground, relief: place.view.relief, turn: place.turn, xy: STORED[kind].sheet.xy }); pilot.arrive();
  let low = 1e9, bank = 0, slow = 1e9, fast = 0, out = 0, home = 0, worst = 0, n = 0, wide = 0, roll = 0, calm = 0;
  const watch = () => { const p = pilot.plane, [a, b] = toSheet(p.x / UNIT, p.z / UNIT, place.turn), r = Math.hypot(a, b); low = Math.min(low, p.y - over(p)); bank = Math.max(bank, Math.abs(p.bank) * 57.3); roll = Math.max(roll, Math.abs(p.roll) * 57.3); slow = Math.min(slow, p.speed / KNOT); fast = Math.max(fast, p.speed / KNOT); n++; if (r > .12) out++; calm = pilot.phase === "home" ? calm + 1 : 0; if (calm > 600) worst = Math.max(worst, r); wide = Math.max(wide, Math.hypot(p.x, p.z) / UNIT); if (!home && pilot.phase === "home") home = pilot.now; };
  for (let i = 0; i < 60 * 1200; i++) { pilot.step(1 / 60); watch(); }
  ok(home < 11, `${kind}: over the valley after ${home.toFixed(1)} s`); ok(low > 25, `${kind}: never lower than ${low.toFixed(0)} m over the ground`); ok(bank < 46, `${kind}: bank up to ${bank.toFixed(0)} degrees, roll up to ${roll.toFixed(0)} a second, ${slow.toFixed(0)} to ${fast.toFixed(0)} knots`);
  ok(worst < .035, `${kind}: the name is at most ${worst.toFixed(3)} from the end while it circles`); ok(out / n < .2, `${kind}: apart ${(100 * out / n).toFixed(0)} percent of the time, never further than ${wide.toFixed(2)} units`);
  let rnd = 1, longest = 0; low = 1e9; bank = 0; for (let k = 0; k < 60; k++) { const r = () => (rnd = rnd * 16807 % 2147483647) / 2147483647; for (let q = 0; q < 3; q++) { pilot.hold(r() * 4.6 - 2.3, r() * 3.6 - .7); for (let i = 0; i < 90; i++) { pilot.step(1 / 60); watch(); } } pilot.release(); let t = 0; while (pilot.phase !== "home" && t < 60) { pilot.step(1 / 60); watch(); t += 1 / 60; } longest = Math.max(longest, t); }
  ok(longest < 22 && low > 15, `${kind}: after a hand it is back within ${longest.toFixed(1)} s, lowest ${low.toFixed(0)} m, bank up to ${bank.toFixed(0)}`);
}
process.exit(bad ? 1 : 0);
