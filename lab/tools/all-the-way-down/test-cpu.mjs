// Gate level simulation against the plain interpreter, clock by clock, with random key presses.
import { buildCPU } from "../../public/all-the-way-down/cpu.js";
import { Sim, Log, CLOCK } from "../../public/all-the-way-down/sim.js";
import { PROGRAM, Interpreter } from "../../public/all-the-way-down/program.js";

const N = buildCPU();
const count = {}, blocks = {};
let tr = 0;
for (const g of N.gates) { const k = g.type + (g.ins.length > 1 ? g.ins.length : ""); count[k] = (count[k] || 0) + 1; blocks[g.block] = (blocks[g.block] || 0) + 1; tr += g.ins.length * 2; }
console.log("words", PROGRAM.words.length, "gates", N.gates.length, "nets", N.names.length, "logic transistors", tr, "rom", N.rom.has.reduce((a, b) => a + b));
console.log(count, blocks);
const driven = new Set(N.gates.map((g) => g.out));
if (driven.size !== N.gates.length) console.log("MULTIPLE DRIVERS");

// J runs one instruction ahead of I: a store happens in the second half of the clock, the registers follow on the next edge
const S = new Sim(N), I = new Interpreter(PROGRAM.words), J = new Interpreter(PROGRAM.words);
J.step();
const mem = [];
let bad = 0, hi = 0, lo = 0, seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const clocks = +(process.argv[2] || 60000);
const show = () => { for (let r = 0; r < 16; r++) console.log([S.byte(r * 2), S.byte(r * 2 + 1)].map((x) => x.toString(2).padStart(8, "0")).join("").replace(/0/g, ".").replace(/1/g, "#")); };
S.log = new Log();
let ev = 0;
const t0 = performance.now();
for (let i = 0; i < clocks && bad < 5; i++) {
  if (i % 700 === 0) S.keys = rnd() < 0.5 ? 0 : 1 << Math.floor(rnd() * 4);
  S.clock(); I.keys = J.keys; I.step(); J.keys = S.keys; J.step();
  hi = Math.max(hi, S.settleHigh); lo = Math.max(lo, S.settleLow - 0);
  ev += S.log.len; S.log.clear();
  {
    const pc = S.read(N.pc), a = S.read(N.acc), p = S.read(N.ptr), c = S.v[N.carry];
    if (pc !== I.pc || a !== I.a || p !== I.p || c !== I.c) { bad++; console.log("mismatch at", i, { pc, a, p, c }, { pc: I.pc, a: I.a, p: I.p, c: I.c }); }
  }
  if (i % 97 === 0) for (let m = 0; m < 48; m++) if (S.byte(m) !== J.m[m]) { mem.push([i, m]); }
}
console.log("memory mismatches", mem.length, mem.slice(0, 5));
console.log("clocks", clocks, "mismatches", bad, "settle after rise", hi, "of", CLOCK, "settle low", lo, "events/clock", (ev / clocks).toFixed(0), "ms", (performance.now() - t0).toFixed(0));
show();
