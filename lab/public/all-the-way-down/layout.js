// Turns the netlist into geometry: standard cells in rows, three memory arrays, and routed
// channels between them. One layer of metal, so horizontal wires are metal and vertical ones poly.
// All coordinates are in lambda (1.5 micrometres), y points up.

export const WELL = 0, NDIFF = 1, PDIFF = 2, POLY = 3, METAL = 4, CUT = 5;
export const LAMBDA = 1.5;       // micrometres
const H = 64;                    // height of a standard cell
const PITCH = 7;                 // routing track pitch

export const ROWS = 17;          // rows of standard cells
export const SHORT = 2;          // the first rows stop at the picture memory
export const cellWidth = (g) => 10 * g.ins.length + 20;

// Fixed positions of the arrays (x of the first bit line) and the row extents.
export const PLAN = (() => {
  const romX = 350, romEnd = romX + 960 + 20;
  const xX = romEnd + 130, xEnd = xX + 960 + 20;
  const vX = xEnd + 210, vEnd = vX + 960 + 10;
  return { romX, xX, vX, width: vEnd, shortEnd: vX - 200 };
})();
export const rowEnd = (r) => (r <= SHORT ? PLAN.shortEnd : PLAN.width);
const shift = (r) => (r % 2 ? 5 : 0);

// Pins of the arrays: net, x, and the row whose lower edge they sit on.
export function arrayPins(N) {
  const pins = [], P = PLAN;
  N.rom.wl.forEach((n, k) => pins.push({ net: n, x: P.romX - 30 - 10 * k, row: 0 }));
  N.rom.bl.forEach((n, c) => pins.push({ net: n, x: P.romX + 10 * c, row: 0 }));
  for (const [A, x0, row] of [[N.xram, P.xX, 0], [N.vram, P.vX, SHORT]]) {
    const s = shift(row);
    A.wl.forEach((n, r) => pins.push({ net: n, x: x0 + s - 30 - 10 * (A.rows - 1 - r), row }));
    for (let c = 0; c < 16; c++) {
      pins.push({ net: A.bl[c], x: x0 + s + 60 * c, row });
      pins.push({ net: A.w0[c], x: x0 + s + 60 * c + 10, row });
      pins.push({ net: A.w1[c], x: x0 + s + 60 * c + 40, row });
    }
  }
  return pins;
}

class Rects {
  constructor() { this.a = []; this.count = 0; }
  // node is only used by the checks: it tells apart the unnamed nodes inside a cell
  add(layer, x0, y0, x1, y1, net, node = net, gate = -1) { this.a.push({ layer, x0, y0, x1, y1, net, node, gate }); return this.a.length - 1; }
}

export function buildLayout(N, placement) {
  const R = new Rects(), GND = 0, VDD = 1, INNER = N.names.length;
  let inner = 100000;
  const transistors = [];        // {p, gate, s, d (nodes), x0, y0, x1, y1, g}
  const box = (l, x, y, w, h, net, node, g) => R.add(l, x, y, x + w, y + h, net, node, g);
  const cut = (x, y, net, g) => { R.add(CUT, x - 1, y - 1, x + 1, y + 1, net, net, g); };
  const pad = (l, x, y, net, g) => R.add(l, x - 2, y - 2, x + 2, y + 2, net, net, g);
  const fet = (p, gate, s, d, x0, y0, x1, y1, g = -1, along = "x") => transistors.push({ p, gate, s, d, x0, y0, x1, y1, g, along });

  // 1. Pins, feedthroughs and final cell positions
  const nets = Array.from({ length: N.names.length }, () => ({ pins: [] }));
  const AP = arrayPins(N);
  for (const p of AP) nets[p.net].pins.push({ x: p.x, row: p.row, only: p.row + 1 });
  const rowsOf = new Map(), rough = new Map();
  placement.forEach((row, i) => {
    const r = i + 1; let w = 0;
    row.forEach((g) => { w += cellWidth(N.gates[g]); });
    const gap = (rowEnd(r) - w) / (row.length + 1); let x = gap;
    row.forEach((g) => { rough.set(g, x); rowsOf.set(g, r); x += cellWidth(N.gates[g]) + gap; });
  });
  const rowPins = nets.map(() => new Map());   // net -> row -> rough xs
  N.gates.forEach((g) => {
    const r = rowsOf.get(g.id), x = rough.get(g.id);
    const put = (n, dx) => { const m = rowPins[n]; if (!m.has(r)) m.set(r, []); m.get(r).push(x + dx); };
    g.ins.forEach((n, k) => put(n, 10 * (k + 1))); put(g.out, 10 * g.ins.length + 10);
  });
  const EDGE = [];               // nets that go out to bonding pads
  EDGE.push({ net: N.clk, side: -1 }, ...N.keys.map((net) => ({ net, side: 1 })));
  const feeds = placement.map(() => []);
  nets.forEach((o, n) => {
    if (n < 2) return;
    let lo = 1e9, hi = -1; const xs = [];
    for (const p of o.pins) { lo = Math.min(lo, p.only); hi = Math.max(hi, p.only); xs.push(p.x); }
    for (const [r, a] of rowPins[n]) { lo = Math.min(lo, r + 1); hi = Math.max(hi, r); xs.push(...a); }
    if (!xs.length) return;
    xs.sort((a, b) => a - b);
    o.lo = lo; o.hi = hi; const mid = xs[xs.length >> 1];
    for (let r = lo; r < hi; r++) if (!rowPins[n].has(r)) feeds[r - 1].push({ net: n, x: Math.min(mid, rowEnd(r) - 20) });
  });
  const cells = [];
  let feedCount = 0;
  const util = [];
  placement.forEach((row, i) => {
    const r = i + 1, end = rowEnd(r) - 10, s = shift(r);
    const list = row.map((g) => ({ g, w: cellWidth(N.gates[g]), x: rough.get(g) }));
    for (const f of feeds[i]) list.push({ net: f.net, w: 10, x: f.x });
    feedCount += feeds[i].length;
    list.sort((a, b) => a.x + a.w / 2 - b.x - b.w / 2);
    let x = s;
    for (const c of list) { c.x = Math.max(x, Math.round((c.x - s) / 10) * 10 + s); x = c.x + c.w; }
    let lim = Math.floor((end - s) / 10) * 10 + s;
    for (let k = list.length - 1; k >= 0; k--) { const c = list[k]; c.x = Math.min(c.x, lim - c.w); lim = c.x; }
    if (list.length && list[0].x < 0) throw new Error("row " + r + " overflows by " + -list[0].x);
    util.push(list.reduce((a, c) => a + c.w, 0) / end);
    for (const c of list) { c.r = r; cells.push(c); }
  });
  for (const c of cells) {
    if (c.g === undefined) { nets[c.net].pins.push({ x: c.x, row: c.r, feed: 1 }); continue; }
    const g = N.gates[c.g];
    g.ins.forEach((n, k) => nets[n].pins.push({ x: c.x + 10 * (k + 1), row: c.r }));
    nets[g.out].pins.push({ x: c.x + 10 * g.ins.length + 10, row: c.r });
  }

  // 2. Channel routing by the left edge algorithm
  const chan = Array.from({ length: ROWS + 2 }, () => new Map());
  const into = (c, n, x, top) => { const m = chan[c]; if (!m.has(n)) m.set(n, { net: n, x0: 1e9, x1: -1e9, pins: [] }); const t = m.get(n); t.x0 = Math.min(t.x0, x); t.x1 = Math.max(t.x1, x); t.pins.push({ x, top }); };
  const load = new Float64Array(ROWS + 2);
  const single = [];
  nets.forEach((o, n) => {
    if (n < 2 || (o.pins.length < 2 && !EDGE.some((e) => e.net === n))) return;
    if (o.lo > o.hi) { single.push(n); return; }
    const all = o.pins.map((p) => p.x).sort((a, b) => a - b), mid = all[all.length >> 1];
    const byRow = new Map();
    for (const p of o.pins) { const k = p.only ? "m" + p.only : p.row; if (!byRow.has(k)) byRow.set(k, []); byRow.get(k).push(p); }
    for (const [k, ps] of byRow) {
      if (typeof k === "string") { ps.forEach((p) => into(p.only, n, p.x, true)); continue; }
      const up = k >= o.lo && k <= o.hi, down = k + 1 >= o.lo && k + 1 <= o.hi;
      if (up && down) {
        ps.sort((a, b) => Math.abs(a.x - mid) - Math.abs(b.x - mid));
        ps.forEach((p, i) => { if (i === 0) { into(k, n, p.x, false); into(k + 1, n, p.x, true); } else into(load[k] < load[k + 1] ? k : k + 1, n, p.x, load[k] >= load[k + 1]); });
      } else if (up) ps.forEach((p) => into(k, n, p.x, false));
      else ps.forEach((p) => into(k + 1, n, p.x, true));
    }
    for (let c = o.lo; c <= o.hi; c++) { const t = chan[c].get(n); if (t) load[c] += t.x1 - t.x0; }
  });
  for (const n of single) {
    const ps = nets[n].pins, r = ps[0].row, x0 = Math.min(...ps.map((p) => p.x)), x1 = Math.max(...ps.map((p) => p.x));
    const c = load[r] < load[r + 1] ? r : r + 1;
    ps.forEach((p) => into(c, n, p.x, c === r + 1)); load[c] += x1 - x0;
  }
  const BUSL = -44, BUSR = PLAN.width + 24;    // inner faces of the supply buses
  for (const e of EDGE) {
    const o = nets[e.net]; let best = o.lo, bv = 1e9;
    const lo = Math.min(o.lo, o.hi), hi = Math.max(o.lo, o.hi);
    for (let c = Math.max(lo, SHORT + 2); c <= hi; c++) { const t = chan[c].get(e.net); if (!t) continue; const v = e.side > 0 ? -t.x1 : t.x0; if (v < bv) { bv = v; best = c; } }
    e.c = best; const t = chan[best].get(e.net);
    if (e.side > 0) t.x1 = PLAN.width + 12; else t.x0 = -32;
    e.t = t;
  }
  const tracks = chan.map((m) => {
    const L = [...m.values()].sort((a, b) => a.x0 - b.x0), ends = [];
    for (const t of L) {
      let k = ends.findIndex((e) => e + 7 <= t.x0);
      if (k < 0) { k = ends.length; ends.push(0); }
      ends[k] = t.x1; t.k = k;
    }
    return ends.length;
  });

  // 3. Vertical positions, from the top down. y of row 0's lower edge is 0.
  const rowY = [0], chH = tracks.map((n) => (n ? n * PITCH + 11 : 14));
  for (let r = 1; r <= ROWS; r++) rowY[r] = rowY[r - 1] - chH[r] - H;
  const chTop = (c) => rowY[c - 1];
  const bottom = rowY[ROWS] - chH[ROWS + 1];

  // 4. Wires
  const wires = [];
  chan.forEach((m, c) => {
    if (!c) return;
    const top = chTop(c), bot = top - chH[c];
    for (const t of m.values()) {
      const y = t.y = top - 9 - t.k * PITCH;
      wires.push(box(METAL, t.x0 - 2, y - 1.5, t.x1 - t.x0 + 4, 3, t.net));
      const seen = new Set();
      for (const p of t.pins) {
        const key = p.x + (p.top ? 0.5 : 0); if (seen.has(key)) continue; seen.add(key);
        p.top ? box(POLY, p.x - 1, y - 2, 2, top - y + 2, t.net) : box(POLY, p.x - 1, bot, 2, y + 2 - bot, t.net);
        pad(POLY, p.x, y, t.net); pad(METAL, p.x, y, t.net); cut(p.x, y, t.net);
      }
    }
  });

  // 5. Cells
  const gatePos = [], inners = [];   // inners: the unnamed nodes between transistors in series
  for (let r = 1; r <= ROWS; r++) {
    const y = rowY[r], e = rowEnd(r);
    box(WELL, -6, y + 34, e + 6, 34, VDD);
    box(METAL, BUSL, y + H - 6, e - 6 - BUSL, 6, VDD);
    box(METAL, 0, y, r <= SHORT ? PLAN.vX + shift(SHORT) - 12 : BUSR, 6, GND);
  }
  for (const c of cells) {
    const y = rowY[c.r];
    if (c.g === undefined) { box(POLY, c.x - 1, y, 2, H, c.net); continue; }
    const g = N.gates[c.g], n = g.ins.length, id = g.id, X = c.x, nor = g.type === "NOR", xo = X + 10 * n + 10;
    gatePos[id] = { x: X, y, w: c.w, h: H, row: c.r };
    g.ins.forEach((net, k) => box(POLY, X + 10 * (k + 1) - 1, y, 2, H, net, net, id));
    // one strip per polarity: 'series' has a single path, otherwise every other node is the output
    const strip = (p, series) => {
      const y0 = y + (p ? 40 : 14), h = p ? 10 : 8, yc = y0 + h / 2, rail = p ? VDD : GND, L = p ? PDIFF : NDIFF;
      const node = [];
      for (let k = 0; k <= n; k++) {
        if (series) node[k] = k === 0 ? rail : k === n ? g.out : inner++;
        else node[k] = k % 2 ? g.out : rail;
        const net = node[k] >= 100000 ? INNER + node[k] - 100000 : node[k], xc = X + 5 + 10 * k;
        const xa = k === 0 ? xc - 3 : xc - 4, xb = k === n ? xc + 3 : xc + 4;
        R.add(L, xa, y0, xb, y0 + h, net, node[k], id);
        if (net >= INNER) { inners.push({ g: id, k, net, p }); continue; }
        cut(xc, yc, net, id);
        if (net === rail) p ? R.add(METAL, xc - 2, yc - 2, xc + 2, y + H - 6, rail, rail, id) : R.add(METAL, xc - 2, y + 6, xc + 2, yc + 2, rail, rail, id);
        else p ? R.add(METAL, xc - 2, y + 29, xc + 2, yc + 2, net, net, id) : R.add(METAL, xc - 2, yc - 2, xc + 2, y + 33, net, net, id);
      }
      for (let k = 0; k < n; k++) fet(p, g.ins[k], node[k], node[k + 1], X + 10 * (k + 1) - 1, y0, X + 10 * (k + 1) + 1, y0 + h, id);
    };
    strip(0, !nor); strip(1, nor);
    R.add(METAL, X + 13, y + 29, xo + 2, y + 33, g.out, g.out, id);
    box(POLY, xo - 1, y, 2, H, g.out, g.out, id); pad(POLY, xo, y + 31, g.out, id); cut(xo, y + 31, g.out, id);
    // well and substrate ties under the rails
    const xt = X + c.w - 5;
    R.add(NDIFF, xt - 2, y + H - 5, xt + 2, y + H - 1, VDD, VDD, id); cut(xt, y + H - 3, VDD, id);
    R.add(PDIFF, xt - 2, y + 1, xt + 2, y + 5, GND, GND, id); cut(xt, y + 3, GND, id);
  }

  // 6. Arrays
  const TOP = 1056 + rowY[SHORT];
  const lit = [];                // the cells of the picture: x, y, net
  const pullups = (xs, y, xa, xb, netOf) => {
    // weak p transistors that hold the bit lines up; their gate line is tied to ground on the left
    box(WELL, xa - 4, y - 6, xb - xa + 8, 40, VDD);
    box(POLY, xa - 20, y + 8, xb - xa + 20, 4, GND); pad(METAL, xa - 18, y + 10, GND); pad(POLY, xa - 18, y + 10, GND); cut(xa - 18, y + 10, GND);
    xs.forEach(([x, dx], i) => {
      const net = netOf(i), xc = x + dx;
      R.add(PDIFF, xc - 2, y - 1, xc + 2, y + 8, net); R.add(PDIFF, xc - 2, y + 12, xc + 2, y + 20, VDD);
      fet(1, GND, VDD, net, xc - 2, y + 8, xc + 2, y + 12, -1, "y");
      cut(xc, y + 1, net); cut(xc, y + 18, VDD);
      R.add(METAL, xc - 2, y + 16, xc + 2, y + 24, VDD);
      if (dx) { R.add(METAL, Math.min(x, xc) - 2, y - 1, Math.max(x, xc) + 2, y + 3, net); pad(POLY, x, y + 1, net); cut(x, y + 1, net); }
      else R.add(METAL, xc - 2, y - 1, xc + 2, y + 3, net);
    });
    R.add(METAL, xa, y + 24, xb, y + 30, VDD);
  };
  const ram = (A, x0, y0, picture) => {
    const W = 960, base = y0 + 28, xr = x0 + W;
    R.add(METAL, x0 - 20, y0, x0 + W - 6, y0 + 6, GND);                      // ground along the bottom
    R.add(METAL, x0 - 20, y0, x0 - 12, base + A.rows * 60 + 16, GND);        // and up the left side
    R.add(METAL, xr + 2, base + 50, xr + 10, base + A.rows * 60 + 34, VDD);  // supply on the right
    for (let r = 0; r < A.rows; r++) {
      const k = A.rows - 1 - r, y = base + 60 * k, w = A.wl[r], xw = x0 - 30 - 10 * k;
      R.add(METAL, x0 - 8, y + 1.5, x0 + W - 15, y + 4.5, w);
      pad(METAL, x0 - 6, y + 3, w); pad(POLY, x0 - 6, y + 3, w); cut(x0 - 6, y + 3, w);
      R.add(POLY, xw - 1, y + 2, x0 - 6, y + 4, w); R.add(POLY, xw - 1, y0, xw + 1, y + 4, w);
      R.add(METAL, x0 - 20, y + 10, x0 + W - 20, y + 14, GND);
      R.add(METAL, x0 + 20, y + 54, xr + 10, y + 57, VDD);
      R.add(WELL, x0 + 4, y + 43, xr + 2, y + 53, VDD);
      for (let c = 0; c < 16; c++) {
        const x = x0 + 60 * c, q = A.q[r * 16 + c], n = A.qn[r * 16 + c], bl = A.bl[c], blb = A.blb[c];
        // bit line, contact, word line gate, Q, gate, ground, gate, QN, word line gate, contact, bit line
        const nd = [[3, 8, bl], [10, 19, q], [21, 29, GND], [31, 40, n], [42, 47, blb]];
        for (const [a, b, net] of nd) R.add(NDIFF, x + a, y + 20, x + b, y + 26, net);
        const cx = [5, 13, 25, 37, 45], cn = [bl, q, GND, n, blb];
        cx.forEach((a, i) => cut(x + a, y + 23, cn[i]));
        const gx = [9, 20, 30, 41], gn = [w, n, q, w];
        gx.forEach((a, i) => fet(0, gn[i], cn[i], cn[i + 1], x + a - 1, y + 20, x + a + 1, y + 26));
        for (const a of [9, 41]) { R.add(POLY, x + a - 1, y + 1, x + a + 1, y + 28, w); pad(POLY, x + a, y + 3, w); pad(METAL, x + a, y + 3, w); cut(x + a, y + 3, w); }
        R.add(POLY, x + 19, y + 18, x + 21, y + 53, n); R.add(POLY, x + 29, y + 18, x + 31, y + 53, q);
        for (const [a, b, net] of [[11, 19, q], [21, 29, VDD], [31, 39, n]]) R.add(PDIFF, x + a, y + 45, x + b, y + 51, net);
        cut(x + 13, y + 48, q); cut(x + 25, y + 48, VDD); cut(x + 37, y + 48, n);
        fet(1, n, q, VDD, x + 19, y + 45, x + 21, y + 51); fet(1, q, VDD, n, x + 29, y + 45, x + 31, y + 51);
        R.add(METAL, x + 11, y + 21, x + 15, y + 50, q); R.add(METAL, x + 11, y + 30, x + 32, y + 34, q); pad(POLY, x + 30, y + 32, q); cut(x + 30, y + 32, q);
        R.add(METAL, x + 35, y + 21, x + 39, y + 50, n); R.add(METAL, x + 18, y + 37, x + 39, y + 41, n); pad(POLY, x + 20, y + 39, n); cut(x + 20, y + 39, n);
        R.add(METAL, x + 23, y + 14, x + 27, y + 25, GND); R.add(METAL, x + 23, y + 46, x + 27, y + 54, VDD);
        R.add(METAL, x - 2, y + 21, x + 7, y + 25, bl); pad(POLY, x, y + 23, bl); cut(x, y + 23, bl);
        R.add(METAL, x + 43, y + 21, x + 52, y + 25, blb); pad(POLY, x + 50, y + 23, blb); cut(x + 50, y + 23, blb);
        if (picture) lit.push({ x: x - 5, y: y, w: 60, h: 60, net: q });
      }
    }
    const yt = base + A.rows * 60 + 6;
    for (let c = 0; c < 16; c++) {
      const x = x0 + 60 * c, bl = A.bl[c], blb = A.blb[c], w0 = A.w0[c], w1 = A.w1[c];
      R.add(POLY, x - 1, y0, x + 1, yt + 3, bl); R.add(POLY, x + 49, y0 + 14, x + 51, yt + 3, blb);
      // write transistors: pull one of the two bit lines down
      for (const [xc, xg, xs, bn, wn, xb] of [[5, 10, 15, bl, w0, 0], [45, 40, 35, blb, w1, 50]]) {
        const s = Math.sign(xg - xc);
        R.add(NDIFF, Math.min(xc - 2 * s, xg - s), y0 + 12, Math.max(xc - 2 * s, xg - s), y0 + 20, bn);
        R.add(NDIFF, Math.min(xs + 3 * s, xg + s), y0 + 12, Math.max(xs + 3 * s, xg + s), y0 + 20, GND);
        fet(0, wn, bn, GND, x + xg - 1, y0 + 12, x + xg + 1, y0 + 20);
        R.a[R.a.length - 1].x0 += x; R.a[R.a.length - 1].x1 += x; R.a[R.a.length - 2].x0 += x; R.a[R.a.length - 2].x1 += x;
        R.add(POLY, x + xg - 1, y0, x + xg + 1, y0 + 22, wn);
        cut(x + xc, y0 + 16, bn); cut(x + xs, y0 + 16, GND);
        R.add(METAL, Math.min(x + xb, x + xc) - 2, y0 + 14, Math.max(x + xb, x + xc) + 2, y0 + 18, bn); pad(POLY, x + xb, y0 + 16, bn); cut(x + xb, y0 + 16, bn);
        R.add(METAL, x + xs - 2, y0 + 6, x + xs + 2, y0 + 18, GND);
      }
    }
    const xs = [], nn = [];
    for (let c = 0; c < 16; c++) { xs.push([x0 + 60 * c, 5]); nn.push(A.bl[c]); xs.push([x0 + 60 * c + 50, -5]); nn.push(A.blb[c]); }
    pullups(xs, yt, x0, xr + 10, (i) => nn[i]);
    R.add(METAL, x0 - 20, yt + 8, x0 - 12, yt + 12, GND);
    return { x0: x0 - 6, y0: base, x1: x0 + W - 6, y1: base + A.rows * 60, top: yt + 30, vdd: xr + 6 };
  };
  const rom = (A, x0, y0) => {
    const W = A.cols * 10, base = y0 + 22, ytop = base + 320;
    R.add(METAL, x0 - 20, y0, x0 + W, y0 + 6, GND);
    R.add(METAL, x0 - 20, y0, x0 - 12, ytop + 24, GND);
    for (let r = 0; r <= 32; r += 2) { // ground strips, one for every two rows
      const y = base + r * 10;
      R.add(NDIFF, x0 - 18, y, x0 + W - 6, y + 4, GND); cut(x0 - 16, y + 2, GND);
    }
    for (let r = 0; r < 32; r++) {
      const y = base + (r >> 1) * 20 + (r & 1 ? 16 : 6), xw = x0 - 30 - 10 * r, w = A.wl[r];
      R.add(POLY, xw - 1, y, x0 + W - 4, y + 2, w); R.add(POLY, xw - 1, y0, xw + 1, y + 2, w);
    }
    for (let c = 0; c < A.cols; c++) {
      const x = x0 + 10 * c, bl = A.bl[c];
      R.add(METAL, x - 1.5, y0 + 10, x + 1.5, ytop + 13, bl);
      pad(METAL, x, y0 + 12, bl); pad(POLY, x, y0 + 12, bl); cut(x, y0 + 12, bl); R.add(POLY, x - 1, y0, x + 1, y0 + 14, bl);
      for (let r = 0; r < 32; r += 2) {
        const y = base + r * 10, a = A.has[r * A.cols + c], b = A.has[(r + 1) * A.cols + c];
        if (!a && !b) continue;
        if (a) { R.add(NDIFF, x - 2, y + 4, x + 2, y + 6, GND); fet(0, A.wl[r], GND, bl, x - 2, y + 6, x + 2, y + 8, -1, "y"); }
        if (b) { R.add(NDIFF, x - 2, y + 18, x + 2, y + 20, GND); fet(0, A.wl[r + 1], bl, GND, x - 2, y + 16, x + 2, y + 18, -1, "y"); }
        R.add(NDIFF, x - 2, a ? y + 8 : y + 10, x + 2, b ? y + 16 : y + 14, bl);
        pad(METAL, x, y + 12, bl); cut(x, y + 12, bl);
      }
    }
    pullups(Array.from({ length: A.cols }, (_, c) => [x0 + 10 * c, 0]), ytop + 10, x0 - 4, x0 + W, (i) => A.bl[i]);
    return { x0: x0 - 5, y0: base, x1: x0 + W - 5, y1: ytop, top: ytop + 40, vdd: x0 + W / 2 };
  };
  const B = {};
  B.rom = rom(N.rom, PLAN.romX, 0);
  B.xram = ram(N.xram, PLAN.xX, 0, false);
  B.vram = ram(N.vram, PLAN.vX + shift(SHORT), rowY[SHORT], true);
  // ground: the bottom line of row 0 runs right to the picture memory, whose own line runs on to the bus
  const vg = PLAN.vX + shift(SHORT) - 20;
  R.add(METAL, PLAN.romX - 20, 0, vg + 8, 6, GND);
  R.add(METAL, vg, rowY[SHORT], BUSR + 24, rowY[SHORT] + 6, GND);
  R.add(METAL, BUSR, rowY[ROWS] - 10, BUSR + 24, rowY[SHORT] + 6, GND);
  // supply: left bus, joined across the top
  const top = Math.max(B.rom.top, B.xram.top, B.vram.top) + 26;
  R.add(METAL, BUSL - 24, rowY[ROWS] + H - 6, BUSL, top, VDD);
  R.add(METAL, BUSL - 24, top - 20, B.vram.vdd + 4, top, VDD);
  R.add(METAL, B.vram.vdd - 4, B.vram.top - 30, B.vram.vdd + 4, top, VDD);
  R.add(METAL, B.xram.vdd - 4, B.xram.top - 30, B.xram.vdd + 4, top, VDD);
  for (const f of [0.1, 0.9]) { const x = B.rom.x0 + (B.rom.x1 - B.rom.x0) * f; R.add(METAL, x - 6, B.rom.top - 6, x + 6, top, VDD); }

  // 7. Bonding pads
  const pads = [], P = 84;
  const bond = (x, y, net, name) => { R.add(METAL, x - P / 2, y - P / 2, x + P / 2, y + P / 2, net); pads.push({ x, y, net, name }); };
  const PL = BUSL - 24 - 110, PR = BUSR + 24 + 130;
  EDGE.filter((e) => e.side > 0).sort((a, b) => b.t.y - a.t.y).forEach((e, i) => {
    const y = e.t.y, xa = PLAN.width + 12, xb = BUSR + 32, xv = BUSR + 44 + 9 * i, py = rowY[SHORT] - 260 - i * 330;
    pad(METAL, xa, y, e.net); pad(POLY, xa, y, e.net); cut(xa, y, e.net);
    R.add(POLY, xa - 1, y - 1, xb + 1, y + 1, e.net);
    pad(METAL, xb, y, e.net); pad(POLY, xb, y, e.net); cut(xb, y, e.net);
    R.add(METAL, xb - 2, y - 1.5, xv + 2, y + 1.5, e.net);
    pad(METAL, xv, y, e.net); pad(POLY, xv, y, e.net); cut(xv, y, e.net);
    R.add(POLY, xv - 1, Math.min(y, py) - 1, xv + 1, Math.max(y, py) + 1, e.net);
    pad(METAL, xv, py, e.net); pad(POLY, xv, py, e.net); cut(xv, py, e.net);
    R.add(METAL, xv - 2, py - 1.5, PR, py + 1.5, e.net);
    bond(PR, py, e.net, "KEY " + (N.keys.indexOf(e.net) + 1));
  });
  {
    const e = EDGE[0], y = e.t.y, xa = -32, xb = BUSL - 32;
    pad(METAL, xa, y, e.net); pad(POLY, xa, y, e.net); cut(xa, y, e.net);
    R.add(POLY, xb - 1, y - 1, xa + 1, y + 1, e.net);
    pad(METAL, xb, y, e.net); pad(POLY, xb, y, e.net); cut(xb, y, e.net);
    R.add(METAL, PL, y - 1.5, xb + 2, y + 1.5, e.net); bond(PL, y, e.net, "CLOCK");
    for (const py of [top - 60, y + 460, y - 460]) if (py > bottom + 40 && py < top) { R.add(METAL, PL, py - 14, BUSL - 20, py + 14, VDD); bond(PL, py, VDD, "5 V"); }
  }
  for (const py of [bottom + 90, bottom + 420]) { R.add(METAL, BUSR + 10, py - 14, PR, py + 14, GND); bond(PR, py, GND, "0 V"); }

  // 8. The name, written in metal in the free corner above the program memory
  const font = { G: "01110 10001 10000 10111 10001 10001 01110", U: "10001 10001 10001 10001 10001 10001 01110", P: "11110 10001 10001 11110 10000 10000 10000", Y: "10001 10001 01010 00100 00100 00100 00100", 8: "01110 10001 10001 01110 10001 10001 01110", " ": "00000 00000 00000 00000 00000 00000 00000" };
  const s = 14, tx = B.rom.x0 + 150, ty = B.rom.top + (top - B.rom.top - 20) / 2 - 3.5 * s;
  const mark = { x0: tx, y0: ty, x1: tx, y1: ty + 7 * s };
  [..."GUPPY 8"].forEach((ch, i) => font[ch].split(" ").forEach((row, j) => {
    let a = -1;
    for (let k = 0; k <= 5; k++) { const on = row[k] === "1"; if (on && a < 0) a = k; if (!on && a >= 0) { const x = tx + (i * 6 + a) * s, y = ty + (6 - j) * s; R.add(METAL, x, y, x + (k - a) * s, y + s, VDD, 90000 + i); a = -1; } }
    mark.x1 = Math.max(mark.x1, tx + (i * 6 + 5) * s);
  }));

  const M = 40;
  const die = { x0: PL - P / 2 - M, x1: PR + P / 2 + M, y0: bottom - M - 10, y1: top + M };
  // block outlines for labels: average position of the gates of each block
  return { inners, rects: R.a, transistors, gatePos, lit, die, pads, B, rowY, chH, tracks, feedCount, util, mark, top, bottom, placement };
}
