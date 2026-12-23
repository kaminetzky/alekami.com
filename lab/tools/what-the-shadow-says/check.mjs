// Checks the central claim: one set of tiles, seen from above, is word A,
// and its shadow under one sun is word B. Run: node check.mjs [random pairs]
import { solve, rng } from '../../public/what-the-shadow-says/solver.js';
import { PAIRS } from '../../public/what-the-shadow-says/pairs.js';
import { clean, GLYPHS } from '../../public/what-the-shadow-says/font.js';

const BOXES = { laptop: { w: 1200, h: 640 }, phone: { w: 350, h: 560 } };

// Rasterise the unit squares of the tiles, projected with shear v, on a grid of k samples per cell.
function raster(s, v, k = 4) {
  const x0 = -s.W / 2 - 80, y0 = -s.H / 2 - 80, w = Math.ceil((s.W + 160) * k), h = Math.ceil((s.H + 160) * k), g = new Uint8Array(w * h);
  for (let i = 0; i < s.n; i++) {
    const x = s.tiles[i * 3] + v[0] * s.tiles[i * 3 + 2], y = s.tiles[i * 3 + 1] + v[1] * s.tiles[i * 3 + 2];
    const ax = Math.round((x - 0.5 - x0) * k), ay = Math.round((y - 0.5 - y0) * k);
    for (let j = 0; j < k; j++) for (let q = 0; q < k; q++) { const X = ax + q, Y = ay + j; if (X >= 0 && Y >= 0 && X < w && Y < h) g[Y * w + X] = 1; }
  }
  return { g, w, h, x0, y0, k };
}
function target(T, r) {
  const g = new Uint8Array(r.g.length);
  for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) if (T.bits[y * T.w + x]) {
    const ax = Math.round((T.x + x - r.x0) * r.k), ay = Math.round((T.y - y - 1 - r.y0) * r.k);
    for (let j = 0; j < r.k; j++) for (let q = 0; q < r.k; q++) g[(ay + j) * r.w + ax + q] = 1;
  }
  return g;
}
const diff = (a, b, skip) => { let bad = 0, on = 0; for (let i = 0; i < a.length; i++) { if (b[i]) on++; if (a[i] !== b[i] && !(skip && skip[i])) bad++; } return bad / on; };

// How much of B can still be found in the shadow at another angle: the best overlap over all small shifts,
// as a correlation coefficient.
function likeness(s, v) {
  const r = raster(s, v, 1), T = s.B;
  let best = 0;
  let mt = 0; for (const b of T.bits) mt += b; mt /= T.bits.length;
  for (let oy = -8; oy <= 8; oy++) for (let ox = -8; ox <= 8; ox++) {
    let sx = 0, sxy = 0, sxx = 0; const n = T.w * T.h;
    for (let y = 0; y < T.h; y++) for (let x = 0; x < T.w; x++) {
      const gx = Math.round(T.x + x - r.x0) + ox, gy = Math.round(T.y - y - 1 - r.y0) + oy;
      const a = gx >= 0 && gy >= 0 && gx < r.w && gy < r.h ? r.g[gy * r.w + gx] : 0, b = T.bits[y * T.w + x];
      sx += a; sxx += a * a; sxy += a * (b - mt);
    }
    const va = sxx - sx * sx / n, vb = n * mt * (1 - mt), c = va > 0 ? sxy / Math.sqrt(va * vb) : 0;
    if (c > best) best = c;
  }
  return best;
}
const turn = (v, deg) => { const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; };

function test(a, b, box) {
  const t0 = performance.now(), s = solve(clean(a), clean(b), box), ms = performance.now() - t0;
  const top = raster(s, [0, 0]), sh = raster(s, s.light);
  const front = diff(top.g, target(s.A, top)), under = target(s.A, sh), shadow = diff(sh.g, target(s.B, sh), under);
  return { s, ms, front, shadow };
}

let fail = 0;
for (const [name, box] of Object.entries(BOXES)) {
  console.log(name);
  for (const [a, b] of PAIRS) {
    const { s, ms, front, shadow } = test(a, b, box);
    const px = Math.min(box.w / s.W, box.h / s.H), like = [0, 1, 2, 3, 5, 10, 25].map(d => likeness(s, turn(s.light, d)).toFixed(2)).join(' ');
    if (front || shadow || s.missing) fail++;
    console.log(`${(s.linesA.join('/') + ' > ' + s.linesB.join('/')).padEnd(52)} x${s.scaleA} x${s.scaleB} d${s.dir} n${s.n} ${s.W}x${s.H} z${s.zMax.toFixed(0)} capA ${(10 * s.scaleA * px).toFixed(0)} capB ${(10 * s.scaleB * px).toFixed(0)}px err ${front.toFixed(4)} ${shadow.toFixed(4)} like ${like} ${ms.toFixed(0)}ms`);
  }
}

const words = 'I YOU WE IT IS WAS NOT NO YES LOVE HATE NEVER ALWAYS PLEASE STAY GO HOME DOG CAKE MONDAY HELP SORRY THANKS FINE GOOD BAD WHO WHY WHEN CALL ME BACK LATER NOW OK HMM JAZZ WAX LILY FIZZ QUIZ TWO 2 7 100 A IN ON TO THE MY YOUR BOSS CAR INTERNATIONAL WORK LUNCH, FUN! REALLY? <3 -'.split(' ');
const rand = rng(7), N = +(process.argv[2] || 400);
const phrase = () => { let t = ''; const want = 2 + rand() * 23; for (let i = 0; i < 9; i++) { const w = words[(rand() * words.length) | 0], n = t ? t + ' ' + w : w; if (n.length > 24) break; t = n; if (t.length >= want) break; } return t; };
const junk = () => { const k = Object.keys(GLYPHS); let t = ''; const n = 1 + rand() * 23; for (let i = 0; i < n; i++) t += rand() < 0.15 ? ' ' : k[(rand() * k.length) | 0]; return clean(t).trim() || 'A'; };
for (const [label, gen] of [['phrases', phrase], ['random glyphs', junk]]) for (const [name, box] of Object.entries(BOXES)) {
  let bad = 0, worst = 0, slow = 0, maxN = 0, small = 1e9, sum = 0, smallT = '';
  for (let i = 0; i < N; i++) {
    const a = gen(), b = gen(), r = test(a, b, box), e = Math.max(r.front, r.shadow);
    if (e > 0) { bad++; if (bad < 4) console.log('  not exact:', a, '>', b, r.front.toFixed(4), r.shadow.toFixed(4), 'missing', r.s.missing); }
    worst = Math.max(worst, e); slow = Math.max(slow, r.ms); sum += r.ms; maxN = Math.max(maxN, r.s.n);
    const px = Math.min(box.w / r.s.W, box.h / r.s.H) * 10 * Math.min(r.s.scaleA, r.s.scaleB); if (px < small) { small = px; smallT = a + ' > ' + b; }
  }
  fail += bad;
  console.log(`${N} ${label}, ${name}: ${N - bad} exact, worst error ${worst.toFixed(4)}, ${(sum / N).toFixed(0)} ms mean, ${slow.toFixed(0)} ms max, ${maxN} tiles max, smallest capitals ${small.toFixed(0)}px (${smallT})`);
}
console.log(fail ? `${fail} not exact` : 'all exact');
