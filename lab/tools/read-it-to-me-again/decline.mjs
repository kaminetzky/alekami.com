// node decline.mjs <first seed> <last seed>
// Plays the page without the page: learns the letter, takes dots away in a random order,
// reads the letter again after every handful, and prints what a crowd of visitors would see.
// Also checks the hand-written gradient against finite differences.
import { Net, rng, SIZE, compose } from "../../public/read-it-to-me-again/net.js";

const from = +(process.argv[2] || 1), to = +(process.argv[3] || 10);
export const LEARN = 600, READ = +(process.env.READ || 32), HANDFUL = +(process.env.HANDFUL || 12), LAST = 5;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const pct = (a, q) => [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(q * a.length))];
const right = (n, g) => { let k = 0; g.ids.forEach((w, t) => (k += w === n.y[t] && n.vocab[w] !== "\n")); return k; };

// gradient check: the loss of a doctored copy against what one step's gradient claims
{
  const n = new Net(1);
  for (let i = 0; i < 40; i++) n.step();
  const loss = () => { let l = 0; for (let t = 0; t < n.T; t++) { n.input(t, (c) => (t - 1 - c < 0 ? -1 : n.y[t - 1 - c])); n.forward(); l -= Math.log(n.p[n.y[t]]); } return l; };
  const keep = n.params.map((p) => p.slice());
  n.step();
  const g = n.grads.map((q) => q.slice());
  n.params.forEach((p, q) => p.set(keep[q]));
  const r = rng(9); let worst = 0, used = 0;
  for (let i = 0; i < 4000 && used < 60; i++) {
    const q = [0, 1, 2][i % 3], k = (r() * n.params[q].length) | 0, e = 0.01;
    if (Math.abs(g[q][k]) < 0.05) continue;
    const p = n.params[q], w = p[k];
    p[k] = w + e; const a = loss(); p[k] = w - e; const b = loss(); p[k] = w;
    worst = Math.max(worst, Math.abs((a - b) / (2 * e) - g[q][k]) / Math.abs(g[q][k])); used++;
  }
  console.log(`gradient: ${used} weights checked, worst relative error ${worst.toExponential(1)}`);
}

const rows = {}, solid = [], first = [], frag = [], kept = {}, slow = {};
for (let s = from; s <= to; s++) {
  const n = new Net(s), words = n.y.filter((w) => n.vocab[w] !== "\n").length;
  let ok = 0, broken = 0;
  for (let i = 1; i <= LEARN; i++) {
    n.step();
    if (i % 10 === 0) { const k = right(n, n.write()); if (k === words && !ok) ok = i; if (k < words) broken = i; }
  }
  if (broken <= 520) solid.push(s);
  first.push(ok || 999);
  const r = rng(s * 1009 + 5), order = [...Array(n.H).keys()].map((j) => [r(), j]).sort((a, b) => a[0] - b[0]).map((q) => q[1]);
  order.slice(0, n.H - LAST).forEach((j, i) => {
    n.remove(j);
    if ((i + 1) % HANDFUL && n.living !== LAST) return;
    const a = right(n, n.write()); let half = READ, b = 0;
    for (let q = 1; q <= READ; q++) { n.step(); if (q % 3 === 0) { b = right(n, n.write()); if (b >= 0.85 * words && half === READ) half = q; } }
    ((rows[n.living] ||= []).push([a, b]));
    ((slow[n.living] ||= []).push(half));
  });
  const g = n.write(), w = compose(g.ids.map((k) => n.vocab[k]));
  frag.push(right(n, g));
  g.ids.forEach((k, t) => { if (k === n.y[t] && n.vocab[k] !== "\n") kept[n.vocab[k]] = (kept[n.vocab[k]] || 0) + 1; });
  if (s < from + 4) console.log(`  last page ${s}:`, w.map((x, t) => (g.ids[t] === n.y[t] ? (x === "\n" ? "/" : x) : "_")).join(" ").replace(/( ?_)+/g, " .."));
}
console.log(`weights ${SIZE.hidden * (SIZE.position + SIZE.context * SIZE.embed + 1 + new Net(1).V)}`);
console.log(`runs ${first.length}, first perfect at step: median ${pct(first, 0.5)}, never ${first.filter((x) => x > 900).length}`);
console.log(`seeds perfect from step 530 to ${LEARN}: ${solid.join(" ")}`);
console.log("dots  hurt  read again (10th, median, 90th)   passes to 85 percent");
for (const k of Object.keys(rows).map(Number).sort((a, b) => b - a))
  console.log(String(k).padStart(4), String(Math.round(mean(rows[k].map((q) => q[0])))).padStart(5), String(Math.round(mean(rows[k].map((q) => q[1])))).padStart(8), `  (${[0.1, 0.5, 0.9].map((q) => pct(rows[k].map((z) => z[1]), q)).join(", ")})`.padEnd(20), mean(slow[k]).toFixed(1).padStart(8));
console.log(`words left at the end: 10th ${pct(frag, 0.1)}, median ${pct(frag, 0.5)}, 90th ${pct(frag, 0.9)}`);
const count = {}; new Net(1).tokens.forEach((w) => (count[w] = (count[w] || 0) + 1));
const bins = {}; for (const w in count) if (w !== "\n") (bins[count[w] >= 5 ? "5 or more" : count[w]] ||= []).push((kept[w] || 0) / count[w] / first.length);
console.log("chance that a single word survives, by how often the letter says it:", Object.entries(bins).map(([k, v]) => `${k}x ${(100 * mean(v)).toFixed(0)}%`).join(", "));
