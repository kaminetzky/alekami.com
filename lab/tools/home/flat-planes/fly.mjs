// The way of the aircraft on the screen: node fly.mjs W H left [middle-right middle-ahead below]     (time, place, span in px, what lies under it)
import { load } from "./eye.mjs"; load("land", "light", "view", "flight");
const [W = 1440, H = 900, left = 84, cx, cy, below] = process.argv.slice(2).map(Number), L = LAND.layout(W, H, left), set = { ...L.turn }; if (cx !== undefined) set.middle = [cx, cy], set.below = below;
const f = new FLIGHT.Flight(set), P = 2 * Math.PI / FLIGHT.TURN, tops = L.letters.map(l => l.map(q => q.map(p => L.cam.see([...p, LAND.RISE]))));
const inside = (q, x, y) => { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])); if (s && c !== s) return false; s = c; } return true; };
let seen = 0, on = 0, n = 0, min = 1e9, max = 0, out = [], state = null, links = 0;
for (let t = -8; t < P; t += .05) { const p = f.pose(t, L.cam.at), q = L.cam.see(p.at), span = FLIGHT.SPAN / q[2] * L.f, ok = q[2] > 20 && q[0] > -span / 2 && q[0] < W + span / 2 && q[1] > -span / 2 && q[1] < H + span / 2, over = ok && tops.some(l => l.some(s => inside(s, q[0], q[1])));
  if (t >= 0) { n++; if (ok) { seen++; min = Math.min(min, span); max = Math.max(max, span); } if (over) on++; if (ok && q[0] < W * .55 && q[1] > H * .88) links++; }
  const s = ok ? over ? "letters" : "in" : "out"; if (s !== state) { out.push(`${t.toFixed(1)}s ${s} ${Math.round(q[0])},${Math.round(q[1])}`); state = s; } }
console.log(`${W}x${H} radius ${FLIGHT.RADIUS.toFixed(0)} m, round ${P.toFixed(1)} s, seen ${(seen / n * P).toFixed(1)} s, over letters ${(on / n * P).toFixed(1)} s, near the links ${(links / n * P).toFixed(1)} s, span ${min.toFixed(0)} to ${max.toFixed(0)} px\n  ` + out.join(" | "));
