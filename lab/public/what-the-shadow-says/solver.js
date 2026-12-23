// The shadow solver.
//
// The table is z = 0. A thin horizontal tile at (x, y, z) casts, in parallel light,
// a shadow of exactly its own shape at (x, y) + z * v, where v = cot(elevation) times
// the horizontal direction the light travels in. Seen from straight above, the same
// tile covers (x, y). So one set of tiles has to cover word A when projected along z
// and word B when projected along (v, -1).
//
// The light at the solution travels along a lattice direction d = (a, b). Cells that can
// reach each other lie on the same lattice line, b*x - a*y = constant, so the problem splits
// into independent lines. On each line, every cell of A needs a tile and every cell of B
// needs a tile's shadow. That is possible when every line that crosses B also crosses A.
// The layout search below picks line breaks, letter sizes, direction and offset so
// that this holds for every line. The grid here has y pointing down.

import { CAP, setLines } from './font.js';

const DIRS = [[1, 1], [-1, 1], [1, 2], [-1, 2], [2, 3], [-2, 3], [3, 2], [-3, 2], [2, 1], [-2, 1], [1, 3], [-1, 3]];

export function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
  return h >>> 0;
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The most even way to break text into n lines, or null.
function wrap(words, n) {
  if (n > words.length) return null;
  let best = null, bw = 1e9;
  const go = (i, left, lines) => {
    if (left === 1) {
      const all = [...lines, words.slice(i).join(' ')];
      const ws = all.map(l => l.length), m = Math.max(...ws) + 0.01 * (Math.max(...ws) - Math.min(...ws));
      if (m < bw) { bw = m; best = all; }
      return;
    }
    for (let j = i + 1; j <= words.length - left + 1; j++) go(j, left - 1, [...lines, words.slice(i, j).join(' ')]);
  };
  go(0, n, []);
  return best;
}

function variants(text, maxCells, tracks) {
  const words = text.split(' ').filter(Boolean), out = [];
  for (let n = 1; n <= 4; n++) {
    const lines = wrap(words, n);
    if (!lines) break;
    for (const s of [1, 2, 3, 4, 8]) for (const track of s === 1 ? tracks : [0]) {
      const b = setLines(lines, s, s === 1 ? 3 : 2, track);
      const cells = [];
      for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.bits[y * b.w + x]) cells.push(x, y);
      if (s > 1 && cells.length / 2 > maxCells) break;
      out.push({ lines, s, track, w: b.w, h: b.h, bits: b.bits, cells, n: cells.length / 2 });
    }
  }
  return out;
}

function lineSet(v, a, b) {
  // which lattice lines this bitmap touches
  let lo = 1e9, hi = -1e9;
  const c = v.cells;
  for (let i = 0; i < c.length; i += 2) { const k = b * c[i] - a * c[i + 1]; if (k < lo) lo = k; if (k > hi) hi = k; }
  const on = new Uint16Array(hi - lo + 1);
  for (let i = 0; i < c.length; i += 2) on[b * c[i] - a * c[i + 1] - lo]++;
  return { lo, hi, on };
}

// Same tile, same letter where possible. Doubling both words only makes smaller tiles.
// Flatter directions spread the tiles over a longer path, so the word breaks up sooner.
const taste = (A, B, a, b) => (Math.min(A.s, B.s) > 1 ? 0.72 : 1) * (1 - 0.02 * A.track) * (Math.hypot(a, b) / b) ** 0.16;

// box: { w, h } of the area in pixels the picture may fill.
export function layout(textA, textB, box, maxCells = 2400) {
  const As = variants(textA, maxCells, [0, 1, 2]), Bs = variants(textB, maxCells, [0]);
  const cacheA = new Map(), cacheB = new Map();
  const get = (cache, v, i, a, b) => {
    const k = i + '|' + a + '|' + b;
    if (!cache.has(k)) cache.set(k, lineSet(v, a, b));
    return cache.get(k);
  };
  const jobs = [];
  As.forEach((A, i) => Bs.forEach((B, j) => {
    for (const [a, b] of DIRS) {
      const gap = Math.max(5, Math.round(3 + 2 * Math.min(A.s, B.s)));
      const H = A.h + gap + B.h, W = Math.max(A.w, B.w);
      const px = Math.min(box.w / W, box.h / H);
      const la = CAP * A.s * px, lb = CAP * B.s * px;
      jobs.push({ A, B, i, j, a, b, gap, px, best: (Math.min(la, lb) + 0.22 * Math.max(la, lb)) * taste(A, B, a, b) });
    }
  }));
  jobs.sort((p, q) => q.best - p.best);
  let win = null, near = null;
  for (const J of jobs) {
    if (win && J.best <= win.score) break;
    const { A, B, a, b, gap } = J;
    const LA = get(cacheA, A, J.i, a, b), LB = get(cacheB, B, J.j, a, b);
    
    const oy = A.h + gap;
    // line index of a B cell in the world = kB + b*ox - a*oy
    const oLo = Math.ceil((LA.lo - LB.lo + a * oy) / b) - 2, oHi = Math.floor((LA.hi - LB.hi + a * oy) / b) + 2;
    for (let ox = Math.min(oLo, oHi); ox <= Math.max(oLo, oHi); ox++) {
      const W = Math.max(A.w, ox + B.w) - Math.min(0, ox), H = oy + B.h;
      const px = Math.min(box.w / W, box.h / H), la = CAP * A.s * px, lb = CAP * B.s * px;
      let score = (Math.min(la, lb) + 0.22 * Math.max(la, lb)) * taste(A, B, a, b);
      if (win && score <= win.score) continue;
      const s = b * ox - a * oy;
      let miss = 0, thin = 0;
      for (let k = 0; k < LB.on.length; k++) {
        if (!LB.on[k]) continue;
        const m = k + LB.lo + s - LA.lo, na = m >= 0 && m < LA.on.length ? LA.on[m] : 0;
        if (!na) miss += LB.on[k]; else if (LB.on[k] > na * 4) thin++;
      }
      // cells of A on lines that B never uses end up resting on the table: keep them few
      let idle = 0;
      for (let m = 0; m < LA.on.length; m++) if (LA.on[m]) { const k = m + LA.lo - s - LB.lo; if (k < 0 || k >= LB.on.length || !LB.on[k]) idle += LA.on[m]; }
      score *= (1 - 0.004 * Math.min(40, thin)) * (1 - 0.45 * idle / A.n);
      if (miss === 0) { if (win && score <= win.score) continue; if (!win || score > win.score) win = { ...J, ox, oy, W, H, score, miss }; }
      else if (!near || miss < near.miss) near = { ...J, ox, oy, W, H, score, miss };
    }
  }
  return win || near;
}

export function solve(textA, textB, box, opts = {}) {
  const L = layout(textA, textB, box, opts.maxCells);
  const { A, B, a, b, ox, oy } = L;
  const seed = hash(textA + '\n' + textB), rand = rng(seed);
  const elevation = (opts.elevation || 27 + (seed % 1000) / 1000 * 7) * Math.PI / 180;
  const len = Math.hypot(a, b), cot = 1 / Math.tan(elevation);
  const step = len / cot; // height of one lattice step
  const lines = new Map();
  const line = k => { let l = lines.get(k); if (!l) lines.set(k, l = { p: [], q: [] }); return l; };
  for (let i = 0; i < A.cells.length; i += 2) line(b * A.cells[i] - a * A.cells[i + 1]).p.push(A.cells[i], A.cells[i + 1]);
  for (let i = 0; i < B.cells.length; i += 2) {
    const x = B.cells[i] + ox, y = B.cells[i + 1] + oy, l = lines.get(b * x - a * y);
    if (l) l.q.push(x, y);
  }
  // tiles: px, py, qx, qy, line id
  const P = [], groups = [];
  const shuffle = n => { const s = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [s[i], s[j]] = [s[j], s[i]]; } return s; };
  for (const { p, q } of lines.values()) {
    const m = p.length / 2, k = q.length / 2, g = [];
    // Where A has more cells than B, the spare tiles throw their shadows under the front word
    // itself, onto a later cell of A on the same line, one each. From above the letters hide them,
    // and since no two shadows share a cell, no tile darkens another when the light is right.
    // A line with no B at all has nowhere to throw, so its few tiles rest on the table.
    if (k === 0) { for (let i = 0; i < m; i++) P.push(p[i * 2], p[i * 2 + 1], p[i * 2], p[i * 2 + 1]); continue; }
    const byRow = Array.from({ length: m }, (_, i) => i).sort((i, j) => p[i * 2 + 1] - p[j * 2 + 1]);
    const spare = [], keep = new Set(byRow);
    if (m > k) {
      const free = shuffle(m - 1).slice(0, m - k).sort((i, j) => j - i), taken = new Uint8Array(m);
      for (const i of free) { // from the bottom up, so that a later cell is always left
        const opts = []; for (let j = i + 1; j < m; j++) if (!taken[j]) opts.push(j);
        const j = opts[(rand() * opts.length) | 0]; taken[j] = 1;
        spare.push(byRow[i], byRow[j]); keep.delete(byRow[i]);
      }
    }
    for (let i = 0; i < spare.length; i += 2) P.push(p[spare[i] * 2], p[spare[i] * 2 + 1], p[spare[i + 1] * 2], p[spare[i + 1] * 2 + 1]);
    const left = [...keep], order = shuffle(left.length), sp = order.map(i => left[i]), sq = shuffle(k), n = k;
    for (let i = 0; i < n; i++) {
      const u = sp[i % sp.length], v = sq[i % k];
      g.push(P.length / 4);
      P.push(p[u * 2], p[u * 2 + 1], q[v * 2], q[v * 2 + 1]);
    }
    groups.push(g);
  }
  const N = P.length / 4;
  const steps = new Float32Array(N);
  for (let i = 0; i < N; i++) steps[i] = b ? (P[i * 4 + 3] - P[i * 4 + 1]) / b : (P[i * 4 + 2] - P[i * 4]) / a;

  // Shuffle partners along each line so that neighbours in the shadow come from very
  // different heights. Then the word falls apart as soon as the light turns.
  const at = new Map();
  const key = (x, y) => (y + 64) * 8192 + x + 2048;
  for (let i = 0; i < N; i++) { const k = key(P[i * 4 + 2], P[i * 4 + 3]); if (!at.has(k)) at.set(k, []); at.get(k).push(i); }
  const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, .5], [-1, -1, .5], [1, -1, .5], [-1, 1, .5]];
  const cost = (x, y, s) => {
    let c = 0;
    for (const [dx, dy, w] of nb) { const l = at.get(key(x + dx, y + dy)); if (l) for (const j of l) c += w / (0.6 + Math.abs(steps[j] - s) * len * 0.2); }
    return c;
  };
  const wide = groups.filter(g => g.length > 1), rounds = opts.rounds === undefined ? N * 12 : opts.rounds;
  for (let r = 0; r < rounds && wide.length; r++) {
    const g = wide[(rand() * wide.length) | 0], i = g[(rand() * g.length) | 0], j = g[(rand() * g.length) | 0];
    if (i === j) continue;
    const ix = P[i * 4 + 2], iy = P[i * 4 + 3], jx = P[j * 4 + 2], jy = P[j * 4 + 3];
    if (iy === jy && ix === jx) continue;
    const si = (jy - P[i * 4 + 1]) / b, sj = (iy - P[j * 4 + 1]) / b;
    // two tiles may not share a place on the same thread
    let clash = false;
    for (const o of g) if (o !== i && o !== j) { if ((P[o * 4 + 1] === P[i * 4 + 1] && steps[o] === si) || (P[o * 4 + 1] === P[j * 4 + 1] && steps[o] === sj)) { clash = true; break; } }
    if (clash) continue;
    if (cost(jx, jy, si) + cost(ix, iy, sj) < cost(ix, iy, steps[i]) + cost(jx, jy, steps[j])) {
      const li = at.get(key(ix, iy)), lj = at.get(key(jx, jy));
      li[li.indexOf(i)] = j; lj[lj.indexOf(j)] = i;
      P[i * 4 + 2] = jx; P[i * 4 + 3] = jy; P[j * 4 + 2] = ix; P[j * 4 + 3] = iy;
      steps[i] = si; steps[j] = sj;
    }
  }

  // Out in the world: x right, y up, centred on the picture, one unit per cell.
  const x0 = Math.min(0, ox), W = L.W, H = L.H, tiles = new Float32Array(N * 3);
  let zMax = 0, zSum = 0;
  for (let i = 0; i < N; i++) {
    const z = Math.max(0.05, steps[i] * step); // 0.05: resting on the table
    tiles[i * 3] = P[i * 4] - x0 + 0.5 - W / 2;
    tiles[i * 3 + 1] = H / 2 - (P[i * 4 + 1] + 0.5);
    tiles[i * 3 + 2] = z;
    if (z > zMax) zMax = z; zSum += z;
  }
  return {
    a: textA, b: textB, tiles, n: N, W, H, zMax, zMean: zSum / N, missing: L.miss,
    light: [a / len * cot, -b / len * cot], elevation, dir: [a, b],
    linesA: A.lines, linesB: B.lines, scaleA: A.s, scaleB: B.s,
    A: { bits: A.bits, w: A.w, h: A.h, x: -x0 - W / 2, y: H / 2 },
    B: { bits: B.bits, w: B.w, h: B.h, x: ox - x0 - W / 2, y: H / 2 - oy },
  };
}
