// Places the gates in rows by simulated annealing and writes public/all-the-way-down/placement.js.
// usage: node place.mjs [millions of moves] [seed]
import fs from "node:fs";
import { buildCPU } from "../../public/all-the-way-down/cpu.js";
import { arrayPins, cellWidth, rowEnd, ROWS, SHORT, PLAN } from "../../public/all-the-way-down/layout.js";

const N = buildCPU(), G = N.gates.length, moves = +(process.argv[2] || 3) * 1e6;
let seed = +(process.argv[3] || 5);
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const RY = 150;                                   // guessed distance between rows

// Where each block should live: x range and rows. Bits of the data path run from 7 on the left to 0 on the right.
const W = PLAN.width;
const HOME = {
  romdec: [0, 620, 1, 7], rommux: [330, 1420, 1, 6], xio: [1420, 2380, 1, 5], memdec: [2100, 2700, 3, 7], vio: [2560, W, 3, 6],
  ir: [330, 1500, 6, 8], pc: [0, 1000, 8, 12], decode: [1000, 1900, 6, 10], ptr: [1800, 2700, 6, 9],
  alu: [1000, W, 13, 14], res: [1000, W, 11, 13], acc: [1000, W, 15, 17],
};
const home = N.gates.map((g) => {
  let [x0, x1, r0, r1] = HOME[g.block];
  if (["alu", "res", "acc"].includes(g.block)) { const w = (x1 - x0) / 8, b = Math.min(g.bit, 7); x0 += w * (7 - b); x1 = x0 + w; }
  return [x0, x1, r0, r1];
});
const strict = N.gates.map((g) => (g.block === "alu" ? 6 : g.block === "acc" || g.block === "res" ? 2.5 : 1));

const netsOf = N.gates.map((g) => [...new Set([...g.ins, g.out])]);
const pinsOf = Array.from({ length: N.names.length }, () => []);
N.gates.forEach((g) => { g.ins.forEach((n, k) => pinsOf[n].push([g.id, 10 * (k + 1)])); pinsOf[g.out].push([g.id, 10 * g.ins.length + 10]); });
const fixed = Array.from({ length: N.names.length }, () => []);
for (const p of arrayPins(N)) fixed[p.net].push([p.x, (p.row + 0.5) * RY, p.row + 1]);
fixed[N.clk].push([0, 10 * RY]); N.keys.forEach((k) => fixed[k].push([W, 10 * RY]));

const x = new Float64Array(G), row = new Int32Array(G), idx = new Int32Array(G), w = N.gates.map(cellWidth);
const rows = Array.from({ length: ROWS + 1 }, () => []), used = new Float64Array(ROWS + 1);
const cap = (r) => (rowEnd(r) - 20) * (r < 3 ? 0.8 : 0.94);
// start: fill every gate into the emptiest row of its home
[...N.gates].sort((a, b) => home[a.id][0] - home[b.id][0]).forEach((g) => {
  const [, , r0, r1] = home[g.id]; let best = r0, bv = 1e9;
  for (let r = r0; r <= r1; r++) { const v = used[r] / cap(r); if (v < bv) { bv = v; best = r; } }
  rows[best].push(g.id); used[best] += w[g.id]; row[g.id] = best;
});
const pack = (r) => { const L = rows[r], gap = (rowEnd(r) - used[r]) / (L.length + 1); let p = gap; for (let i = 0; i < L.length; i++) { x[L[i]] = p; idx[L[i]] = i; p += w[L[i]] + gap; } };
for (let r = 1; r <= ROWS; r++) pack(r);
let newMask = 0; const feedMask = new Int32Array(N.names.length), fc = new Int32Array(ROWS + 2);
const setFeed = (n, m) => { let x = m ^ feedMask[n]; while (x) { const r = 31 - Math.clz32(x); x ^= 1 << r; fc[r] += m & (1 << r) ? 1 : -1; } feedMask[n] = m; };
const netCost = (n) => {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
  let mask = 0, lo = 99, hi = 0;
  for (const [g, dx] of pinsOf[n]) { const r = row[g]; mask |= 1 << r; if (r + 1 < lo) lo = r + 1; if (r > hi) hi = r; const X = x[g] + dx, Y = row[g] * RY; if (X < a) a = X; if (X > b) b = X; if (Y < c) c = Y; if (Y > d) d = Y; }
  for (const [X, Y, c0] of fixed[n]) { if (c0) { if (c0 < lo) lo = c0; if (c0 > hi) hi = c0; } if (X < a) a = X; if (X > b) b = X; if (Y < c) c = Y; if (Y > d) d = Y; }
  // rows that the net has to cross without having a pin there: each costs a feedthrough
  newMask = 0; for (let r = lo; r < hi; r++) if (!(mask & (1 << r))) newMask |= 1 << r;
  return b - a + 1.3 * (d - c);
};
const homeCost = (g) => { const [x0, x1, r0, r1] = home[g], c = x[g] + w[g] / 2; return strict[g] * (Math.max(0, x0 - c, c - x1) + RY * Math.max(0, r0 - row[g], row[g] - r1)); };
const over = (r) => { const o = used[r] + 10 * fc[r] - cap(r); return o > 0 ? o * 150 + o * o * 2 : 0; };
const overAll = () => { let s = 0; for (let r = 1; r <= ROWS; r++) s += over(r); return s; };
const cost = new Float64Array(N.names.length); let total = 0;
for (let n = 2; n < cost.length; n++) if (pinsOf[n].length) { total += cost[n] = netCost(n); setFeed(n, newMask); }
const mark = new Int32Array(N.names.length); let stamp = 0;
const saveX = new Float64Array(G);
console.log("start wire", total | 0, "fill", rows.slice(1).map((_, r) => ((used[r + 1] + 10 * fc[r + 1]) / rowEnd(r + 1)).toFixed(2)).join(" "));
let T = 900; const cool = Math.pow(1.2 / T, 1 / moves), t0 = Date.now();
const old = [];
for (let m = 0; m < moves; m++) {
  T *= cool;
  const g = (rnd() * G) | 0, r = row[g], [hx0, hx1, h0, h1] = home[g];
  const reach = 60 + 2500 * Math.min(1, T / 300);
  let r2 = rnd() < 0.35 ? r : Math.max(1, Math.min(ROWS, rnd() < 0.8 ? h0 + ((rnd() * (h1 - h0 + 1)) | 0) : r + ((rnd() * 5) | 0) - 2));
  const tx = x[g] + (rnd() * 2 - 1) * reach, L2 = rows[r2];
  // position in the target row by bisection
  let lo = 0, hi = L2.length; while (lo < hi) { const k = (lo + hi) >> 1; if (x[L2[k]] < tx) lo = k + 1; else hi = k; }
  let other = -1;
  if (rnd() < 0.5 && lo < L2.length && L2[lo] !== g) other = L2[lo];
  if (r2 === r && other < 0 && (lo === idx[g] || lo === idx[g] + 1)) continue;
  const i = idx[g];
  // apply
  const uA = used[r], uB = used[r2];
  const Ra = rows[r].slice(), Rb = r2 === r ? null : rows[r2].slice();
  const before = overAll();
  for (const a of Ra) saveX[a] = x[a]; if (Rb) for (const a of Rb) saveX[a] = x[a];
  if (other >= 0) { const j = idx[other]; rows[r][i] = other; rows[r2][j] = g; row[other] = r; row[g] = r2; used[r] += w[other] - w[g]; used[r2] += w[g] - w[other]; }
  else { rows[r].splice(i, 1); let k = lo; if (r2 === r && lo > i) k--; rows[r2].splice(k, 0, g); used[r] -= w[g]; used[r2] += w[g]; row[g] = r2; }
  // home cost change is computed over the moved gates only; the rest shift by little
  pack(r); if (r2 !== r) pack(r2);
  stamp++; let d = -before; old.length = 0;
  const touch = (a) => {
    if (Math.abs(x[a] - saveX[a]) < 0.01 && a !== g && a !== other) return;
    for (const n of netsOf[a]) if (mark[n] !== stamp) { mark[n] = stamp; const c = netCost(n); d += c - cost[n]; old.push(n, cost[n], feedMask[n]); cost[n] = c; if (newMask !== feedMask[n]) setFeed(n, newMask); }
  };
  for (const a of rows[r]) touch(a); if (r2 !== r) for (const a of rows[r2]) touch(a);
  const hc = (a, rr, xx) => { const [x0, x1, q0, q1] = home[a], c = xx + w[a] / 2; return strict[a] * (Math.max(0, x0 - c, c - x1) + RY * Math.max(0, q0 - rr, rr - q1)); };
  d += homeCost(g) - hc(g, r, saveX[g]);
  if (other >= 0) d += homeCost(other) - hc(other, r2, saveX[other]);
  d += overAll();
  if (d <= 0 || rnd() < Math.exp(-d / T)) { total += d; }
  else {
    for (let k = 0; k < old.length; k += 3) { cost[old[k]] = old[k + 1]; setFeed(old[k], old[k + 2]); }
    rows[r] = Ra; if (Rb) rows[r2] = Rb; used[r] = uA; used[r2] = uB; row[g] = r; if (other >= 0) row[other] = r2;
    for (let k = 0; k < Ra.length; k++) { x[Ra[k]] = saveX[Ra[k]]; idx[Ra[k]] = k; } if (Rb) for (let k = 0; k < Rb.length; k++) { x[Rb[k]] = saveX[Rb[k]]; idx[Rb[k]] = k; }
  }
}
let wire = 0; for (let n = 2; n < cost.length; n++) if (pinsOf[n].length) wire += netCost(n);
console.log("end wire", wire | 0, "seconds", (Date.now() - t0) / 1000, "fill", rows.slice(1).map((_, r) => ((used[r + 1] + 10 * fc[r + 1]) / rowEnd(r + 1)).toFixed(2)).join(" "));
fs.writeFileSync(new URL("../../public/all-the-way-down/placement.js", import.meta.url), "// Made by lab/tools/all-the-way-down/place.mjs: the gates in each row, from left to right.\nexport const PLACEMENT = " + JSON.stringify(rows.slice(1)) + ";\n");
