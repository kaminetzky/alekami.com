// Event driven simulation of the netlist. Every gate takes one tick to answer.
// The memories are simulated at the level of cells, word lines and bit lines.

export const CLOCK = 100;        // ticks in one clock period
export const HIGH = 60;          // the clock is high for this many of them

// kinds of element in the fan-out table
const GATE = 0, ROMBL = 1, RAM = 2;

export class Sim {
  constructor(N) {
    this.N = N;
    const n = this.n = N.names.length;
    this.v = new Uint8Array(n); this.v[1] = 1;
    const G = N.gates.length;
    this.gn = new Uint8Array(G); this.gi = new Uint16Array(G * 4); this.go = new Uint16Array(G); this.gt = new Uint8Array(G);
    const fan = Array.from({ length: n }, () => []);
    N.gates.forEach((g, i) => {
      this.gn[i] = g.ins.length; this.go[i] = g.out; this.gt[i] = g.type === "NOR" ? 1 : 0;
      g.ins.forEach((x, k) => { this.gi[i * 4 + k] = x; fan[x].push(i); });
    });
    // extra elements after the gates: rom columns, then memory columns
    this.G = G; this.el = [];
    const R = N.rom;
    for (let c = 0; c < R.cols; c++) {
      const e = G + this.el.length, rows = [];
      for (let r = 0; r < R.rows; r++) if (R.has[r * R.cols + c]) { rows.push(R.wl[r]); fan[R.wl[r]].push(e); }
      this.el.push({ k: ROMBL, out: R.bl[c], rows: Uint16Array.from(rows) });
    }
    for (const A of [N.vram, N.xram]) for (let c = 0; c < 16; c++) {
      const e = G + this.el.length;
      A.wl.forEach((w) => fan[w].push(e));
      const q = A.wl.map((_, r) => A.q[r * 16 + c]), qn = A.wl.map((_, r) => A.qn[r * 16 + c]);
      fan[A.w0[c]].push(e); fan[A.w1[c]].push(e); q.forEach((x) => fan[x].push(e));
      this.el.push({ k: RAM, bl: A.bl[c], blb: A.blb[c], w0: A.w0[c], w1: A.w1[c], wl: Uint16Array.from(A.wl), q: Uint16Array.from(q), qn: Uint16Array.from(qn) });
    }
    const start = this.fs = new Uint32Array(n + 1);
    for (let i = 0; i < n; i++) start[i + 1] = start[i] + fan[i].length;
    this.fl = new Uint16Array(start[n]);
    for (let i = 0; i < n; i++) this.fl.set(fan[i], start[i]);
    this.mark = new Uint32Array(G + this.el.length); this.stamp = 0;
    this.cur = new Uint16Array(n * 2); this.nxt = new Uint16Array(n * 2); this.nc = 0;
    this.t = 0; this.keys = 0; this.log = null;
    // power up
    for (const [x, b] of N.init) this.v[x] = b;
    for (const A of [N.vram, N.xram]) for (const x of A.qn) this.v[x] = 1;
    const all = [];
    for (let i = 0; i < G + this.el.length; i++) all.push(i);
    this.evalList(all, all.length);
    for (let i = 0; i < 400 && this.nc; i++) this.tick();
    for (const A of [N.vram, N.xram]) { A.q.forEach((x) => (this.v[x] = 0)); A.qn.forEach((x) => (this.v[x] = 1)); }
    this.evalList(all, all.length);
    for (let i = 0; i < 400 && this.nc; i++) this.tick();
    if (this.nc) throw new Error("did not settle");
    this.t = 0;
  }
  toggle(x) { this.nxt[this.nc++] = x; }
  evalOne(e) {
    const v = this.v;
    if (e < this.G) {
      const o = e * 4, n = this.gn[e], gi = this.gi;
      let y;
      if (this.gt[e]) { y = 1; for (let k = 0; k < n; k++) if (v[gi[o + k]]) { y = 0; break; } }
      else { y = 0; for (let k = 0; k < n; k++) if (!v[gi[o + k]]) { y = 1; break; } }
      if (y !== v[this.go[e]]) this.toggle(this.go[e]);
      return;
    }
    const E = this.el[e - this.G];
    if (E.k === ROMBL) {
      let y = 1; const r = E.rows;
      for (let i = 0; i < r.length; i++) if (v[r[i]]) { y = 0; break; }
      if (y !== v[E.out]) this.toggle(E.out);
      return;
    }
    const w0 = v[E.w0], w1 = v[E.w1]; let bl = w0 ? 0 : 1, blb = w1 ? 0 : 1;
    for (let r = 0; r < E.wl.length; r++) if (v[E.wl[r]]) {
      const q = v[E.q[r]];
      if (w0 && !w1 && q) { this.toggle(E.q[r]); this.toggle(E.qn[r]); }
      else if (w1 && !w0 && !q) { this.toggle(E.q[r]); this.toggle(E.qn[r]); }
      if (q) blb = 0; else bl = 0;
    }
    if (bl !== v[E.bl]) this.toggle(E.bl);
    if (blb !== v[E.blb]) this.toggle(E.blb);
  }
  evalList(list, n) { for (let i = 0; i < n; i++) this.evalOne(list[i]); }
  // advance one tick: apply the pending changes, then evaluate everything they reach
  tick() {
    this.t++;
    const n = this.nc, a = this.nxt; this.nxt = this.cur; this.cur = a; this.nc = 0;
    if (!n) return;
    const v = this.v, L = this.log, fs = this.fs, fl = this.fl, m = this.mark, s = ++this.stamp;
    for (let i = 0; i < n; i++) v[a[i]] ^= 1;
    if (L) L.push(a, n, this.t);
    for (let i = 0; i < n; i++) for (let j = fs[a[i]], e = fs[a[i] + 1]; j < e; j++) { const g = fl[j]; if (m[g] !== s) { m[g] = s; this.evalOne(g); } }
  }
  // one full clock period; the clock rises on its first tick
  clock() {
    const N = this.N, end = this.t + CLOCK; let settle = 0;
    for (let b = 0; b < 4; b++) if (this.v[N.keys[b]] !== ((this.keys >> b) & 1)) this.toggle(N.keys[b]);
    this.toggle(N.clk);
    const t0 = this.t;
    while (this.t < t0 + HIGH) { if (this.nc) { this.tick(); settle = this.t - t0; } else this.t = t0 + HIGH; }
    this.settleHigh = settle;
    this.toggle(N.clk);
    while (this.t < end) { if (this.nc) { this.tick(); this.settleLow = this.t - t0; } else this.t = end; }
    if (this.nc) throw new Error("clock too fast");
  }
  read(bus) { let x = 0; for (let i = 0; i < bus.length; i++) x |= this.v[bus[i]] << i; return x; }
  byte(addr) {
    const A = addr < 32 ? this.N.vram : this.N.xram, r = (addr & 31) >> 1, h = (addr & 1) * 8;
    let x = 0; for (let k = 0; k < 8; k++) x = (x << 1) | this.v[A.q[r * 16 + h + k]]; return x;
  }
}

// A growing record of net changes. Since every entry is a flip, it plays both ways.
export class Log {
  constructor(cap = 1 << 18) { this.t = new Uint32Array(cap); this.n = new Uint16Array(cap); this.len = 0; }
  push(a, n, t) {
    if (this.len + n > this.t.length) {
      const T = new Uint32Array(this.t.length * 2), M = new Uint16Array(this.t.length * 2);
      T.set(this.t); M.set(this.n); this.t = T; this.n = M;
    }
    for (let i = 0; i < n; i++) { this.t[this.len] = t; this.n[this.len++] = a[i]; }
  }
  clear() { this.len = 0; }
}
