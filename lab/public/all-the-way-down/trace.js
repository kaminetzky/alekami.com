// The route of one key press. Starting at the gate that is followed, this walks back through the recorded
// flips: which input made that output change, what had made that input change, and so on, through adder,
// registers and memory, until it stands on the pad of the key. Forward it does the same, down to the first
// dot of the picture that changes because of it. The result is one line through the real wires of the chip.
import { find } from "./story.js";

export class Tracer {
  constructor(N, L) {
    this.N = N; this.L = L; const n = N.names.length;
    this.drv = new Map(); N.gates.forEach((g) => this.drv.set(g.out, { g }));
    N.rom.bl.forEach((b, c) => { const rows = []; for (let r = 0; r < 32; r++) if (N.rom.has[r * 96 + c]) rows.push(N.rom.wl[r]); this.drv.set(b, { rows }); });
    this.cells = new Map();
    for (const A of [N.vram, N.xram]) for (let c = 0; c < 16; c++) {
      this.drv.set(A.bl[c], { A, c }); this.drv.set(A.blb[c], { A, c });
      for (let r = 0; r < A.rows; r++) { const o = { A, c, r }; this.drv.set(A.q[r * 16 + c], o); this.drv.set(A.qn[r * 16 + c], o); }
    }
    this.pic = new Set(N.vram.q);
    this.rects = Array.from({ length: n }, () => []); for (const r of L.rects) if (r.net > 1 && r.net < n) this.rects[r.net].push(r);
    this.fets = Array.from({ length: n }, () => []); for (const t of L.transistors) if (t.gate > 1 && t.gate < n) this.fets[t.gate].push(t);
  }
  // all flips sorted by net
  index(S) {
    const n = this.N.names.length, G = S.log, st = new Uint32Array(n + 1); for (let i = 0; i < G.len; i++) st[G.n[i] + 1]++;
    for (let i = 0; i < n; i++) st[i + 1] += st[i];
    const at = st.slice(), ix = new Uint32Array(G.len); for (let i = 0; i < G.len; i++) ix[at[G.n[i]]++] = i;
    return { st, ix };
  }
  // the last flip of a net before time t, as [log index, value after it]; -1 when it has not moved since the press
  last(S, I, net, t) {
    const { st, ix } = I, T = S.log.t; let a = st[net], b = st[net + 1]; const s = a;
    while (a < b) { const m = (a + b) >> 1; if (T[ix[m]] < t) a = m + 1; else b = m; }
    this.lv = S.snap[net] ^ ((a - s) & 1); return a > s ? ix[a - 1] : -1;
  }
  causes(S, I, i, out) {
    const net = S.log.n[i], t = S.log.t[i], d = this.drv.get(net); out.length = 0; if (!d) return out;
    const v = this.last(S, I, net, t + 1) >= 0 ? this.lv : 0, put = (n, want) => { const j = this.last(S, I, n, t); if (j >= 0 && (want < 0 || this.lv === want)) out.push(j); };
    if (d.g) { const nor = d.g.type === "NOR"; for (const n of d.g.ins) put(n, nor ? (v ? 0 : 1) : v ? 0 : 1); }
    else if (d.rows) { for (const w of d.rows) put(w, v ? 0 : 1); if (v && out.length > 1) { let m = out[0]; for (const j of out) m = Math.max(m, j); out.length = 0; out.push(m); } }
    else {
      const { A, c } = d; const row = d.r !== undefined ? d.r : A.wl.findIndex((w) => (this.last(S, I, w, t), this.lv));
      if (row < 0) return out; put(A.wl[row], 1);
      if (d.r === undefined) { put(A.q[row * 16 + c], -1); } else { put(A.w0[c], 1); put(A.w1[c], 1); }
    }
    return out;
  }
  // fewest steps from any of the flips in `from` back to the flip `goal`
  back(S, I, from, goal) {
    const P = new Int32Array(S.log.len).fill(-2), Q = new Int32Array(S.log.len), o = []; let h = 0, e = 0;
    for (const i of from) if (P[i] === -2) { P[i] = -1; Q[e++] = i; }
    while (h < e) { const i = Q[h++]; if (goal(i)) { const r = []; for (let j = i; j >= 0; j = P[j]) r.push(j); return r; } for (const j of this.causes(S, I, i, o)) if (P[j] === -2) { P[j] = i; Q[e++] = j; } }
    return null;
  }
  trace(S) {
    const I = this.index(S), G = S.log, N = this.N, g = N.gates[S.gate], ev = this.last(S, I, g.out, S.tGate + 1), late = this.last(S, I, g.ins[S.late], S.tGate);
    const key = N.keys[S.key], A = this.back(S, I, [late], (i) => G.n[i] === key) || [late];
    const to = []; for (let i = ev + 1; i < G.len; i++) if (this.pic.has(G.n[i])) to.push(i);
    const B = this.back(S, I, to, (i) => i === ev) || [ev];
    S.route = this.lay([...A, ...B].map((i) => ({ net: G.n[i], t: G.t[i] })), S, A.length);
    S.route.dot = G.n[B[B.length - 1]]; return S.route;
  }
  // ------------------------------------------------ from nets to a line through their wires
  pin(net, to) { // where a net enters the thing it drives
    const d = this.drv.get(to), L = this.L;
    if (d && d.g) { const p = L.gatePos[d.g.id], k = d.g.ins.indexOf(net); if (k >= 0) return [p.x + 10 * (k + 1), p.y + 31]; }
    const f = this.fets[net].find((t) => t.s === to || t.d === to) || this.fets[to].find((t) => t.s === net || t.d === net) || (d && d.A && d.r !== undefined && this.fets[d.A.wl[d.r]].find((t) => t.s === net || t.d === net)) || this.fets[net][0];
    return f ? [(f.x0 + f.x1) / 2, (f.y0 + f.y1) / 2] : null;
  }
  source(net, from) {
    const d = this.drv.get(net), L = this.L; if (d && d.g) { const p = L.gatePos[d.g.id]; return [p.x + 10 * d.g.ins.length + 10, p.y + 31]; }
    const pad = L.pads.find((p) => p.net === net); if (pad) return [pad.x, pad.y]; return from;
  }
  wire(net, a, b) { // the shortest way from a to b along the rectangles of a net
    const R = this.rects[net], n = R.length; if (!n) return [a, b];
    const near = (p) => { let m = 0, bd = 1e18; for (let i = 0; i < n; i++) { const r = R[i], dx = Math.max(r.x0 - p[0], 0, p[0] - r.x1), dy = Math.max(r.y0 - p[1], 0, p[1] - r.y1), d = dx * dx + dy * dy; if (d < bd) { bd = d; m = i; } } return m; };
    const s = near(a), e = near(b), D = new Float64Array(n).fill(1e18), P = new Int32Array(n).fill(-1), done = new Uint8Array(n), X = new Array(n); D[s] = 0; X[s] = a;
    for (;;) {
      let i = -1; for (let j = 0; j < n; j++) if (!done[j] && D[j] < 1e18 && (i < 0 || D[j] < D[i])) i = j; if (i < 0 || i === e) break; done[i] = 1; const r = R[i];
      for (let j = 0; j < n; j++) if (!done[j]) { const q = R[j], x0 = Math.max(r.x0, q.x0), x1 = Math.min(r.x1, q.x1), y0 = Math.max(r.y0, q.y0), y1 = Math.min(r.y1, q.y1); if (x1 < x0 || y1 < y0) continue; const p = [(x0 + x1) / 2, (y0 + y1) / 2], d = D[i] + Math.abs(p[0] - X[i][0]) + Math.abs(p[1] - X[i][1]) + 0.1; if (d < D[j]) { D[j] = d; P[j] = i; X[j] = p; } }
    }
    const w = [b]; if (D[e] < 1e18) for (let i = e; i >= 0; i = P[i]) w.push(X[i]); else w.push(a); return w.reverse();
  }
  lay(steps, S, split) {
    const x = [], y = [], s = [], mark = []; let len = 0, at = null;
    const add = (p) => { const n = x.length; if (n) { const d = Math.abs(p[0] - x[n - 1]) + Math.abs(p[1] - y[n - 1]); if (d < 0.6) return; if (Math.abs(p[0] - x[n - 1]) > 0.6 && Math.abs(p[1] - y[n - 1]) > 0.6) { const u = Math.abs(p[0] - x[n - 1]) > Math.abs(p[1] - y[n - 1]) ? [p[0], y[n - 1]] : [x[n - 1], p[1]]; len += Math.abs(u[0] - x[n - 1]) + Math.abs(u[1] - y[n - 1]); x.push(u[0]); y.push(u[1]); s.push(len); len += Math.abs(p[0] - u[0]) + Math.abs(p[1] - u[1]); } else len += d; } x.push(p[0]); y.push(p[1]); s.push(len); };
    steps.forEach((q, i) => {
      const a = this.source(q.net, at) || at, next = steps[i + 1], b = next ? this.pin(q.net, next.net) : this.pic.has(q.net) ? (() => { const c = this.L.lit.find((c) => c.net === q.net); return [c.x + 30, c.y + 30]; })() : null;
      if (i === split) mark.gate = len; if (at) add(a); mark.push({ s: len, t: q.t, net: q.net });
      if (b) { for (const p of this.wire(q.net, a, b)) add(p); at = b; }
    });
    return { x: Float32Array.from(x), y: Float32Array.from(y), s: Float32Array.from(s), len, marks: mark, sGate: mark[split] ? mark[split].s : len, gates: steps.length - 1, split };
  }
}
