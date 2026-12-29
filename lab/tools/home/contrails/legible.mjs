// Can the name be read at every moment? Compares the light on every stroke with the same place in a sky without flights, second by second.
// A trail drifts by some pixels, so at nine places along each stroke the lightest three (small letters) or five pixels in a row within 8 px
// count, as their mean. The lightest single pixel against the darkest sky near it, as this was measured first, gives numbers that are too good.
//   node lab/tools/home/contrails/legible.mjs [--size 1440x900] [--from 0] [--to 58] [--step 1]
import { offline } from "./offline.mjs";
import { painter } from "../../../public/home/contrails/draw.js";
import { view } from "../../../public/home/contrails/plan.js";
import { scene } from "../../../public/home/contrails/scene.js";

const a = {}; for (let i = 2; i < process.argv.length; i += 2) a[process.argv[i].slice(2)] = process.argv[i + 1];
const [W, H] = (a.size || "1440x900").split("x").map(Number), from = Number(a.from || .1), to = Number(a.to || 58), step = Number(a.step || 1);
const v = view(W, H), s = scene(v), lin = c => { c /= 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; };
const mid = q => q.sort((x, y) => x - y)[q.length >> 1], all = [];
for (let t0 = from; t0 <= to; t0 += step * 12) {
  const o = offline(), p = painter(o.gl), times = []; o.size(W, H); p.size(v, W, H);
  for (let t = t0; t < t0 + step * 12 && t <= to; t += step) { const now = s.at(t); p.paint(now, t); o.snap(t.toFixed(1)); p.paint({ ...now, flights: [], lines: [] }, t); o.snap(t.toFixed(1) + " sky"); times.push(t.toFixed(1)); }
  const pictures = o.run();
  for (const t of times) {
    const light = ({ rgba }, x, y) => { const i = (Math.min(H - 1, Math.max(0, Math.round(y))) * W + Math.min(W - 1, Math.max(0, Math.round(x)))) * 4; return .2126 * lin(rgba[i]) + .7152 * lin(rgba[i + 1]) + .0722 * lin(rgba[i + 2]); };
    const full = pictures[t], empty = pictures[t + " sky"], half = v.cap < 70 ? 1 : 2;
    const strokes = v.strokes.map(({ p: [x0, y0, x1, y1] }) => {
      const L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, on = [], off = [];
      for (let q = .1; q < .91; q += .1) {
        const x = x0 + (x1 - x0) * q, y = y0 + (y1 - y0) * q, row = (img, c) => { let sum = 0; for (let k = c - half; k <= c + half; k++) sum += light(img, x - uy * k, y + ux * k); return sum / (2 * half + 1); };
        let best = 0; for (let c = -6; c <= 6; c++) if (row(full, c) > row(full, best)) best = c;
        on.push(row(full, best)); off.push(row(empty, best));
      }
      return (mid(on) + .05) / (mid(off) + .05);
    }).sort((x, y) => x - y);
    all.push([t, strokes[0], strokes[4], mid([...strokes])]);
  }
}
const f = r => `at ${r[0]} s: weakest stroke ${r[1].toFixed(1)}, a tenth below ${r[2].toFixed(1)}, middle ${r[3].toFixed(1)}`;
console.log(`${W}x${H}, contrast of the strokes against the empty sky behind them (1 is invisible)`);
console.log("  least  " + f([...all].sort((x, y) => x[2] - y[2])[0])); console.log("  best   " + f([...all].sort((x, y) => y[2] - x[2])[0]));
console.log("  " + all.filter((_, i) => i % 4 === 0).map(r => `${r[0]}s ${r[1].toFixed(1)}/${r[3].toFixed(1)}`).join("  "));
