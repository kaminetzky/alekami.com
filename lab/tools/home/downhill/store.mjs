// Runs the training once for both arrangements, measures the land around its result and writes stored.js: the first frame is
// painted from it, and it is what remains when a device is too slow. The live training repeats it to the last bit.
// Run it after ANY change in letters.js, net.js, or `reach` in land.js:
//   node lab/tools/quiet.local.mjs run --wait 9 node lab/tools/home/downhill/store.mjs
// It also writes the name as plain outlines into index.html, for the time before the scripts run.
import fs from "node:fs";
import { train, RUN } from "../../../public/home/downhill/net.js";
import { LAYOUT } from "../../../public/home/downhill/letters.js";
import { sheet, survey, way } from "./measure.mjs";
const at = f => new URL("../../../public/home/downhill/" + f, import.meta.url), b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString("base64"), out = {};
for (const kind in RUN) { const m = []; train(kind, (i, w) => m[i] = w.slice()); const s = sheet(m, kind === "wide"); out[kind] = { end: b64(s.end), u: b64(s.u), v: b64(s.v), way: way(m).map(v => +v.toFixed(4)), rings: b64(survey(kind, s)) }; }
fs.writeFileSync(at("stored.js"), `// Written by lab/tools/home/downhill/store.mjs. The result of the training that runs on this page, and the land around it.
const RAW = ${JSON.stringify(out)};
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, floats = s => new Float32Array(bytes(s));
export const STORED = Object.fromEntries(Object.entries(RAW).map(([k, r]) => [k, { sheet: { end: floats(r.end), u: floats(r.u), v: floats(r.v) }, way: r.way, rings: Float32Array.from(new Uint16Array(bytes(r.rings)), v => v / 65535) }]));
`);
const path = kind => LAYOUT[kind].rings().map(r => "M" + r.map(p => p.map((v, i) => +(i ? -v : v).toFixed(4)).join(" ")).join("L") + "Z").join("");
let html = fs.readFileSync(at("index.html"), "utf8"); for (const kind in RUN) html = html.replace(new RegExp(`(<path class="${kind}" d=")[^"]*`), "$1" + path(kind)); fs.writeFileSync(at("index.html"), html);
console.log("stored.js", fs.statSync(at("stored.js")).size, "index.html", html.length);
