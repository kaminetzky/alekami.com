// The route of a press through the netlist: length, number of steps, time to find it, and whether each step is a real dependency.
import { buildCPU } from "../../public/all-the-way-down/cpu.js";
import { Sim } from "../../public/all-the-way-down/sim.js";
import { PLACEMENT } from "../../public/all-the-way-down/placement.js";
import { buildLayout } from "../../public/all-the-way-down/layout.js";
import { PROGRAM } from "../../public/all-the-way-down/program.js";
import { record } from "../../public/all-the-way-down/story.js";
import { Tracer } from "../../public/all-the-way-down/trace.js";
const N = buildCPU(), S = new Sim(N), L = buildLayout(N, PLACEMENT), T = new Tracer(N, L);
while (S.read(N.pc) !== PROGRAM.labels.loop) S.clock();
let bad = 0, n = 0;
for (const k of process.argv[3] ? [...process.argv[3]].map(Number) : Array.from({ length: 40 }, (_, i) => (i * 7 + (i >> 2)) % 4)) {
  for (let i = (k * 37 + bad * 11 + (n++) * 53) % 400; i > 0; i--) S.clock();
  const R = record(S, k), t = performance.now(), r = T.trace(R), ms = performance.now() - t;
  let slow = 0; for (let i = 1; i < r.x.length; i++) if (Math.abs(r.x[i] - r.x[i - 1]) > 1 && Math.abs(r.y[i] - r.y[i - 1]) > 1) slow++;
  if (r.marks[0].net !== N.keys[k] || !N.vram.q.includes(r.dot)) bad++;
  const ins = r.marks.slice(1).filter((m, i) => { const g = N.gates.find((g) => g.out === m.net); return g && !g.ins.includes(r.marks[i].net); }).length; if (ins) bad++;
  console.log("key", k, "gate", R.gate, "bit", R.bit, "log", R.log.len, "steps", r.gates, "to gate", r.split, "len", r.len | 0, "at gate", r.sGate | 0, "pts", r.x.length, "ms", ms.toFixed(0), "diagonal", slow, "not an input", ins, "dx", Math.abs(r.x[r.x.length - 1]) | 0);
  if (process.argv[2]) console.log(r.marks.map((m) => N.names[m.net] || (N.gates.find((g) => g.out === m.net) || {}).block + "" + (N.gates.find((g) => g.out === m.net) || {}).bit).join(" "));
}
console.log(bad ? "FAILED " + bad : "ok");
console.log(L.die, JSON.stringify(L.B), "alu");
