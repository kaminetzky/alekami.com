// Does anything jump? Compares pictures one thirtieth of a second apart, through a whole round and into the next, in blocks of 8 pixels.
//   node lab/tools/home/contrails/pops.mjs [--size 1440x900] [--from 0] [--to 90] [--step .0333]
import { offline } from "./offline.mjs";
import { painter } from "../../../public/home/contrails/draw.js";
import { view } from "../../../public/home/contrails/plan.js";
import { scene } from "../../../public/home/contrails/scene.js";

const a = {}; for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].slice(2)] = process.argv[i + 1];
const [W, H] = (a.size || "1440x900").split("x").map(Number), from = Number(a.from || .1), to = Number(a.to || 90), v = view(W, H), s = scene(v), bw = W >> 3, bh = H >> 3, found = [];
let before, n = 0;
for (let t0 = from; t0 < to; t0 += 40 / 30) {
  const o = offline(), p = painter(o.gl), times = []; o.size(W, H); p.size(v, W, H);
  for (let i = 0; i < 40; i++) { const t = t0 + i / 30; p.paint(s.at(t), t); o.snap(i); times.push(t); }
  const r = o.run();
  for (let i = 0; i < 40; i++) {
    const { rgba } = r[i], b = new Float32Array(bw * bh);
    for (let y = 0; y < bh * 8; y++) for (let x = 0; x < bw * 8; x++) { const k = (y * W + x) * 4; b[(y >> 3) * bw + (x >> 3)] += (rgba[k] + rgba[k + 1] + rgba[k + 2]) / 192; }
    if (before) { let many = 0, most = 0, at = 0; for (let k = 0; k < b.length; k++) { const d = Math.abs(b[k] - before[k]); if (d > 5) many++; if (d > most) { most = d; at = k; } } found.push([many, times[i], (at % bw) * 8, Math.floor(at / bw) * 8]); n++; }
    before = b;
  }
}
found.sort((x, y) => y[0] - x[0]);
console.log(`${W}x${H}, ${n} steps, blocks that change by more than 5 of 255 between two pictures (every aircraft changes two or three):`);
for (const [d, t, x, y] of found.slice(0, 8)) console.log(`  ${d} at ${t.toFixed(2)} s, strongest at ${x},${y}`);
console.log(`  one step in a hundred is above ${found[Math.floor(n / 100)][0]}, the middle one is ${found[n >> 1][0]}`);
