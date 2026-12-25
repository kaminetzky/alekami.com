// Which dice make the calmest opening? Looks for strokes that shoot out of their place on the way.   node seeds.mjs how-many
import { make, off, plan } from "./learn.mjs";
const sizes = [[1440, 900], [1920, 1000], [1280, 640], [390, 844], [390, 700], [360, 640], [844, 390]].map(s => LAND.layout(...s)), out = [];
for (let seed = 1; seed <= +(process.argv[2] ?? 16); seed++) { let sum = 0, worst = 0;
  for (const L of sizes) { const net = make(L, seed); for (let s = 0; s < 300; s++) { net.step(...plan(s / 384)); if (s % 8) continue; let far = 0; for (const v of off(net)) { const x = Math.min(200, v / L.k); if (x > 30) far += x - 30; } sum += far; worst = Math.max(worst, far); } }
  out.push([seed, sum, worst]); }
console.log(out.sort((a, b) => a[1] - b[1]).slice(0, 8).map(o => `seed ${o[0]}: ${o[1].toFixed(0)} worst ${o[2].toFixed(0)}`).join("   "), " last:", out.at(-1).map(v => v.toFixed(0)).join(" "));
