// Flying school. One pupil learns from nothing to the whole name, and on the way hands over the brain it had at three moments:
// when it first falls into the lake, when it nearly writes a word, and when it can sign. Runs in a worker, and in node for the tests.
import { learner } from "./drone.js";
import { RATE, clumsy, flight, lesson, miss, nearly, signature } from "./flights.js";
import { place } from "./place.js";

export const GOOD = .035;                                                    // metres from the line, for letters of 0.9 m
export function* teach(p, seed, n = 900) {
  const c = signature(p), short = { ...c, n: 130 }; let best = null, L;
  // Not every newborn falls the pretty way. A few updates tell, and then the next one gets a chance.
  for (let k = 0; k < 14 && !(best?.s > .5); k++) {
    const l = learner(seed + 101 * k, lesson(c)); let a = { s: 0 };
    for (let i = 0; i < 24 && a.s < .5; i++) { if (i) l.step(RATE(i, n)); for (let w = 1; w <= 3; w++) { const s = clumsy(flight(l.g, short, w)); if (s > a.s) a = { s, w, g: l.g.slice() }; } }
    if (!best || a.s > best.s) { best = a; L = l; }
  }
  yield { what: "first", g: best.g, wind: best.w, score: best.s, seed: L.seed };
  let near = { s: 0 }, sure = 0, i = L.steps;
  for (; i < 100 && near.s < .7 && sure < 4; i++) {
    L.step(RATE(i, n)); if (i < 14) continue; let falls = 0;
    for (let w = 1; w <= 5 && near.s < .7; w++) { const f = flight(L.g, c, w), s = nearly(f, c, p); falls += f.wet; if (s > near.s) near = { s, w, g: L.g.slice(), lost: f.lost }; }
    sure = falls || i < 40 ? 0 : sure + 1;
  }
  yield { what: "second", g: near.g, wind: near.w, score: near.s, steps: i };
  for (; i < n; i++) L.step(RATE(i, n));
  // The exam: the whole name, twice, in different wind. Whoever fails gets some more lessons.
  for (let more = 0; more < 3; more++) {
    const f = [7, 8].map(w => flight(L.g, c, w)), m = Math.max(...f.map(f => f.wet ? 9 : miss(f, c).rms));
    if (m < GOOD || more === 2) { yield { what: "last", g: m < GOOD ? L.g : null, miss: m, steps: i }; return; }
    for (let k = 0; k < 300; k++, i++) L.step(.006);
  }
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) onmessage = e => { for (const r of teach(place(e.data.W, e.data.H), e.data.seed)) postMessage(r); close(); };
