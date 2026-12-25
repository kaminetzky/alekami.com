// Runs the training once for both arrangements and writes its result to stored.js: the first frame is painted from it,
// and it is what remains when a device is too slow. The live training repeats it to the last bit.
//   node lab/tools/home/downhill/store.mjs
import fs from "node:fs";
import { train, sheet, RUN } from "../../../public/home/downhill/net.js";
import { survey } from "../../../public/home/downhill/land.js";
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString("base64"), out = {};
for (const kind in RUN) { const m = []; train(kind, (i, w) => m[i] = w.slice()); const s = sheet(m); out[kind] = { end: b64(s.end), u: b64(s.u), v: b64(s.v), xy: s.xy.map(q => q.map(v => +v.toFixed(4))), rings: b64(survey(kind, s)) }; }
fs.writeFileSync(new URL("../../../public/home/downhill/stored.js", import.meta.url), `// Written by lab/tools/home/downhill/store.mjs. The result of the training that runs on this page.
const RAW = ${JSON.stringify(out)};
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), floats = s => new Float32Array(bytes(s).buffer);
export const STORED = Object.fromEntries(Object.entries(RAW).map(([k, r]) => [k, { sheet: { end: floats(r.end), u: floats(r.u), v: floats(r.v), xy: r.xy }, rings: bytes(r.rings) }]));
`);
console.log("stored.js", fs.statSync(new URL("../../../public/home/downhill/stored.js", import.meta.url)).size);
