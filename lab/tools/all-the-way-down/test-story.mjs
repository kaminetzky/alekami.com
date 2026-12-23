// Records many key presses and prints what the captions would say, with the facts they are built from.
import { buildCPU } from "../../public/all-the-way-down/cpu.js";
import { Sim } from "../../public/all-the-way-down/sim.js";
import { PLACEMENT } from "../../public/all-the-way-down/placement.js";
import { buildLayout } from "../../public/all-the-way-down/layout.js";
import { PROGRAM, VAR } from "../../public/all-the-way-down/program.js";
import { record, analog, wireLoad, sentences, find } from "../../public/all-the-way-down/story.js";
const N = buildCPU(), S = new Sim(N), L = buildLayout(N, PLACEMENT);
while (S.read(N.pc) !== PROGRAM.labels.loop) S.clock();
console.log("boot clocks", S.t / 100);
let fails = 0, most = 0, least = 1e9;
const seq = process.argv[2] ? [...process.argv[2]].map(Number) : Array.from({ length: 200 }, (_, i) => (i * 7 + (i >> 3)) % 4);
seq.forEach((k, i) => {
  const x0 = S.byte(VAR.X), y0 = S.byte(VAR.Y), t = performance.now(), R = record(S, k), ms = performance.now() - t;
  const want = k === 0 ? (x0 + 15) & 15 : k === 1 ? (x0 + 1) & 15 : x0, wy = k === 2 ? (y0 + 15) & 15 : k === 3 ? (y0 + 1) & 15 : y0;
  if (R.x !== want || R.y !== wy || R.before !== (k < 2 ? x0 : y0)) { fails++; console.log("WRONG MOVE", k, x0, y0, R.x, R.y, R.before); }
  // replay forwards from the snapshot must end in the live state
  const v = R.snap.slice(); for (let j = 0; j < R.log.len; j++) v[R.log.n[j]] ^= 1; for (let j = 0; j < v.length; j++) if (v[j] !== S.v[j]) { fails++; break; }
  const load = wireLoad(L, N.gates[R.gate].out), A = analog(N, R, load), e = A.out[A.n - 1];
  if (e > 0.1 || A.out[Math.round(4 / A.step)] < 4.5) { fails++; console.log("ANALOG", R.gate, A.out[200], e); }
  most = Math.max(most, R.clocks); least = Math.min(least, R.clocks);
  let ta = 0, tb = 0; for (let j = 0; j < A.n; j++) { if (A.out[j] > 4.5) ta = j; if (A.out[j] > 0.5) tb = j; }
  if (i < 14) { console.log(k, "gate", R.gate, "bit", R.bit, "late", R.late, "at", R.tGate - R.tExec, "clock", R.clock, "/", R.clocks, "flips", R.log.len, "C", (load * 1e15).toFixed(0) + "fF", "fall", ((tb - ta) * A.step * 5).toFixed(1) + "ns", "from", (A.from + ta * A.step).toFixed(2), "ms", ms.toFixed(0)); console.log("   " + sentences(R).slice(1, 4).join(" | ")); }
});
console.log("presses", seq.length, "failures", fails, "clocks per press", least, "to", most);
