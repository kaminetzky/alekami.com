// node fleet-test.mjs [seeds]   the whole opening without a picture: lessons, launch, the name; then rough flying; for three windows.
import { layout } from "../../../public/home/undercast/stage.js";
import { createFleet, RATE } from "../../../public/home/undercast/fleet.js";
import { learner, exam, random, pace } from "../../../public/home/undercast/brain.js";
const seeds = +process.argv[2] || 6, dt = 1 / 60; let bad = 0;
const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
for (const [W, H, what] of [[1440, 900, "laptop"], [390, 844, "phone"], [844, 390, "phone on its side"]]) {
  const L = layout(W, H), stands = [], good = [], calm = [], rough = [], lost = [], back = [], jets = [], again = [], fast = [], lean = [];
  for (let s = 1; s <= seeds; s++) {
    const f = createFleet(L.word.pts.length, random(s * 77)), l = learner(s * 7919 + W); f.brief(L.word, L.unit, L.floor(250));
    let ok = 0, best = 9, up = 0, name = 0;
    for (let k = 0; k < 60 * 12; k++) {
      const t = k * dt;
      if (k % 3 === 0 && l.steps < 900) { while (l.steps < pace(t)) l.round(2); const e = l.steps >= 160 ? exam(l.g) : null, g = e && e.mean < .045 && e.worst < .1; if (best > 8 || g && e.mean < best) { if (g) { best = e.mean; ok ||= t; } f.brain = Float32Array.from(l.g); } }
      if (ok && !up && t > 1.3) { f.launch(); up = t; }
      f.update(dt); if (up && t < up + 5) { const [v, l] = f.look(); fast.push(v); lean.push(l); } if (up && !name && k % 6 === 0 && f.error()[0] < .06) name = t;
    }
    const [m, x] = f.error(); calm.push(m); lost.push(f.off(.5)); good.push(ok); stands.push(name || 99);
    // the jet and back
    f.form(L.jet()); for (let k = 0; k < 60 * 5; k++) f.update(dt); jets.push(f.error()[0]); f.form(); for (let k = 0; k < 60 * 5; k++) f.update(dt); again.push(f.error()[0]);
    let w = 0; for (let k = 0; k < 60 * 20; k++) { f.push(5 * Math.sin(k * .02), 4 * Math.sin(k * .031)); f.update(dt); if (k > 120) w = Math.max(w, f.error()[0]); } rough.push(w);
    f.push(0, 0); for (let k = 0; k < 240; k++) f.update(dt); back.push(f.off(.5));
  }
  const n = lost.reduce((a, b) => a + b, 0) + back.reduce((a, b) => a + b, 0), fine = !n && Math.max(...stands) < 7; if (!fine) bad++;
  console.log(fine ? "ok  " : "BAD ", `${what}, ${L.word.pts.length} lamps, ${seeds} visits: brain good after ${med(good).toFixed(2)} s (slowest ${Math.max(...good).toFixed(2)}), name stands after ${med(stands).toFixed(2)} s (slowest ${Math.max(...stands).toFixed(2)}), off its place ${(med(calm) * 100).toFixed(1)} cm on average, as a jet ${(Math.max(...jets) * 100).toFixed(0)} cm, as the name again ${(Math.max(...again) * 100).toFixed(0)} cm, in rough turns up to ${(Math.max(...rough) * 100).toFixed(0)} cm, fastest after the start ${(Math.max(...fast) * L.scale / 1400 * L.focal * RATE / W * 100).toFixed(0)} % of the window's width a second (${Math.max(...fast).toFixed(1)} m/s of their own), leaning up to ${(Math.max(...lean) * 57.3).toFixed(0)} deg, lost ${lost} / after rough flying ${back}`);
}
process.exit(bad ? 1 : 0);
