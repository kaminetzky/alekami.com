// The real order of things: learn as a plain cat until it is good, then have dinner, or lose the legs. How many more lessons?
//   node lab/tools/falling-cat/after.mjs fat 3
import fs from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../../public/falling-cat/', import.meta.url);
for (const f of ['model.js', 'learn.js']) vm.runInThisContext(fs.readFileSync(new URL(f, dir), 'utf8'), { filename: f });
const { Cat, Learner } = globalThis, { qmul, qrot, halfQ } = Cat, kind = process.argv[2] || 'fat';
function good(L, h = 0.685) { const c = L.cat, held = [0, -0.05, 0, 0.62, 0.62, 0, 0.12].map((x, i) => Math.max(c.lo[i], Math.min(c.hi[i], x))); let ok = 0, up = 0; const n = 12;
  for (let a = 0; a < n; a++) { const th = (a % 2) * Math.PI + (a % 2 ? -1 : 1) * (0.42 + 0.2 * Math.random()), ro = (Math.PI + (Math.random() - 0.5) * 0.3) / 2, q = qmul([Math.cos(th / 2), 0, -Math.sin(th / 2), 0], [Math.cos(ro), Math.sin(ro), 0, 0]), f = Cat.fall(c, L.step, L.w, q, [...held, 0], Math.sqrt(2 * h / c.g), 96, null), u = (g) => qrot(qmul(f.q[96], halfQ(f.s[96], g)), [0, 1, 0])[1], F = u(1), B = u(-1); up += (F + B) / 2 / n; if ((F + B) / 2 > 0.58 && Math.min(F, B) > 0.3) ok++; } return [ok / n, up]; }
for (let s = 1; s <= +(process.argv[3] || 3); s++) {
  const L = new Learner({}, s * 313 + 5); let k = 0; while (k < 420) { L.lesson(); k++; if (k % 20 === 0 && good(L)[0] > 0.7) break; }
  const out = [`plain cat good after ${k}`]; L.setCat({ [kind]: true }); for (let j = 1; j <= 220; j++) { L.lesson(); if (j % 44 === 0) { const [a, b] = good(L); out.push(`${j}: ${a.toFixed(1)} up ${b.toFixed(2)}`); } } console.log(out.join(' | '), 'score', L.score.toFixed(2));
}
