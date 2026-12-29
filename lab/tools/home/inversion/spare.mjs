// Trains both scenes from many starts and keeps the best air of each, for devices that cannot do it themselves.
//   node lab/tools/quiet.local.mjs run --wait 9 node lab/tools/home/inversion/spare.mjs [40 starts]
import fs from "node:fs";
import { SCENES } from "../../../public/home/inversion/scene.js";
import { miss, train } from "../../../public/home/inversion/school.js";
import { torn } from "./starts.mjs";
const N = +(process.argv[2] || 40); let seed = 1; const random = () => (seed = seed * 48271 % 2147483647) / 2147483647, out = {};
for (const [name, s] of Object.entries(SCENES)) {
  let best = 1e9, all = [];
  for (let i = 0; i < N; i++) { const r = train(s, torn(s, random)), w = r.kept.at(-1), e = miss(s, s.air().fill(w)); all.push(e); if (e < best) { best = e; out[name] = [...w].map(v => +v.toFixed(3)); } }
  all.sort((a, b) => a - b); console.log(name, "miss in units: best", best.toFixed(2), "median", all[N >> 1].toFixed(2), "worst", all[N - 1].toFixed(2), "| over 3:", all.filter(e => e > 3).length, "of", N);
}
fs.writeFileSync(new URL("../../../public/home/inversion/spare.js", import.meta.url), "// Temperatures learnt before, for a device that is too slow. Made by lab/tools/home/inversion/spare.mjs.\nexport const SPARE = " + JSON.stringify(out) + ";\n");
