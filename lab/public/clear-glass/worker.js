// Grinds in the background and sends every better surface as soon as it has one.
import { LAYOUTS } from "./optics.js";
import { Grinder, blur } from "./solver.js";
import { crisp, pears } from "./picture.js";

let wheel = null, key = "", job = null, busy = false;
const pause = new MessageChannel(), waiters = [];
pause.port1.onmessage = () => waiters.shift()?.();
const breathe = () => new Promise(r => { waiters.push(r); pause.port2.postMessage(0); });

onmessage = e => { job = e.data; if (!busy) work(); };
async function work() {
  busy = true;
  while (job) {
    const j = job; job = null; const k = j.layout + j.n;
    if (k !== key) { wheel = new Grinder(LAYOUTS[j.layout], j.n); key = k; }
    const nu = j.picture || pears(j.n, j.aspect); let step = 0;
    for (const s of wheel.grind(crisp(j.n, nu, blur))) {
      const h = Float32Array.from(s.h); postMessage({ id: j.id, step: step++, last: s.stage === "done", error: s.error, n: j.n, layout: j.layout, h }, [h.buffer]);
      await breathe(); if (job) break;
    }
  }
  busy = false;
}
