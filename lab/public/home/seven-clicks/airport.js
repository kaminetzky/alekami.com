// The plan of the airport, in metres. x runs to the right, y away from the viewer, z up. Pure numbers, nothing is drawn here.
// Every straight stroke of every letter is a runway, 40 of them, each lit by the book.

export const FT = .3048, WIDTH = 200 * FT;
const SPACE = 200 * FT;                       // between edge lights, the most that is allowed

// Letters as strokes from the near end to the far end: x0, y0, x1, y1, and whether each end crosses another runway.
// Widths are in units of the width of an E, heights in cap heights.
const GLYPHS = {
  A: [1.24, [0, 0, .62, 1, 0, 1], [1.24, 0, .62, 1, 0, 1], [.186, .3, 1.054, .3, 1, 1]],
  L: [.88, [0, 0, 0, 1, 1, 0], [0, 0, .88, 0, 1, 0]],
  E: [1, [0, 0, 0, 1, 1, 1], [0, 0, 1, 0, 1, 0], [0, .52, .88, .52, 1, 0], [0, 1, 1, 1, 1, 0]],
  X: [1.2, [0, 0, 1.2, 1, 0, 0], [1.2, 0, 0, 1, 0, 0]],
  K: [1.14, [0, 0, 0, 1, 0, 0], [0, .36, 1.1, 1, 1, 0], [1.14, 0, .34, .558, 0, 1]],
  M: [1.44, [0, 0, 0, 1, 0, 1], [.72, .22, 0, 1, 1, 1], [.72, .22, 1.44, 1, 1, 1], [1.44, 0, 1.44, 1, 0, 1]],
  I: [0, [0, 0, 0, 1, 0, 0]],
  N: [1.2, [0, 0, 0, 1, 0, 1], [1.2, 0, 0, 1, 1, 1], [1.2, 0, 1.2, 1, 1, 0]],
  T: [1.16, [.58, 0, .58, 1, 0, 1], [0, 1, 1.16, 1, 0, 0]],
  Z: [1.44, [0, 1, 1.44, 1, 0, 1], [0, 0, 1.44, 1, 1, 1], [0, 0, 1.44, 0, 1, 0]],
  Y: [1.24, [.62, 0, .62, .46, 0, 1], [.62, .46, 0, 1, 1, 0], [.62, .46, 1.24, 1, 1, 0]],
};
// Space between two letters, in the same units, set by eye.
const KERN = { AL: .42, LE: .4, EX: .36, KA: .3, AM: .42, MI: .56, IN: .56, NE: .7, ET: .42, TZ: .5, ZK: .6, KY: .36 };

// Lamp colours, linear. "Lamp" is the bare filament and takes its colour from the current that runs through it.
export const C = { lamp: [1, 1, 1], amber: [1, .4, .02], green: [.05, 1, .34], red: [1, .035, .015], blue: [.05, .15, 1], white: [.9, .95, 1], sodium: [1, .47, .12], warm: [1, .84, .62], none: [0, 0, 0] };
// Kinds of lamps.
export const K = { always: 0, edge: 1, end: 2, centre: 3, taxi: 4, approach: 5, flasher: 6, reil: 7, star: 8 };

// rows: { text, U: width of an E, H: height of a letter, y }. over: how far a runway goes on after it crosses another one.
// lay: puts a point of the drawing on the ground. The middle of the drawing is the origin of both.
export function layout(rows, over, lay = (x, y) => [x, y]) {
  const strokes = [], letters = [], box = [1e9, 1e9, -1e9, -1e9], my = (Math.min(...rows.map(r => r.y)) + Math.max(...rows.map(r => r.y + r.H))) / 2;
  rows.forEach(({ text, U, H, y }, row) => {
    const put = []; let x = 0, last = "";
    for (const c of text) {
      if (c === " ") { put.push({ c, x: x + .62 }); x += 1.24; last = ""; continue; }
      if (last) x += KERN[last + c] ?? .4;
      put.push({ c, x }); x += GLYPHS[c][0]; last = c;
    }
    for (const p of put) {
      const left = (p.x - x / 2) * U, low = y - my, [lx, ly] = lay(left, low), letter = { c: p.c, x: lx, y: ly, row, U, H, strokes: [] }; letters.push(letter);
      for (const [a, b, c, d, e, f] of p.c === " " ? [] : GLYPHS[p.c].slice(1)) {
        const [X0, Y0] = lay(left + a * U, low + b * H), [X1, Y1] = lay(left + c * U, low + d * H), l = Math.hypot(X1 - X0, Y1 - Y0), tx = (X1 - X0) / l, ty = (Y1 - Y0) / l, o = e * over, q = f * over;
        const s = { x0: X0 - tx * o, y0: Y0 - ty * o, x1: X1 + tx * q, y1: Y1 + ty * q, l: l + o + q, tx, ty, letter, up: a === c }; strokes.push(s); letter.strokes.push(s);
        box[0] = Math.min(box[0], s.x0, s.x1); box[1] = Math.min(box[1], s.y0, s.y1); box[2] = Math.max(box[2], s.x0, s.x1); box[3] = Math.max(box[3], s.y0, s.y1);
      }
    }
  });
  return { strokes, letters, box };
}

// Small repeatable random numbers, so that the airport is the same on every visit.
export function random(seed) { return () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// A line with round corners, the way a taxiway turns. Returns points every few metres with their direction.
export function route(pts, r = 110, step = 10) {
  const p = [pts[0]], out = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], [cx, cy] = pts[i + 1], u = Math.hypot(bx - ax, by - ay), v = Math.hypot(cx - bx, cy - by), k = Math.min(r, u / 2, v / 2);
    const x0 = bx - (bx - ax) / u * k, y0 = by - (by - ay) / u * k, x1 = bx + (cx - bx) / v * k, y1 = by + (cy - by) / v * k;
    for (let t = 0; t <= 8; t++) { const f = t / 8, g = 1 - f; p.push([g * g * x0 + 2 * g * f * bx + f * f * x1, g * g * y0 + 2 * g * f * by + f * f * y1]); }
  }
  p.push(pts[pts.length - 1]);
  let next = 0, s = 0;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i], l = Math.hypot(bx - ax, by - ay); if (l < 1e-6) continue;
    for (; next <= s + l; next += step) { const a = (next - s) / l; out.push({ x: ax + (bx - ax) * a, y: ay + (by - ay) * a, tx: (bx - ax) / l, ty: (by - ay) / l, s: next }); }
    s += l;
  }
  return out;
}

// Every lamp of the airport. ax, ay: the way it faces. f and b: its colour from the front and from behind. i: strength.
// o: how much of it is left when it is seen from the side. k: its kind. r: a random number, or its place in the run of the flashers.
// own: the runway whose regulator feeds it.
export function lamps({ strokes }, { taxi = [], approach = [] } = {}) {
  const out = [], rnd = random(7), W = WIDTH / 2; let own = 0;
  const add = (x, y, z, ax, ay, f, b, i, o, k, r = rnd()) => out.push({ x, y, z, ax, ay, f, b, i, o, k, r, own });
  // No lamp stands on the pavement of another runway. m: a margin round it.
  const free = (x, y, own, m = -1) => strokes.every(s => { if (s === own) return true; const dx = x - s.x0, dy = y - s.y0, a = dx * s.tx + dy * s.ty; return a < -m || a > s.l + m || Math.abs(dx * s.ty - dy * s.tx) > W + m; });
  for (const s of strokes) {
    own = strokes.indexOf(s);
    const at = (a, c) => [s.x0 + s.tx * a - s.ty * c, s.y0 + s.ty * a + s.tx * c], put = (a, c, own, ...lamp) => { const [x, y] = at(a, c); if (free(x, y, own)) add(x, y, ...lamp); };
    // Edges: white, and amber over the last 2,000 ft, or half of a short runway, for whoever looks that way.
    const n = Math.ceil(s.l / SPACE), caution = Math.min(2000 * FT, s.l / 2);
    for (let i = 1; i < n; i++) for (const c of [-W, W]) { const a = i * s.l / n; put(a, c, s, .6, s.tx, s.ty, a < caution ? C.amber : C.lamp, s.l - a < caution ? C.amber : C.lamp, 1, .72, K.edge); }
    for (const [a, d] of [[0, -1], [s.l, 1]]) {
      // Both ends: green for whoever arrives, red for whoever is on the runway.
      for (let i = 0; i <= 12; i++) put(a, -W + i * WIDTH / 12, s, .4, s.tx * d, s.ty * d, C.green, C.red, .5, .3, K.end);
      // A pair of white flashers beside each end, aimed at whoever arrives.
      for (const c of [-W - 12, W + 12]) put(a, c, s, 1, s.tx * d, s.ty * d, C.white, C.none, 1, .2, K.reil);
    }
    // Centreline, a lamp every 50 ft: red and white in turn from 900 m to 300 m before the end (from the middle if the runway is short), then red.
    const m = Math.round(s.l / (50 * FT)), half = Math.min(900, s.l / 2), code = (left, i) => left < 300 || left < half && i % 2 ? C.red : C.lamp;
    for (let i = 1; i < m; i++) { const a = i * s.l / m; add(...at(a, 0), 0, s.tx, s.ty, code(a, i), code(s.l - a, i), .2, .7, K.centre); }
  }
  // Taxiways: blue along both sides, closer together where they turn, and green down the middle.
  const nearest = q => strokes.reduce((b, s, i) => { const d = Math.hypot(s.x0 - q.x, s.y0 - q.y); return d < b[0] ? [d, i] : b; }, [1e9, 0])[1];
  for (const line of taxi) {
    const p = route(line);
    for (let i = 3; i < p.length; i++) {
      own = nearest(p[i]);
      const q = p[i], turn = Math.abs(q.tx * p[i - 3].ty - q.ty * p[i - 3].tx) > .08;
      if (i % (turn ? 3 : 6) === 0) for (const c of [-11.5, 11.5]) { const x = q.x - q.ty * c, y = q.y + q.tx * c; if (free(x, y, null, 12) && apart(taxi, line, x, y)) add(x, y, .3, q.tx, q.ty, C.blue, C.blue, .32, 1, K.taxi); }
      if (i % 3 === 0 && free(q.x, q.y, null, 2)) add(q.x, q.y, 0, q.tx, q.ty, C.green, C.green, .1, 1, K.taxi);
    }
  }
  // Approach lights, seen only by whoever arrives: bars on the way to the threshold and flashers that run ahead of them.
  for (const { s, kind } of approach) {
    own = strokes.indexOf(s);
    const at = (a, c) => [s.x0 - s.tx * a * FT - s.ty * c, s.y0 - s.ty * a * FT + s.tx * c, 3, -s.tx, -s.ty];
    const bar = (a, c0, c1, n, col, i) => { for (let j = 0; j < n; j++) add(...at(a, c0 + (c1 - c0) * j / (n - 1)), col, C.none, i, .12, K.approach); };
    const run = (from, to, step) => { for (let a = from; a >= to; a -= step) add(...at(a, 0), C.white, C.none, 1, .1, K.flasher, (from - a) / (from - to + step)); };
    if (kind === "ALSF") {
      for (let a = 100; a <= 2400; a += 100) bar(a, -2, 2, 3, C.lamp, .85);
      for (const m of [-1, 1]) { bar(1000, 5 * m, 15 * m, 5, C.lamp, .9); bar(500, 4 * m, 9 * m, 3, C.lamp, .8); for (let a = 100; a <= 900; a += 100) bar(a, 10 * m, 13 * m, 2, C.red, .6); }
      run(2400, 1000, 100);
    } else {
      for (let a = 200; a <= 1400; a += 200) bar(a, -2, 2, 3, C.lamp, .85);
      for (const m of [-1, 1]) bar(1000, 5 * m, 10 * m, 3, C.lamp, .85);
      run(2400, 1600, 200);
    }
  }
  return out;
}
// Where two taxiways meet, the lamps of the one do not stand on the other.
const apart = (all, own, x, y) => all.every(line => line === own || line.every((p, i) => {
  if (!i) return true; const [ax, ay] = line[i - 1], l = Math.hypot(p[0] - ax, p[1] - ay), tx = (p[0] - ax) / l, ty = (p[1] - ay) / l, a = (x - ax) * tx + (y - ay) * ty;
  return a < 0 || a > l || Math.abs((x - ax) * ty - (y - ay) * tx) > 10;
}));
