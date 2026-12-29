// Lets many pupils go through the school, for the wide and the upright layout, and says how it ends.
//   node lab/tools/quiet.local.mjs run --wait 9 node lab/tools/home/long-exposure/school.test.mjs [how many] [first seed]
import { dice } from "../../../public/home/long-exposure/drone.js";
import { HOME, flight, home, miss, signature } from "../../../public/home/long-exposure/flights.js";
import { place } from "../../../public/home/long-exposure/place.js";
import { teach } from "../../../public/home/long-exposure/school.js";

const count = Number(process.argv[2] || 20), from = Number(process.argv[3] || 1);
const stat = a => { a = [...a].sort((x, y) => x - y); return `median ${a[a.length >> 1].toFixed(3)}, 95% ${a[a.length * .95 | 0].toFixed(3)}, worst ${a[a.length - 1].toFixed(3)}`; };
const layouts = [place(1440, 900), place(390, 844)], plain = layouts.map(p => signature(p));
for (const [k, p] of layouts.entries()) {
  const out = { t1: [], t2: [], ms: [], first: [], second: [], miss: [], far: [], other: [], home: [], down: [] }; let failed = 0, wet = 0, flown = 0;
  for (let s = from; s < from + count; s++) {
    const t = performance.now(), r = {}; for (const e of teach(p, s * 7919)) r[e.what] = { ...e, g: e.g && e.g.slice(), t: performance.now() - t };
    out.t1.push(r.first.t); out.t2.push(r.second.t); out.ms.push(r.last.t); out.first.push(1 - r.first.score); out.second.push(1 - r.second.score);
    if (!r.last.g) { failed++; continue; }
    // Four signatures by four hands in four winds, each with the way home, and one in the other layout (a phone that was turned).
    for (let w = 20; w < 24; w++) {
      const c = signature(p, {}, dice(w * 31 + s)), f = flight(r.last.g, c, w + s), m = miss(f, c); wet += f.wet; flown += 2; out.miss.push(m.rms); out.far.push(m.worst);
      const b = home(p, f.end[0], f.end[1], f.end[2], f.end[3]), q = flight(r.last.g, b, w + 9, { start: f.end }), e = q.end; wet += q.wet; out.home.push(Math.hypot(e[0] - HOME[0], e[1] - HOME[1])); out.down.push(Math.hypot(e[2], e[3]));
    }
    const f = flight(r.last.g, plain[1 - k], s); wet += f.wet; flown++; out.other.push(miss(f, plain[1 - k]).rms);
  }
  console.log(`${p.W}x${p.H}: ${count} pupils, ${failed} failed the exam, ${wet} of ${flown} flights in the water
  first take   ready after ms ${stat(out.t1)}   (1 - score) ${stat(out.first)}
  second take  ready after ms ${stat(out.t2)}   (1 - score) ${stat(out.second)}
  graduation   after ms ${stat(out.ms)}
  off the line m, rms: ${stat(out.miss)};  worst moment: ${stat(out.far)};  in the other layout: ${stat(out.other)}
  landing: off by m ${stat(out.home)}, speed m/s ${stat(out.down)}`);
}
// After a gesture the drone goes to the first letter from wherever it hovers.
import { take } from "../../../public/home/long-exposure/shelf.js";
for (const [k, p] of layouts.entries()) {
  const r = dice(9 + k), out = { rms: [], first: [], ticks: [] }; let wet = 0;
  for (let i = 0; i < 60; i++) {
    const from = [-1 + r() * (p.W - p.jetty) / p.S, .35 + r() * (p.axis / p.S - .8), .4 * r() - .2, .4 * r() - .2, .1 * r.normal()], c = signature(p, {}, dice(i), from), f = flight(take("last").g, c, i, { start: [...from, 0] });
    wet += f.wet; out.rms.push(miss(f, c).rms); out.first.push(Math.hypot(f.log[5 * c.on] - c.x[c.on], f.log[5 * c.on + 1] - c.y[c.on])); out.ticks.push(c.on / 60);
  }
  console.log(`${p.W}x${p.H}: from anywhere to the first letter, ${wet} of 60 in the water, on the way for s ${stat(out.ticks)}, off at the first letter ${stat(out.first)}, off the line rms ${stat(out.rms)}`);
}
