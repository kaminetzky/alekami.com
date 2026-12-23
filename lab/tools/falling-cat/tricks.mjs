// Which joints do the turning? Trains one cat per condition, drops it upside
// down and splits the roll of the waist into the share of each joint.
import fs from 'node:fs';
import vm from 'node:vm';
const dir = new URL('../../public/falling-cat/', import.meta.url);
for (const f of ['model.js', 'learn.js']) vm.runInThisContext(fs.readFileSync(new URL(f, dir), 'utf8'), { filename: f });
const { Cat, Learner } = globalThis, { NJ, NS, STRIDE } = Cat, names = ['side bend', 'fold', 'twist', 'front legs', 'rear legs', 'tail', 'tail'];
const L = new Learner({}, 11); let base = null;
for (const opt of [{}, { tied: true }, { fat: true }, { moon: true }]) {
  if (base) { L.w.set(base); L.setCat(opt); }
  for (let i = 0; i < 260; i++) L.lesson(); base = base || L.w.slice();
  const step = L.step, cat = L.cat, out = [];
  for (const [h, lean] of [[0.81, 0.08], [0.81, -0.08], [0.5, 0.08]]) {
    const n = 256, f = Cat.fall(cat, step, L.w, Cat.qmul([Math.cos(-lean / 2), Math.sin(-lean / 2), 0, 0], [0, 1, 0, 0]), cat.rest, Math.sqrt(2 * h / cat.g), n), roll = new Float64Array(NJ), S = new Float64Array(NS), O = new Float64Array(STRIDE), U = new Float64Array(NJ), k = [0, 1, 1e6, 0]; S[1] = -1;
    for (let i = 0; i < n; i++) for (let j = 0; j < NJ; j++) { S.set(f.s[i].slice(0, NJ), 3); S.set(f.s[i].slice(0, NJ), 3 + NJ); S[3 + NJ + j] = f.s[i + 1][j]; step.fwd(S, 0, U, 0, O, 0, k); roll[j] += O[NS] * 57.3; }
    const by = {}; names.forEach((m, j) => { by[m] = Math.round((by[m] || 0) + roll[j]); });
    const rng = (j) => Math.min(...f.s.map((s) => s[j])).toFixed(2) + '..' + Math.max(...f.s.map((s) => s[j])).toFixed(2);
    out.push(`  ${h} m, lean ${lean}: ends ${(Math.acos(-f.down[1]) * 57.3).toFixed(0)} deg off, roll shares ${JSON.stringify(by)}, side bend ${rng(0)} fold ${rng(1)} twist ${rng(2)} legs ${rng(3)} ${rng(4)} tail ${rng(5)} ${rng(6)}`);
  }
  console.log(JSON.stringify(opt), 'score', L.score.toFixed(3)); console.log(out.join('\n'));
}
