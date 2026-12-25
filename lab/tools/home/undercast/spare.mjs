// node spare.mjs   trains one brain for long and writes it into spare.js, for browsers without a worker. About ten seconds.
import fs from "node:fs";
import { learner, exam, GENES } from "../../../public/home/undercast/brain.js";
let best = null, mark = 9;
for (const seed of [11, 12, 13, 14, 15, 16]) { const l = learner(seed); while (l.steps < 3000) { l.round(50); if (l.steps < 1500) continue; const e = exam(l.g, 99, 120), m = e.mean + e.worst; if (m < mark) { mark = m; best = Float64Array.from(l.g); } } }
const top = Math.max(...best.map(Math.abs)), b = Buffer.alloc(GENES * 2); best.forEach((v, i) => b.writeInt16LE(Math.round(v / top * 32767), i * 2));
fs.writeFileSync(new URL("../../../public/home/undercast/spare.js", import.meta.url), `// A brain that has learned already, for browsers in which the lessons cannot run. Written by lab/tools/home/undercast/spare.mjs.
const W = "${b.toString("base64")}";
export const spare = () => { const s = atob(W); return Float32Array.from({ length: s.length / 2 }, (_, i) => ((s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8) << 16 >> 16) * ${(top / 32767).toPrecision(8)}); };
`);
const { spare } = await import("../../../public/home/undercast/spare.js"), e = exam(spare(), 4321, 400); console.log("spare brain: mean", e.mean.toFixed(4), "worst of 400", e.worst.toFixed(4));
