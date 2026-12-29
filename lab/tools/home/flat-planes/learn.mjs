// Does the land always learn? node learn.mjs [beginnings per window]       Every window, every stroke: corners off in px at the end of the opening, and after a finger.
import { load } from "./eye.mjs"; load("land", "light", "view", "net", "school");
const N = +(process.argv[2] || 6), worst = []; let ms = 0, steps = 0;
for (const [W, H, left, safe] of [[1440, 900, 84, 0], [390, 844, 16, 0], [844, 390, 74, 59], [360, 640, 15, 0], [2560, 1440, 149, 0], [768, 1024, 31, 0]]) {
  const L = LAND.layout(W, H, left, safe); let bad = 0, max = 0, badBack = 0, maxBack = 0, rescued = 0;
  for (let s = 0; s < N; s++) { const S = new SCHOOL.School(L); S.net = new Net(L, LAND.strokes(L), LAND.strokes(L, Net.dice(s + 10)), s + 10);
    const off = () => S.net.units.map((u, k) => S.net.off(k)), check = S.check; S.check = () => {};
    const t = performance.now(); while (S.done < SCHOOL.ALL) { S.step(); steps++; } ms += performance.now() - t; let o = off(); bad += o.filter(v => v > 1).length; max = Math.max(max, ...o); if (o.some(v => v > 1)) rescued++;
    const r = Net.dice(s + 99), high = L.letters.map(() => .15 + .85 * r()); for (let i = 0; i < 180; i++) S.step(high); while (S.back) S.step(); o = off(); badBack += o.filter(v => v > 1).length; maxBack = Math.max(maxBack, ...o); }
  console.log(`${W}x${H}: opening ${bad} of ${N * 40} strokes more than 1 px off, worst ${max.toFixed(2)} px, ${rescued} of ${N} beginnings need help; after a finger ${badBack}, worst ${maxBack.toFixed(2)} px`);
}
console.log((ms / steps).toFixed(3), "ms a step,", SCHOOL.ALL, "steps in", (SCHOOL.ALL * SCHOOL.STEP).toFixed(2), "s");
