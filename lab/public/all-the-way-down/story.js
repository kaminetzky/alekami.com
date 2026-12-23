// One key press, recorded as every single flip in the chip, and the one gate in it worth following.
import { CLOCK, Log } from "./sim.js";
import { PROGRAM, VAR } from "./program.js";

const at = PROGRAM.labels;
// where the program changes the position, for the keys left, right, up and down
const EVENT_PC = [at.right - 3, at.setx - 1, at.sety - 1, at.up - 3];
export const TICK_NS = 5;          // a gate in this process answers in about 5 nanoseconds; 100 of them make a 2 MHz clock

export function record(sim, key) {
  const N = sim.N, S = { key, snap: sim.v.slice(), log: new Log(1 << 19), t0: sim.t, dir: key & 1 ? 1 : -1 };
  S.sub = key === 0 || key === 2;
  sim.log = S.log; sim.keys = 1 << key;
  let n = 0, phase = 0;
  while (n < 4000) {
    sim.clock(); n++;
    const pc = sim.read(N.pc);   // one ahead of the instruction being carried out
    if (pc - 1 === EVENT_PC[key]) { S.clock = n; S.tExec = sim.t - CLOCK; S.before = sim.read(N.acc); S.pc = pc - 1; S.instr = PROGRAM.listing[pc - 1]; }
    if (pc === at.release && !phase) { phase = 1; sim.keys = 0; }
    if (phase && pc === at.loop) break;
  }
  S.clocks = n; S.t1 = sim.t; sim.log = null;
  S.after = (S.before + (S.sub ? 255 : 1)) & 255;
  S.x = sim.byte(VAR.X); S.y = sim.byte(VAR.Y);
  pickGate(N, S);
  return S;
}

// first log entry at or after a time
export function find(log, t) { let a = 0, b = log.len; while (a < b) { const m = (a + b) >> 1; if (log.t[m] < t) a = m + 1; else b = m; } return a; }

function pickGate(N, S) {
  // flips of every net during the clock in which the subtraction happens
  const L = S.log, a = find(L, S.tExec), b = find(L, S.tExec + CLOCK), T = new Map();
  for (let i = a; i < b; i++) { const n = L.n[i]; if (!T.has(n)) T.set(n, []); T.get(n).push(L.t[i]); }
  const v0 = S.snap.slice(); for (let i = 0; i < a; i++) v0[L.n[i]] ^= 1;
  const value = (n, t) => { let v = v0[n]; for (const q of T.get(n) || []) if (q <= t) v ^= 1; return v; };
  // the highest bit that changes, and how far the borrow or carry runs
  S.bits = []; for (let k = 0; k < 8; k++) if (((S.before ^ S.after) >> k) & 1) S.bits.push(k);
  const top = S.bits[S.bits.length - 1];
  let best = null;
  // prefer a gate in the highest bit that changes, then its neighbours, then any other
  for (const [far, q0, s0] of [[0, 5, 4], [0, 3, 2], [1, 5, 4], [1, 3, 2], [8, 3, 2]]) if (!best) for (let k = 0; k < 8; k++) if (Math.abs(k - top) <= far) for (const g of N.alu[k].gates) {
    const G = N.gates[g]; if (G.type !== "NAND" || G.ins.length !== 2) continue;
    const f = T.get(G.out); if (!f) continue; const t = f[f.length - 1];
    if (value(G.out, t) !== 0) continue;                       // we want the output to fall for good
    const late = G.ins.filter((n) => (T.get(n) || []).includes(t - 1)); if (late.length !== 1) continue;
    const other = G.ins.find((n) => n !== late[0]);
    const quiet = f.length > 1 ? t - f[f.length - 2] : 99, steady = Math.min(99, ...[t - Math.max(-1e9, ...(T.get(other) || [-1e9]))]);
    if (quiet < q0 || steady < s0) continue;
    const settled = (T.get(late[0]) || []).filter((q) => q > t - 1).length === 0;
    const chain = G.out === N.alu[k].co || G.ins.includes(N.alu[k].ci) ? 3 : 0;
    const score = chain + (settled ? 2 : 0) + Math.min(quiet, 20) * 0.03 + (t - S.tExec) * 0.004;
    if (!best || score > best.score) best = { score, g, t, bit: k, late: G.ins.indexOf(late[0]) };
  }
  S.gate = best.g; S.tGate = best.t; S.bit = best.bit; S.late = best.late;
}

// Capacitance and electron counts for a 3 micrometre process
const EPS = 8.854e-12 * 3.9, TOX = 50e-9, COX = EPS / TOX, UM2 = 2.25e-12;
export const VTN = 0.8, VTP = 0.8, VDD = 5, QE = 1.602e-19;
export const channelElectrons = (v) => (COX * 8 * 2 * UM2 * Math.max(0, v - VTN)) / QE;

export function wireLoad(L, net) {
  let c = 0;
  for (const r of L.rects) if (r.net === net) { const A = (r.x1 - r.x0) * (r.y1 - r.y0) * UM2; c += A * (r.layer === 4 ? 3e-5 : r.layer === 3 ? 6e-5 : r.layer === 1 || r.layer === 2 ? 2e-4 : 0); }
  for (const t of L.transistors) if (t.gate === net) c += (t.x1 - t.x0) * (t.y1 - t.y0) * UM2 * COX;
  return c;
}

// The chosen gate as four real transistors (square law), driven by the recorded inputs.
export function analog(N, S, load, from = -6, to = 9, step = 0.02) {
  const G = N.gates[S.gate], n = Math.round((to - from) / step), out = { from, step, n, a: new Float32Array(n), b: new Float32Array(n), mid: new Float32Array(n), out: new Float32Array(n), i: new Float32Array(n) };
  const L = S.log, wave = (net) => {
    const i1 = find(L, S.tGate + from - 2); let v = S.snap[net]; for (let i = 0; i < i1; i++) if (L.n[i] === net) v ^= 1;
    const f = []; for (let i = i1; i < L.len && L.t[i] < S.tGate + to + 2; i++) if (L.n[i] === net) f.push(L.t[i] - S.tGate);
    return (t) => { let x = v; for (const q of f) { const k = Math.max(0, Math.min(1, t - q + 0.5)); x += (x > 0.5 ? -1 : 1) * k * k * (3 - 2 * k); } return x * VDD; };
  };
  const A = wave(G.ins[0]), B = wave(G.ins[1]);
  const KN = 40e-6 * 4, KP = 16e-6 * 5;
  const sq = (K, vgs, vds, vt) => { const o = vgs - vt; if (o <= 0 || vds <= 0) return 0; return vds < o ? K * (o - vds / 2) * vds : (K * o * o) / 2; };
  const nmos = (g, x, y) => (y >= x ? sq(KN, g - x, y - x, VTN) : -sq(KN, g - y, x - y, VTN));   // current from y to x
  let vo = A(from) > 2.5 && B(from) > 2.5 ? 0 : VDD, vm = 0; const cm = 8e-15, dt = 1e-12 * 2;
  const per = Math.max(1, Math.round((step * TICK_NS * 1e-9) / dt));
  for (let i = 0; i < n; i++) {
    const t = from + i * step; let cur = 0;
    for (let k = 0; k < per; k++) {
      const a = A(t + (k / per) * step), b = B(t + (k / per) * step);
      const i1 = nmos(a, 0, vm), i2 = nmos(b, vm, vo), ip = sq(KP, VDD - a, VDD - vo, VTP) + sq(KP, VDD - b, VDD - vo, VTP);
      vm = Math.max(0, vm + ((i2 - i1) * dt) / cm); vo = Math.max(0, Math.min(VDD, vo + ((ip - i2) * dt) / load)); cur = S.late === 0 ? i1 : i2;
    }
    out.a[i] = A(t); out.b[i] = B(t); out.mid[i] = vm; out.out[i] = vo; out.i[i] = cur;
  }
  return out;
}

const ONES = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
export function sentences(S) {
  const b = S.before, a = S.after, k = S.bits.length - 1, n = S.bits.length;
  const axis = S.key < 2 ? "position" : "depth";
  const many = S.clocks.toLocaleString("en-US");
  const move = ["The fish swims left.", "The fish swims right.", "The fish swims up.", "The fish dives."][S.key];
  const chip = S.sub ? `${many} instructions move the fish. This one takes 1 from its ${axis}.` : `${many} instructions move the fish. This one adds 1 to its ${axis}.`;
  let sum;
  if (S.sub) sum = b === 0 ? "0 minus 1. Every bit borrows from the next, and the last one has nobody to ask." : n === 1 ? `${b} minus 1 is ${a}. Bit 0 pays for it alone, so nothing is borrowed.` : `${b} minus 1 is ${a}. Bit ${k} pays for the ${k === 1 ? "bit" : ONES[k] + " bits"} below it.`;
  else sum = n === 1 ? `${b} plus 1 is ${a}. Bit 0 was free, so nothing is carried.` : `${b} plus 1 is ${a}. The carry passes ${k === 1 ? "bit 0" : ONES[k] + " full bits"} and stops in bit ${k}.`;
  return [move, chip, sum, `Both inputs of gate ${S.gate} become 1, so its output goes to 0.`, "The last open switch closes, and the output drains from 5 volts to 0.", "Electrons gather under the gate, and that closes the switch."];
}
