// Does the learning always end well? node seeds.cjs [how many]   Prints the steps until the weakest column is .9 sure, and how often a wrong letter leads.
const { createModel, V, N } = require("../../../public/home/softmax/model.js");
const many = +process.argv[2] || 2000, steps = [], share = Array.from({ length: 13 }, () => 0); let fights = 0, t0 = performance.now();
for (let s = 0; s < many; s++) {
  const m = createModel(Math.imul(s + 1, 2654435761)); let wrong = 0;
  while (!(m.sure >= .9) && m.steps < 1000) {
    if (many <= 200 && m.steps % 15 === 0 && m.steps / 15 < 13) { let a = 0; for (let n = 0; n < N; n++) { let sum = 0; for (let v = 0; v < V; v++) sum += Math.exp(m.logits[n * V + v] - m.logits[n * V + m.target[n]]); a += 1 / sum / N; } share[m.steps / 15] += a / many; }
    m.step(); for (let n = 0; n < N; n++) { let b = 0; for (let v = 0; v < V; v++) if (m.logits[n * V + v] > m.logits[n * V + b]) b = v; wrong += b !== m.target[n]; }
  }
  steps.push(m.steps); fights += wrong / m.steps / many;
}
const ms = (performance.now() - t0) / steps.reduce((a, b) => a + b); steps.sort((a, b) => a - b);
console.log(`${many} starts: steps min ${steps[0]}, half ${steps[many >> 1]}, 99% ${steps[Math.floor(many * .99)]}, max ${steps[many - 1]}; ${ms.toFixed(3)} ms a step; ${fights.toFixed(1)} of 15 columns led by a wrong letter on average`);
if (many <= 200) console.log("mean height of the right letter every 15 steps: " + share.map(a => a.toFixed(2)).join(" "));
