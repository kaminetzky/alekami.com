// How far off can the sun be before the shadow stops being readable?
// A patient reader: for every letter of B, slide every capital over the shadow (up to 4 cells each way
// around the place where the whole word would have moved to) and pick the best match. Reports the share
// of letters read correctly. Guessing gives about 0.04. Run: node readable.mjs
import { solve } from '../../public/what-the-shadow-says/solver.js';
import { PAIRS } from '../../public/what-the-shadow-says/pairs.js';
import { clean, GLYPHS, setLines } from '../../public/what-the-shadow-says/font.js';
const ABC = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const turn = (v, deg) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; };
const tilt = (v, deg) => { const l = Math.hypot(...v), k = 1 / Math.tan(Math.atan(1 / l) + deg * Math.PI / 180) / l; return [v[0] * k, v[1] * k]; };
function read(s, v) {
  const G = new Map();
  for (let i = 0; i < s.n; i++) { const X = Math.round(s.tiles[i * 3] + v[0] * s.tiles[i * 3 + 2] - .5 - s.B.x), Y = Math.round(s.B.y - .5 - (s.tiles[i * 3 + 1] + v[1] * s.tiles[i * 3 + 2])); G.set(Y * 4096 + X, 1); }
  const zm = s.zMean, mx = Math.round((v[0] - s.light[0]) * zm), my = -Math.round((v[1] - s.light[1]) * zm);
  let good = 0, all = 0;
  s.linesB.forEach((line, li) => { for (let i = 0; i < line.length; i++) {
    const ch = line[i]; if (!ABC.includes(ch)) continue;
    const x0 = setLines([line.slice(0, i + 1)], 1).w - GLYPHS[ch].w, y0 = li * 13;
    let best = -9, who = '';
    for (const c of ABC) { const g = GLYPHS[c], n = (g.w + 2) * 12; let on = 0; for (const b of g.bits) on += b;
      for (let oy = -4; oy <= 4; oy++) for (let ox = -4; ox <= 4; ox++) { let sx = 0, sxy = 0;
        for (let y = -1; y < 11; y++) for (let x = -1; x <= g.w; x++) if (G.has((y0 + y + oy + my) * 4096 + x0 + x + ox + mx)) { sx++; if (x >= 0 && y >= 0 && x < g.w && y < 10 && g.bits[y * g.w + x]) sxy++; }
        const va = sx - sx * sx / n, vb = on - on * on / n, r = va > 0 ? (sxy - sx * on / n) / Math.sqrt(va * vb) : 0; if (r > best) { best = r; who = c; } } }
    all++; if (who === ch) good++;
  } });
  return [good, all];
}
for (const [name, box] of [['laptop', { w: 1200, h: 640 }], ['phone', { w: 350, h: 560 }]]) for (const [what, f] of [['sideways', turn], ['up/down', tilt]]) {
  const out = [];
  for (const d of [0, 1, 2, 3, 5, 8, 12, 20]) { let g = 0, a = 0;
    for (const [p, q] of PAIRS) { const s = solve(clean(p), clean(q), box); if (s.scaleB > 1) continue; for (const e of d ? [d, -d] : [0]) { if (what === 'up/down' && e < -15) continue; const r = read(s, f(s.light, e)); g += r[0]; a += r[1]; } }
    out.push(d + ':' + (g / a).toFixed(2)); }
  console.log(name, what, 'degrees off : letters read ', out.join('  '));
}
