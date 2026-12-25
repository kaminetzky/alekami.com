// Trains a few pupils in advance and writes the best brains of each kind to shelf.js: for the very first picture, and for devices that are too slow.
//   node lab/tools/quiet.local.mjs run --wait 9 node lab/tools/home/long-exposure/make-shelf.mjs
import fs from "node:fs";
import { teach } from "../../../public/home/long-exposure/school.js";
import { clumsy, flight, miss, nearly, signature } from "../../../public/home/long-exposure/flights.js";
import { place } from "../../../public/home/long-exposure/place.js";
const pack = g => { const b = Buffer.alloc(g.length * 2); g.forEach((v, i) => b.writeUInt16LE(Math.max(0, Math.min(65535, Math.round(v * 4096) + 32768)), 2 * i)); return b.toString("base64"); };
const unpack = s => { const b = Buffer.from(s, "base64"); return Float64Array.from({ length: b.length / 2 }, (_, i) => (b.readUInt16LE(2 * i) - 32768) / 4096); };
const shelf = { last: null }; let best = 9;
for (const [name, W, H] of [["wide", 1440, 900], ["tall", 390, 844]]) {
  const p = place(W, H), c = signature(p), short = { ...c, n: 130 }, top = { first: { s: 0 }, second: { s: 0 } };
  for (let seed = 1; seed <= 14; seed++) for (const e of teach(p, seed * 104729)) {
    if (!e.g) continue; const text = pack(e.g), g = unpack(text);
    if (e.what === "first") for (let w = 1; w <= 9; w++) { const s = clumsy(flight(g, short, w)); if (s > top.first.s) top.first = { s, w, text }; }
    if (e.what === "second") for (let w = 1; w <= 40; w++) { const s = nearly(flight(g, c, w), c, p); if (s > top.second.s) top.second = { s, w, text }; }
    if (e.what === "last") { const m = Math.max(...[1, 2, 3].map(w => miss(flight(g, c, w), c).rms)); if (m < best) { best = m; shelf.last = { text }; } }
  }
  for (const k of ["first", "second"]) { console.log(name, k, top[k].s.toFixed(2), "wind", top[k].w); shelf[name + (k === "first" ? "First" : "Second")] = top[k]; }
}
console.log("last", best.toFixed(4));
const line = ([k, v]) => `  ${k}: [${v.w || 0}, "${v.text}"],`;
fs.writeFileSync(new URL("../../../public/home/long-exposure/shelf.js", import.meta.url), `// Brains that were trained before, written by lab/tools/home/long-exposure/make-shelf.mjs: the number of the wind and 360 weights.
// They fly the very first picture, and they stand in when a device is too slow to finish the school in time.
const SHELF = {
${Object.entries(shelf).map(line).join("\n")}
};
export function take(name) { const [wind, text] = SHELF[name], b = atob(text), g = new Float64Array(b.length / 2); for (let i = 0; i < g.length; i++) g[i] = ((b.charCodeAt(2 * i) | b.charCodeAt(2 * i + 1) << 8) - 32768) / 4096; return { g, wind }; }
`);
