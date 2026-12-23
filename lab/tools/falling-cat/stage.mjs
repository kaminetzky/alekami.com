// How soon does the cat on the stage land on its feet? Falls as the page makes them, against lessons taken.
//   node lab/tools/falling-cat/stage.mjs [height in metres] [seeds] [fat|tied|moon]
import fs from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../../public/falling-cat/', import.meta.url);
for (const f of ['model.js', 'learn.js']) vm.runInThisContext(fs.readFileSync(new URL(f, dir), 'utf8'), { filename: f });
const { Cat, Learner } = globalThis, { qmul, qrot, halfQ } = Cat;
const hs = (process.argv[2] || '0.85').split(',').map(Number), seeds = +(process.argv[3] || 8), opt = process.argv[4] ? { [process.argv[4]]: true } : {}, cat = Cat.makeCat(opt), step = Cat.compile(cat);
const at = [0, 10, 20, 30, 40, 50, 60, 70, 80, 100, 120, 150, 200, 260, ...(process.argv[4] ? [340, 420, 520] : [])], held = [0, -0.05, 0, 0.62, 0.62, 0, 0.12, 0].map((x, i) => i < 7 ? Math.max(cat.lo[i], Math.min(cat.hi[i], x)) : x);
const t0 = performance.now(); let lessons = 0;
const table = hs.map(() => at.map(() => [])); let peak = 0;
for (let s = 1; s <= seeds; s++) {
  const L = new Learner(opt, s * 991), r = L.rnd;
  let k = 0; for (let i = 0; i < at.length; i++) {
    while (k < at[i]) { L.lesson(); k++; lessons++; }
    hs.forEach((h, j) => { let ok = 0; const n = 12;
      for (let a = 0; a < n; a++) {
        const th = (a % 2 ? 1 : 0) * Math.PI + (a % 2 ? -1 : 1) * (0.42 + 0.2 * r()), roll = (r() - 0.5) * 0.3, c = Math.cos, S = Math.sin;
        let q = qmul([c(-th / 2), 0, S(-th / 2), 0], [c((Math.PI + roll) / 2), S((Math.PI + roll) / 2), 0, 0]);
        const T = Math.sqrt(2 * (h - 0.17) / cat.g), f = Cat.fall(cat, step, L.w, q, held, T, 128, null), n1 = f.n, up = (g) => qrot(qmul(f.q[n1], halfQ(f.s[n1], g)), [0, 1, 0])[1], F = up(1), B = up(-1);
        if ((F + B) / 2 > 0.58 && Math.min(F, B) > 0.3) ok++;
        if (i === at.length - 1) for (let z = 0; z < n1; z += 6) { const m = Cat.momentum(cat, f.q[z], f.s[z], f.q[z + 1], f.s[z + 1], T / n1), x = qrot(f.q[z], [1, 0, 0]), d = m[1][0] * x[0] + m[1][1] * x[1] + m[1][2] * x[2]; peak = Math.max(peak, Math.abs(d)); }
      }
      table[j][i].push(ok / n); });
  }
}
console.log('lessons', at.join('\t')); hs.forEach((h, j) => { console.log('height', h); table[j][0].forEach((_, s) => console.log('  ', table[j].map((c) => c[s].toFixed(1)).join('\t'))); });
console.log('ms per lesson', ((performance.now() - t0) / lessons).toFixed(1), 'peak spin of one half', peak.toFixed(3));
