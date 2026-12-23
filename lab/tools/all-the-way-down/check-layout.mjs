// Reads the drawn rectangles back into a circuit and compares it with the netlist (layout versus schematic),
// checks spacing rules, and then runs the extracted transistors as switches against the gate simulation.
import { buildCPU } from "../../public/all-the-way-down/cpu.js";
import { Sim } from "../../public/all-the-way-down/sim.js";
import { PLACEMENT } from "../../public/all-the-way-down/placement.js";
import { buildLayout, WELL, NDIFF, PDIFF, POLY, METAL, CUT } from "../../public/all-the-way-down/layout.js";

const N = buildCPU(), t0 = performance.now(), L = buildLayout(N, PLACEMENT);
const by = [0, 0, 0, 0, 0, 0]; L.rects.forEach((r) => by[r.layer]++);
console.log("rects", L.rects.length, by.join(" "), "transistors", L.transistors.length, "ms", (performance.now() - t0) | 0);
console.log("die", L.die, "feeds", L.feedCount, "tracks", L.tracks.join(" "), "util", L.util.map((u) => u.toFixed(2)).join(" "));

// spatial hash
const S = 40, grid = new Map(), key = (l, i, j) => l * 1e8 + (i + 2000) * 10000 + (j + 2000);
L.rects.forEach((r, i) => { if (r.layer === WELL) return; for (let a = Math.floor(r.x0 / S); a <= Math.floor(r.x1 / S); a++) for (let b = Math.floor(r.y0 / S); b <= Math.floor(r.y1 / S); b++) { const k = key(r.layer, a, b); let g = grid.get(k); if (!g) grid.set(k, (g = [])); g.push(i); } });
const near = (l, r, m, f) => { const seen = new Set(); for (let a = Math.floor((r.x0 - m) / S); a <= Math.floor((r.x1 + m) / S); a++) for (let b = Math.floor((r.y0 - m) / S); b <= Math.floor((r.y1 + m) / S); b++) for (const j of grid.get(key(l, a, b)) || []) if (!seen.has(j)) { seen.add(j); f(L.rects[j], j); } };
const touch = (a, b) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1 && !((a.x0 === b.x1 || a.x1 === b.x0) && (a.y0 === b.y1 || a.y1 === b.y0));
const over = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
let pairs = 0; const nm = (r) => `${"well ndiff pdiff poly metal cut".split(" ")[r.layer]} ${N.names[r.node] ?? r.node} [${r.x0} ${r.y0} ${r.x1} ${r.y1}]`;
const up = new Int32Array(L.rects.length).map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
L.rects.forEach((r, i) => {
  if (r.layer === WELL) return;
  if (r.layer === CUT) { let n = 0, m = 0; for (const l of [NDIFF, PDIFF, POLY, METAL]) near(l, r, 0, (q, j) => { if (over(r, q)) { if (q.node !== r.node && pairs++ < 8) console.log("CONTACT", nm(r), nm(q)); up[find(i)] = find(j); l === METAL ? m++ : n++; } }); if (!n || !m) console.log("contact to nothing", r); }
  else near(r.layer, r, 0, (q, j) => { if (j < i && touch(r, q)) { if (q.node !== r.node && pairs++ < 8) console.log("TOUCH", nm(r), nm(q)); up[find(i)] = find(j); } });
});
// every drawn island must carry one node, and every node must be one island
const island = new Map(), node = new Map(); let shorts = 0, opens = 0;
L.rects.forEach((r, i) => {
  if (r.layer === WELL) return; const f = find(i);
  if (!island.has(f)) island.set(f, r.node); else if (island.get(f) !== r.node) { shorts++; }
  if (r.node >= 90000 && r.node < 100000) return;
  if (!node.has(r.node)) node.set(r.node, f); else if (node.get(r.node) !== f) { if (opens++ < 8) console.log("OPEN", nm(r)); }
});
// spacing
const rule = { [POLY]: 2, [METAL]: 3, [NDIFF]: 3, [PDIFF]: 3 }; let drc = 0;
L.rects.forEach((r, i) => { const m = rule[r.layer]; if (!m) return; near(r.layer, r, m, (q, j) => {
  if (j >= i || r.node === q.node) return; const dx = Math.max(r.x0 - q.x1, q.x0 - r.x1), dy = Math.max(r.y0 - q.y1, q.y0 - r.y1);
  if (dx < m && dy < m) { if ((r.layer === NDIFF || r.layer === PDIFF) && L.transistors.some((t) => over({ x0: t.x0 - 1, x1: t.x1 + 1, y0: t.y0 - 1, y1: t.y1 + 1 }, r) && over({ x0: t.x0 - 1, x1: t.x1 + 1, y0: t.y0 - 1, y1: t.y1 + 1 }, q))) return; if (drc++ < 6) console.log("SPACING", dx, dy, nm(r), nm(q)); } }); });
// recognise transistors: poly crossing diffusion or the gap between two diffusions
let polyOverDiff = 0;
L.rects.forEach((r) => { if (r.layer !== POLY) return; for (const l of [NDIFF, PDIFF]) near(l, r, 0, (q) => { if (over(r, q)) { let ok = false; near(CUT, q, 0, () => {}); if (!ok && polyOverDiff++ < 5) console.log("POLY OVER DIFFUSION", nm(r), nm(q)); } }); });
let badFet = 0;
for (const t of L.transistors) {
  const c = { x0: t.x0, x1: t.x1, y0: t.y0, y1: t.y1 }, l = t.p ? PDIFF : NDIFF; let gate = false; const ends = [];
  near(POLY, c, 0, (q) => { if (q.x0 <= c.x0 && q.x1 >= c.x1 && q.y0 <= c.y0 && q.y1 >= c.y1) gate = q.node === t.gate; });
  near(l, c, 0, (q) => { if (touch(c, q) && !over(c, q)) ends.push(q.node); });
  const e = [...new Set(ends)].sort((a, b) => a - b), w = [t.s, t.d].sort((a, b) => a - b);
  if (!gate || e.length !== 2 || e[0] !== w[0] || e[1] !== w[1]) { if (badFet++ < 5) console.log("TRANSISTOR", t, gate, ends); }
}
console.log({ islands: island.size, shorts, opens, spacing: drc, polyOverDiff, badFet });

// Switch level: every transistor is a switch, as strong as it is drawn.
const nodes = new Map(); const id = (x) => { if (!nodes.has(x)) nodes.set(x, nodes.size); return nodes.get(x); }; id(0); id(1);
// on resistance from the drawn width and length; holes are about 2.5 times slower than electrons
const resistance = (t) => { const a = t.x1 - t.x0, b = t.y1 - t.y0, [len, wid] = t.along === "y" ? [b, a] : [a, b]; return (t.p ? 2.5 : 1) * (len / 2) * (8 / wid); };
const F = L.transistors.map((t) => ({ p: t.p, g: id(t.gate), s: id(t.s), d: id(t.d), w: resistance(t) }));
const n = nodes.size, V = new Uint8Array(n), adj = Array.from({ length: n }, () => []), gates = Array.from({ length: n }, () => []);
F.forEach((f, i) => { adj[f.s].push(i); adj[f.d].push(i); gates[f.g].push(i); });
const input = new Uint8Array(n); [0, 1].forEach((x) => (input[x] = 1)); V[1] = 1;
const drive = [N.clk, ...N.keys].map(id); drive.forEach((x) => (input[x] = 1));
const on = (f) => (f.p ? !V[f.g] : V[f.g]);
// settle a connected group: the path with less resistance wins. That is how a memory write works.
function solve(start) {
  const reach = [new Set(), new Set()];
  const seen = new Set([start]), st = [start]; // full group
  while (st.length) { const a = st.pop(); if (input[a]) continue; for (const i of adj[a]) { const f = F[i]; if (!on(f)) continue; const b = f.s === a ? f.d : f.s; if (!seen.has(b)) { seen.add(b); st.push(b); } } }
  // resistance to each rail from every node, smallest path
  const cost = (rail) => { const D = new Map([[rail, 0]]), Q = [rail]; if (!seen.has(rail)) return D; while (Q.length) { const a = Q.shift(); if (a !== rail && input[a]) continue; for (const i of adj[a]) { const f = F[i]; if (!on(f)) continue; const b = f.s === a ? f.d : f.s; if (!seen.has(b) || input[b]) continue; const w = D.get(a) + f.w; if (!(D.get(b) <= w)) { D.set(b, w); Q.push(b); } } } return D; };
  const d0 = cost(0), d1 = cost(1), ch = [];
  for (const a of seen) { if (input[a]) continue; const p = d0.get(a) ?? 1e9, q = d1.get(a) ?? 1e9; if (p === 1e9 && q === 1e9) continue; const v = p <= q ? 0 : 1; if (V[a] !== v) ch.push(a, v); }
  return ch;
}
function settle(dirty) { let rounds = 0; while (dirty.size && rounds++ < 400) { const next = new Map(); for (const a of dirty) { const ch = solve(a); for (let i = 0; i < ch.length; i += 2) next.set(ch[i], ch[i + 1]); } dirty = new Set(); for (const [a, v] of next) { V[a] = v; for (const i of gates[a]) { dirty.add(F[i].s); dirty.add(F[i].d); } } dirty.delete(0); dirty.delete(1); } return rounds; }
const M = new Sim(N);
for (const [x, i] of nodes) if (x < N.names.length) V[i] = M.v[x]; // same power up state
settle(new Set([...Array(n).keys()].slice(2)));
const cmp = () => { let b = 0; for (let x = 0; x < N.names.length; x++) if (nodes.has(x) && V[nodes.get(x)] !== M.v[x]) { if (b++ < 12) console.log("  differs", N.names[x], x, V[nodes.get(x)], M.v[x]); } return b; };
let diff = cmp(); const clocks = +(process.argv[2] || 1500), t1 = performance.now(); let worst = 0;
for (let i = 0; i < clocks && diff < 1; i++) {
  M.keys = i > 1000 ? 1 : 0; M.clock();
  const D = new Set(); const set = (x, v) => { const a = nodes.get(x); if (V[a] !== v) { V[a] = v; for (const j of gates[a]) { D.add(F[j].s); D.add(F[j].d); } } };
  N.keys.forEach((k, b) => set(k, (M.keys >> b) & 1));
  // the gate simulation holds the key lines and the clock together at the edge
  set(N.clk, 1); D.delete(0); D.delete(1); worst = Math.max(worst, settle(D));
  const E = new Set(); const a = nodes.get(N.clk); V[a] = 0; for (const j of gates[a]) { E.add(F[j].s); E.add(F[j].d); } E.delete(0); E.delete(1); worst = Math.max(worst, settle(E));
  diff += cmp();
}
console.log("switch level:", F.length, "switches,", clocks, "clocks, nodes that differ:", diff, "longest settling", worst, "ms", (performance.now() - t1) | 0);
