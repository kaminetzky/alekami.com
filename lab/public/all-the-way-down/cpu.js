// The one netlist. Everything on the page (picture, numbers, layout, transistors)
// is derived from what this file builds out of INV, NAND and NOR gates.
import { PROGRAM } from "./program.js";

export class Netlist {
  constructor() {
    this.names = []; this.gates = []; this.block = ""; this.bit = -1;
    this.roms = null; this.cells = null; this.bitlines = [];
  }
  net(name = "") { this.names.push(name); return this.names.length - 1; }
  bus(name, n) { return Array.from({ length: n }, (_, i) => this.net(name + i)); }
  at(block, bit = -1) { this.block = block; this.bit = bit; return this; }
  // type: "NAND" or "NOR" with 1 to 4 inputs. One input makes an inverter.
  gate(type, ins, out = this.net()) {
    if (ins.length === 1) type = "INV";
    this.gates.push({ id: this.gates.length, type, ins, out, block: this.block, bit: this.bit });
    return out;
  }
  inv(a, out) { return this.gate("INV", [a], out); }
  nand(...ins) { return this.gate("NAND", ins); }
  nor(...ins) { return this.gate("NOR", ins); }
  and(...ins) { return this.inv(this.nand(...ins)); }
  xor(a, b, out) {
    const n = this.nand(a, b);
    return this.gate("NAND", [this.nand(a, n), this.nand(n, b)], out);
  }
  // s ? b : a, where sn is the inverse of s
  mux(a, b, s, sn, out) { return this.gate("NAND", [this.nand(a, sn), this.nand(b, s)], out); }
  // Edge triggered flip flop out of six gates.
  flop(d, clk, q = this.net(), init = 0) {
    const n1 = this.net(), n2 = this.net(), n3 = this.net(), n4 = this.net(), qn = this.net();
    this.gate("NAND", [n4, n2], n1);
    this.gate("NAND", [n1, clk], n2);
    this.gate("NAND", [n2, clk, n4], n3);
    this.gate("NAND", [n3, d], n4);
    this.gate("NAND", [n2, qn], q);
    this.gate("NAND", [q, n3], qn);
    (this.init ||= []).push([q, init], [qn, 1 - init], [n2, 1], [n3, 1]);
    return { q, qn };
  }
}

export function buildCPU() {
  const N = new Netlist();
  const clk = N.net("clk");
  const keys = N.bus("key", 4);
  const word = N.bus("w", 12);       // the instruction read from the program memory
  const wn = N.bus("wn", 12);
  const acc = N.bus("a", 8), accN = N.bus("an", 8);
  const pc = N.bus("pc", 8), pcn = N.bus("pcn", 8);
  const mem = N.bus("m", 8), memN = N.bus("mn", 8);
  const imm = word.slice(0, 8);

  // Program memory: 32 rows of 96 bits, a transistor wherever a bit is 0.
  N.at("romdec");
  const three = (a, an) => Array.from({ length: 8 }, (_, i) => N.nand(...[0, 1, 2].map((k) => ((i >> k) & 1 ? a[k] : an[k]))));
  const romHi = three(pc.slice(5), pcn.slice(5)).map((x) => N.inv(x));
  const romLo = [0, 1, 2, 3].map((i) => N.inv(N.nand(i & 1 ? pc[3] : pcn[3], i & 2 ? pc[4] : pcn[4])));
  const romWL = [];
  for (let r = 0; r < 32; r++) romWL.push(N.inv(N.nand(romHi[r >> 2], romLo[r & 3]), N.net("rw" + r)));
  const romSel = three(pc.slice(0, 3), pcn.slice(0, 3)).map((x) => N.inv(x));
  const romBL = [];
  const rom = { rows: 32, cols: 96, wl: romWL, bl: romBL, has: new Uint8Array(32 * 96) };
  for (let b = 11; b >= 0; b--) {
    N.at("rommux", b);
    const ins = [];
    for (let k = 0; k < 8; k++) {
      const bl = N.net(`rb${b}.${k}`), c = romBL.length;
      romBL.push(bl);
      ins.push(N.nand(bl, romSel[k]));
      for (let r = 0; r < 32; r++) {
        const w = PROGRAM.words[r * 8 + k];
        rom.has[r * 96 + c] = w !== undefined && !((w >> b) & 1) ? 1 : 0;
      }
    }
    const x = N.nor(N.nand(...ins.slice(0, 4)), N.nand(...ins.slice(4)));
    // the instruction register: the word is fetched in one clock and carried out in the next
    const d = N.inv(x);
    N.at("ir", b);
    renameNet(N, N.flop(d, clk, word[b]).qn, wn[b]);
  }
  N.rom = rom;

  // Instruction decoder
  N.at("decode");
  const op = {};
  const names = ["LDA", "LDI", "STA", "STP", "LDP", "ADM", "ADD", "SUB", "AND", "XRP", "ROR", "TAP", "IN", "JMP", "JZ", "JC"];
  const opN = {};
  names.forEach((n, i) => {
    opN[n] = N.nand(...[0, 1, 2, 3].map((k) => ((i >> k) & 1 ? word[8 + k] : wn[8 + k])));
    op[n] = null;
  });
  const T = (n) => (op[n] ??= N.inv(opN[n]));
  const selAdd = N.nand(opN.ADM, opN.ADD, opN.SUB);
  const selMem = N.nand(opN.LDA, opN.LDP);
  const sub = T("SUB"), subN = N.inv(sub);
  const useMem = T("ADM"), useMemN = N.inv(useMem);
  const indirect = N.nand(opN.STP, opN.LDP, opN.XRP), directN = N.inv(indirect);
  const store = N.nand(opN.STA, opN.STP);
  const loadA1 = N.nor(selAdd, selMem, T("LDI")), loadA2 = N.nor(T("AND"), T("XRP"), T("ROR"), T("IN"));
  const loadA = N.nand(loadA1, loadA2), loadAN = N.inv(loadA);
  const tap = T("TAP"), tapN = N.inv(tap);
  const loadC = N.nand(N.inv(selAdd), opN.ROR), loadCN = N.inv(loadC);
  const clkN = N.inv(clk);
  const we = N.and(store, clkN);
  // accumulator is zero
  const zero = N.and(N.nor(...acc.slice(0, 4)), N.nor(...acc.slice(4)));
  const carry = N.net("carry");
  const jump = N.nand(opN.JMP, N.nand(T("JZ"), zero), N.nand(T("JC"), carry));
  const jumpN = N.inv(jump);

  // Program counter
  let c = null;
  for (let b = 0; b < 8; b++) {
    N.at("pc", b);
    let inc;
    if (b === 0) { inc = pcn[0]; c = pc[0]; }
    else { inc = N.xor(pc[b], c); if (b < 7) c = N.and(pc[b], c); }
    const d = N.mux(inc, imm[b], jump, jumpN);
    const f = N.flop(d, clk, pc[b]);
    // the flop makes its own inverse; reuse that net under the bus name
    renameNet(N, f.qn, pcn[b]);
  }

  // Pointer register and memory address
  const ptr = N.bus("p", 6), addr = N.bus("ad", 6), addrN = [];
  for (let b = 0; b < 6; b++) {
    N.at("ptr", b);
    N.flop(N.mux(ptr[b], acc[b], tap, tapN), clk, ptr[b]);
    N.mux(imm[b], ptr[b], indirect, directN, addr[b]);
    addrN.push(N.inv(addr[b]));
  }

  // Data memories: the picture (16 rows) and the variables (8 rows), 16 cells to a row.
  N.at("memdec");
  const rowLo = [0, 1, 2, 3].map((i) => N.inv(N.nand(i & 1 ? addr[1] : addrN[1], i & 2 ? addr[2] : addrN[2])));
  const rowHi = [0, 1, 2, 3].map((i) => N.inv(N.nand(i & 1 ? addr[3] : addrN[3], i & 2 ? addr[4] : addrN[4], addrN[5])));
  const rowHiV = [0, 1].map((i) => N.inv(N.nand(i & 1 ? addr[3] : addrN[3], addr[5])));
  const wl = [];
  for (let r = 0; r < 16; r++) wl.push(N.inv(N.nand(rowHi[r >> 2], rowLo[r & 3]), N.net("vw" + r)));
  for (let r = 0; r < 8; r++) wl.push(N.inv(N.nand(rowHiV[r >> 2], rowLo[r & 3]), N.net("xw" + r)));
  // which half of which array: left byte (even address) or right byte
  const half = [];
  for (let k = 0; k < 4; k++) {
    const sN = N.nand(k & 1 ? addr[0] : addrN[0], k & 2 ? addr[5] : addrN[5]);
    half.push({ s: N.inv(sN), wN: N.nand(we, N.inv(sN)) });
  }
  const mkArray = (name, rows, wls, h0) => {
    const A = { name, rows, cols: 16, wl: wls, bl: [], blb: [], w0: [], w1: [], q: [], qn: [] };
    for (let col = 0; col < 16; col++) {
      const b = 7 - (col & 7), h = half[h0 + (col >> 3)];
      N.at(name === "vram" ? "vio" : "xio", b);
      A.bl.push(N.net(`${name}.bl${col}`)); A.blb.push(N.net(`${name}.blb${col}`));
      A.w0.push(N.nor(h.wN, acc[b])); A.w1.push(N.nor(h.wN, accN[b]));
    }
    for (let r = 0; r < rows; r++) for (let k = 0; k < 16; k++) { A.q.push(N.net(`${name}.q${r}.${k}`)); A.qn.push(N.net(`${name}.n${r}.${k}`)); }
    return A;
  };
  N.vram = mkArray("vram", 16, wl.slice(0, 16), 0);
  N.xram = mkArray("xram", 8, wl.slice(16), 2);
  for (let b = 0; b < 8; b++) {
    N.at("vio", b);
    const k = 7 - b;
    const v = N.nand(N.nand(N.vram.bl[k], half[0].s), N.nand(N.vram.bl[k + 8], half[1].s));
    N.at("xio", b);
    const x = N.nand(N.nand(N.xram.bl[k], half[2].s), N.nand(N.xram.bl[k + 8], half[3].s));
    N.gate("NOR", [v, x], memN[b]);
    N.inv(memN[b], mem[b]);
  }

  // Arithmetic: a ripple adder out of nine NAND gates per bit
  const couts = [sub], alu = [];
  for (let b = 0; b < 8; b++) {
    N.at("alu", b);
    const operand = N.mux(imm[b], mem[b], useMem, useMemN);
    const y = N.xor(operand, sub);
    const ci = couts[b];
    const g0 = N.gates.length;
    const n1 = N.nand(acc[b], y), h = N.nand(N.nand(acc[b], n1), N.nand(n1, y));
    const n4 = N.nand(h, ci), s = N.nand(N.nand(h, n4), N.nand(n4, ci), );
    const co = N.nand(n1, n4);
    couts.push(co);
    alu.push({ a: acc[b], y, h, ci, co, s, gates: Array.from({ length: N.gates.length - g0 }, (_, i) => g0 + i) });
  }
  // Result: one of seven sources goes to the accumulator
  for (let b = 0; b < 8; b++) {
    N.at("res", b);
    const r1 = N.nand(N.nand(alu[b].s, selAdd), N.nand(mem[b], selMem), N.nand(imm[b], T("LDI")), N.nand(acc[b], imm[b], T("AND")));
    const xm = N.xor(acc[b], mem[b]);
    const up = b === 7 ? carry : acc[b + 1];
    const parts = [N.nand(xm, T("XRP")), N.nand(up, T("ROR"))];
    if (b < 4) parts.push(N.nand(keys[b], T("IN")));
    const r = N.inv(N.nor(r1, N.nand(...parts)));
    N.at("acc", b);
    alu[b].res = r;
    const f = N.flop(N.mux(acc[b], r, loadA, loadAN), clk, acc[b]);
    renameNet(N, f.qn, accN[b]);
  }
  N.at("acc", 8);
  const cin = N.nand(N.nand(couts[8], selAdd), N.nand(acc[0], T("ROR")));
  N.flop(N.mux(carry, cin, loadC, loadCN), clk, carry);

  // Fold away renamed nets and number everything densely.
  compact(N);
  const m = (x) => (Array.isArray(x) ? x.map(m) : N.map[x]);
  Object.assign(N, {
    clk: m(clk), keys: m(keys), word: m(word), acc: m(acc), pc: m(pc), ptr: m(ptr), addr: m(addr), mem: m(mem), carry: m(carry), we: m(we), zero: m(zero), sub: m(sub), selAdd: m(selAdd),
    couts: m(couts), alu: alu.map((o) => ({ ...o, a: m(o.a), y: m(o.y), h: m(o.h), ci: m(o.ci), co: m(o.co), s: m(o.s), res: m(o.res) })),
  });
  for (const k of ["wl", "bl"]) N.rom[k] = m(N.rom[k]);
  for (const A of [N.vram, N.xram]) for (const k of ["wl", "bl", "blb", "w0", "w1", "q", "qn"]) A[k] = m(A[k]);
  return N;
}

function renameNet(N, from, to) { (N.alias ||= new Map()).set(from, to); }
function compact(N) {
  const res = (x) => { while (N.alias?.has(x)) x = N.alias.get(x); return x; };
  const used = new Set();
  for (const g of N.gates) { g.ins = g.ins.map(res); g.out = res(g.out); g.ins.forEach((i) => used.add(i)); used.add(g.out); }
  for (const A of [N.vram, N.xram]) for (const k of ["wl", "bl", "blb", "w0", "w1", "q", "qn"]) A[k].forEach((x) => used.add(res(x)));
  N.rom.bl.forEach((x) => used.add(x));
  const map = new Int32Array(N.names.length).fill(-1), names = [];
  // nets 0 and 1 are ground and supply
  names.push("GND", "VDD");
  for (const x of [...used].sort((a, b) => a - b)) { map[x] = names.length; names.push(N.names[x]); }
  N.names.forEach((_, i) => { const r = res(i); if (r !== i) map[i] = map[r]; });
  for (const g of N.gates) { g.ins = g.ins.map((x) => map[x]); g.out = map[g.out]; }
  N.init = N.init.map(([x, v]) => [map[res(x)], v]);
  N.names = names; N.map = map; N.alias = null;
}
