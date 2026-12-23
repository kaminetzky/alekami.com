// node first.mjs 1 3 4: what the very first dot costs, for every dot of these networks,
// and what one reading brings back after a first stroke of 14 dots.
import { Net, rng } from "../../public/read-it-to-me-again/net.js";
const right = (n) => { const g = n.write(); let k = 0; g.ids.forEach((w, t) => (k += w === n.y[t] && n.vocab[w] !== "\n")); return k; };
for (const s of process.argv.slice(2).map(Number)) {
  const n = new Net(s);
  for (let i = 0; i < 600; i++) n.step();
  const cost = [];
  for (let j = 0; j < n.H; j++) { n.alive[j] = 0; n.h[j] = 0; cost.push(99 - right(n)); n.alive[j] = 1; }
  const c = [...cost].sort((a, b) => a - b), q = (x) => c[Math.floor(x * 143)];
  const acts = new Float32Array(n.T * n.H); n.write(acts);
  const holds = cost.map((_, j) => { let k = 0; for (let t = 0; t < n.T; t++) k += acts[t * n.H + j] > 0.3; return k; });
  const top = cost.map((v, j) => [v, holds[j]]).sort((a, b) => b[0] - a[0]).slice(0, 6).map((v) => v.join("/")).join(" ");
  const r = rng(s); let k = 14; while (k) { const j = (r() * n.H) | 0; if (n.alive[j]) { n.remove(j); k--; } }
  const a = right(n); for (let i = 0; i < 32; i++) n.step();
  console.log(`seed ${s}: words lost with one dot: none ${cost.filter((x) => !x).length} of 144, median ${q(0.5)}, 75th ${q(0.75)}, 90th ${q(0.9)}, worst ${c[143]}; worst/holds ${top}; 14 dots: ${a}, read again ${right(n)}`);
}
