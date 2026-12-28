// node watch-test.mjs   takes watch() out of main.js and plays screens of all rates to it: a quick computer must keep the best
// picture on each of them, a slow one must get a coarser one, and no coarser than it needs
import fs from "node:fs";
const main = fs.readFileSync(new URL("../../../public/home/undercast/main.js", import.meta.url), "utf8"), watch = main.match(/function watch\(gap, pace\) \{[\s\S]*?\n\}/)[0];
// work: milliseconds that the GPU needs for a frame at each tier; one frame may wait behind the one that is being drawn
const run = (hz, work, off) => new Function("work", "off", `const TIERS = [0, 0, 0, 0], state = { t: 0, tier: 0 }; let gaps = [], beat = 0, n = 0; const size = () => {}; ${watch}
  let last = 0, due = 0, done = 0;
  for (let k = 1; k < ${hz} * 40; k++) { const now = k * 1000 / ${hz} + (Math.random() - .5) * .4; if (done - 1000 / ${hz} > now) continue; if (last && now < due - 3) continue;
    const pace = state.t < 9 ? 1000 / 60 : 1000 / 30, gap = last ? now - last : pace, dt = Math.min(.05, gap / 1000); state.t += dt; if (state.t > 25) n++; due = Math.max(due + pace, now - pace); watch(gap, pace); last = now;
    done = Math.max(done, now) + work[state.tier] * (.85 + .3 * Math.random()) + (Math.random() < off ? 30 : 0); }
  return state.tier;`)(work, off);
let bad = 0;
for (const [name, work, off, want] of [["quick", [3, 2, 1, 1], 0, [0, 0]], ["quick, now and then late", [3, 2, 1, 1], .03, [0, 0]], ["needs 22 ms, then 13", [22, 13, 8, 5], 0, [1, 1]], ["needs 45 ms, 26, 14, 9", [45, 26, 14, 9], 0, [1, 3]]]) {
  const got = [60, 75, 90, 100, 120, 144, 165].map(hz => [hz, run(hz, work, off)]), ok = got.every(([, t]) => t >= want[0] && t <= want[1]); if (!ok) bad++;
  console.log(ok ? "ok  " : "BAD ", name.padEnd(26), got.map(([hz, t]) => hz + " Hz: " + t).join("  "));
}
process.exit(bad ? 1 : 0);
