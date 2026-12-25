// The worker: the drones' brain learns here, from random weights, while the page is already open. It needs some tenths of a second
// of work, spread over the first moments so that the lessons can be watched. It goes on improving while they take off, then ends.
import { learner, exam, pace } from "./brain.js";

onmessage = ({ data }) => {
  const L = learner(data.seed), start = performance.now(); let best = 9;
  (function lesson() {
    const t = (performance.now() - start) / 1000, goal = pace(t), from = performance.now();
    while (L.steps < goal && performance.now() - from < 40) L.round(2);
    const e = L.steps >= 160 ? exam(L.g) : null, good = !!e && e.mean < .045 && e.worst < .1;
    if (best > 8 || good && e.mean < best) { if (good) best = e.mean; postMessage({ g: Float32Array.from(L.g), steps: L.steps, good }); }
    if (L.steps > 900 || t > 5) close(); else setTimeout(lesson, 30);
  })();
};
