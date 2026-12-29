// Does the learning always end well and clean, and when? Plays the opening with the page's own clock, 60 frames a second.
//   node seeds.cjs [how many starts]
const { load, play } = require("./page.cjs"), P = load(), many = +process.argv[2] || 200;
const SIZES = [[1440, 900], [2560, 1440], [390, 844], [768, 1024], [360, 640], [844, 390]], plans = SIZES.map(([w, h]) => P.layout(w, h, 1, { left: 0, right: 0, top: 0, bottom: 0 }));
const at = [.3, .6, .85, 1, 1.5, 2, 3], mean = at.map(() => 0), led = at.map(() => 0), done = [], steps = [], left = [], dashes = SIZES.map(() => []), p = new Float32Array(P.N * P.V);
for (let s = 0; s < many; s++) {
  let i = 0; const { t, model } = play(P, Math.imul(s + 1, 2654435761), (t, z) => {
    if (i >= at.length || t < at[i]) return;
    for (let n = 0; n < P.N; n++) { P.softmax(z, n, 1, p); const o = n * P.V; let b = 0; for (let v = 0; v < P.V; v++) if (p[o + v] > p[o + b]) b = v; mean[i] += p[o + P.NAME[n]] / P.N / many; led[i] += (b !== P.NAME[n]) / many; }
    i++;
  });
  done.push(t); steps.push(model.steps); let wrong = 0; for (let n = 0; n < P.N; n++) { P.softmax(model.logits, n, P.COOL, p); for (let v = 0; v < P.V; v++) if (v !== P.NAME[n]) wrong = Math.max(wrong, p[n * P.V + v]); } left.push(wrong);
  // What the resting poster still prints of the wrong letters: everything from two points on.
  plans.forEach((plan, i) => { let c = 0; for (const L of plan.lines) for (let n = L.from; n < L.to; n++) for (let v = 0; v < P.V; v++) c += v !== P.NAME[n] && p[n * P.V + v] * L.h >= 2; dashes[i].push(c); });
}
for (const a of [done, steps, left]) a.sort((x, y) => x - y);
const say = (a, d) => `half ${a[many >> 1].toFixed(d)}, 99% ${a[Math.floor(many * .99)].toFixed(d)}, most ${a[many - 1].toFixed(d)}`;
console.log(`${many} starts\nsteps: least ${steps[0]}, ${say(steps, 0)}\nseconds until it knows the name: ${say(done, 2)}\nlargest wrong letter at rest, part of the height: ${say(left, 5)}`);
SIZES.forEach((s, i) => console.log(`${s.join('x')}: leftovers on the resting poster ${(dashes[i].reduce((a, b) => a + b) / many).toFixed(2)}, most ${Math.max(...dashes[i])}, starts with any ${dashes[i].filter(Boolean).length}`));
at.forEach((t, i) => console.log(`${t} s: the right letter has ${(mean[i] * 100).toFixed(0)} percent of its column, a wrong one leads in ${led[i].toFixed(1)} of 15`));
