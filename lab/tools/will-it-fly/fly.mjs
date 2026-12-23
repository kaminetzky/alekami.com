// Throws the surveyed shapes with every clip position and prints where they land and how.
//   node lab/tools/will-it-fly/fly.mjs <folder with tables.json>
import fs from "node:fs";
import { flyOut, pack, unpack, verdict, WORLD, body, dsin, dcos, datan2 } from "../../public/will-it-fly/flight.js";
import { fromPoints, snap } from "../../public/will-it-fly/shape.js";

let worst = 0;
for (let i = -4000; i < 4000; i++) {
  const x = i / 300;
  worst = Math.max(worst, Math.abs(dsin(x) - Math.sin(x)), Math.abs(dcos(x) - Math.cos(x)));
  worst = Math.max(worst, Math.abs(datan2(Math.sin(x), Math.cos(x)) - Math.atan2(Math.sin(x), Math.cos(x))));
}
console.log("own sine and arctangent, worst error", worst.toExponential(1));

const T = JSON.parse(fs.readFileSync(process.argv[2] + "/tables.json"));
for (const name of ["wing", "arc", "line", "fish", "potato", "chair"]) {
  const v = T[name], s = fromPoints(Int8Array.from(v.pts), v.closed), f = unpack(pack(v.table));
  const b0 = body(s, [0, 0]);
  console.log("\n" + name, "mass", b0.m.toFixed(3), "kg/m, loading", (b0.m / WORLD.size).toFixed(2));
  for (const speed of [4, 7]) {
    let line = "  " + speed + " m/s: ";
    for (let cx = 0.45; cx > -0.46; cx -= 0.075) {
      const clip = snap(s, cx, 0), r = flyOut(s, clip, f, -150, { speed, angle: 0.05 });
      const k = verdict(r.path, r.t, r.x), g = body(s, clip).gx;
      line += `${g.toFixed(2)}:${r.x.toFixed(0)}m ${r.t.toFixed(0)}s ${k.kind.slice(0, 5)}${k.turns || k.tops || (k.ratio ? k.ratio.toFixed(1) : "")} | `;
    }
    console.log(line);
  }
}

console.log("\nbest throws, clip anywhere on the shape");
for (const name of ["wing", "arc", "line", "fish", "potato", "chair"]) {
  const v = T[name], s = fromPoints(Int8Array.from(v.pts), v.closed), f = unpack(pack(v.table));
  let best = [], all = [];
  for (let cx = -0.48; cx <= 0.48; cx += 0.04) for (let cy = -0.4; cy <= 0.4; cy += 0.1) {
    const c = snap(s, cx, cy);
    if (Math.hypot(c[0] - cx, c[1] - cy) > 0.05) continue;
    for (const speed of [3, 5, 7]) for (const angle of [-0.2, 0.1, 0.4]) {
      const r = flyOut(s, c, f, -150, { speed, angle });
      all.push(r.x); best.push([r.x, c.map((a) => a.toFixed(2)).join(), speed, angle, verdict(r.path, r.t, r.x).kind, r.end.deep.toFixed(2)]);
    }
  }
  best.sort((a, b) => b[0] - a[0]); all.sort((a, b) => a - b);
  console.log(name, "median", all[all.length >> 1].toFixed(0), "zero", (all.filter((a) => a < 2).length / all.length * 100).toFixed(0) + "%", best.slice(0, 2).concat(best.slice(20, 21)).map((b) => b[0].toFixed(1) + " " + b.slice(1).join(" ")).join(" | "));
}
// steady glide: the angle of the path must be drag over lift at the trimmed angle
{
  const v = T.line, s = fromPoints(Int8Array.from(v.pts), v.closed), f = unpack(pack(v.table));
  const r = flyOut(s, snap(s, 0.3, 0), f, -150, { speed: 5, angle: 0 }), p = r.path.filter((a) => a[5] < r.t - 0.3), a = p[p.length - 60], b = p[p.length - 1];
  const { lookup } = await import("../../public/will-it-fly/flight.js");
  const c = lookup(f, b[3], -150, new Float64Array(5));
  console.log("steady glide: path", ((a[1] - b[1]) / (b[0] - a[0])).toFixed(3), "drag/lift in the table", (c[1] / c[0]).toFixed(3), "alpha", (b[3] * 57.3).toFixed(1), "speed", b[4].toFixed(2));
}
