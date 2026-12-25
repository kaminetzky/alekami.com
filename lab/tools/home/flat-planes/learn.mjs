// Does the network learn the land in time, for many beginnings? Prints how far the corners of the strokes are from their places on the screen.
//   node learn.mjs seeds steps width height
import { load } from "./eye.mjs"; load("land", "net");
export const off = net => net.free.filter(k => net.units[k].kind === "name").map(k => net.off(k));
export const make = (L, seed) => new Net(L, LAND.country(L), LAND.country(L, Net.dice(seed)), seed);
export const plan = f => [.008 + .07 * f * f + .02 * f, Math.max(.25, 1.3 - 1.3 * f)];
if (process.argv[1].endsWith("learn.mjs")) {
  const [seeds = 6, steps = 400, W = 1440, H = 900] = process.argv.slice(2).map(Number), L = LAND.layout(W, H), ends = [], log = []; let ms = 0;
  for (let s = 1; s <= seeds; s++) { const net = make(L, s); for (let i = 0; i <= steps; i++) { if (i % (steps / 5) === 0) (log[i / (steps / 5)] ??= []).push(...off(net)); const t = performance.now(); net.step(...plan(i / steps)); ms += performance.now() - t; } ends.push(...off(net)); }
  const at = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(q * (a.length - 1))].toFixed(1);
  console.log("corner of a stroke, px, middle/95/worst:", log.map(l => [.5, .95, 1].map(q => at(l, q)).join("/")).join("  "), " above 1.5 px:", ends.filter(v => v > 1.5).length, "of", ends.length, " ms per step", (ms / seeds / steps).toFixed(2));
}
