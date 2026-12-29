// The plan of the airport, in metres. x runs to the right, y away from the viewer, z up. Pure numbers, nothing is drawn here.
// Every straight stroke of every letter is a runway, 40 of them.

export const FT = .3048;

// Letters as strokes from the near end to the far end: x0, y0, x1, y1, and what each end meets: 0 nothing, 1 the side of another runway,
// 2 the end of another runway (this one carries the end lamps for both), 3 a crossing, with which it makes a corner.
// Widths are in units of the width of an E, heights in cap heights.
const GLYPHS = {
  A: [1.24, [0, 0, .62, 1, 0, 2], [1.24, 0, .62, 1, 0, 1], [.20, .33, 1.04, .33, 1, 1]],
  L: [.92, [0, 0, 0, 1, 3, 0], [0, 0, .92, 0, 3, 0]],
  E: [1, [0, 0, 0, 1, 3, 3], [0, 0, 1, 0, 3, 0], [0, .52, .88, .52, 1, 0], [0, 1, 1, 1, 3, 0]],
  X: [1.2, [0, 0, 1.2, 1, 0, 0], [1.2, 0, 0, 1, 0, 0]],
  K: [1.14, [0, 0, 0, 1, 0, 0], [0, .36, 1.1, 1, 1, 0], [1.14, 0, .34, .558, 0, 1]],
  M: [1.44, [0, 0, 0, 1, 0, 2], [1.44, 0, 1.44, 1, 0, 2], [.72, .22, 0, 1, 2, 1], [.72, .22, 1.44, 1, 1, 1]],
  I: [0, [0, 0, 0, 1, 0, 0]],
  N: [1.2, [0, 0, 0, 1, 0, 2], [1.2, 0, 1.2, 1, 2, 0], [1.2, 0, 0, 1, 1, 1]],
  T: [1.16, [.58, 0, .58, 1, 0, 3], [0, 1, 1.16, 1, 0, 0]],
  Z: [1.4, [0, 1, 1.4, 1, 0, 3], [0, 0, 1.4, 1, 3, 3], [0, 0, 1.4, 0, 3, 0]],
  Y: [1.24, [.62, 0, .62, .46, 0, 1], [.62, .46, 0, 1, 1, 0], [.62, .46, 1.24, 1, 1, 0]],
};
// Space between two letters, in the same units, set by eye.
const KERN = { AL: .46, LE: .42, EX: .36, KA: .3, AM: .44, MI: .6, IN: .6, NE: .7, ET: .42, TZ: .48, ZK: .6, KY: .36 }, WORD = 1.45;

// Lamp colours, linear. "Lamp" is the filament at full current.
export const C = { lamp: [1, .77, .48], amber: [1, .47, .055], green: [.05, 1, .40], red: [1, .05, .03], blue: [.08, .2, 1], white: [.92, .96, 1], sodium: [1, .50, .15], warm: [1, .78, .48], none: [0, 0, 0] };
// Kinds of lamps.
export const K = { always: 0, edge: 1, end: 2, approach: 3, flasher: 4, reil: 5, taxi: 6, star: 7, near: 8 };

// Small repeatable random numbers, so that the airport is the same on every visit.
export function random(seed) { return () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// The one flat map that takes the corners of the unit square to four corners in the picture. A rectangle on a plane seen from the air
// always looks like that, so the letters keep the order of a real perspective, only a gentler one than the land has.
export function flatmap([a, b, c, d]) {
  const dx1 = b[0] - c[0], dx2 = d[0] - c[0], dx3 = a[0] - b[0] + c[0] - d[0], dy1 = b[1] - c[1], dy2 = d[1] - c[1], dy3 = a[1] - b[1] + c[1] - d[1], D = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / D, h = (dx1 * dy3 - dx3 * dy1) / D;
  return (u, v) => { const w = g * u + h * v + 1; return [((b[0] - a[0] + g * b[0]) * u + (d[0] - a[0] + h * d[0]) * v + a[0]) / w, ((b[1] - a[1] + g * b[1]) * u + (d[1] - a[1] + h * d[1]) * v + a[1]) / w]; };
}

// rows: { text, quad: four corners in the picture (near left, near right, far right, far left), wide: metres, bar: how deep the crossings
// are at the foot, in the middle and at the top }. ground: takes a place in the picture to the ground.
export function layout(rows, ground) {
  const strokes = [], letters = [], taxi = [];
  rows.forEach((R, row) => {
    let x = 0, prev = ""; const put = [];
    for (const c of R.text) { if (c === " ") { x += WORD; prev = ""; continue; } if (prev) x += KERN[prev + c] ?? .4; put.push([c, x]); x += GLYPHS[c][0]; prev = c; }
    const lay = flatmap(R.quad), at = (X, v) => ground(...lay(X / x, v)), feet = new Set();
    for (const [c, x0] of put) {
      const letter = { c, row, strokes: [] }; letters.push(letter);
      for (const [a, b, d, e, p, q] of GLYPHS[c].slice(1)) {
        const flat = b === e, wide = flat ? b < .5 ? R.bar[0] + (R.bar[1] - R.bar[0]) * b * 2 : R.bar[1] + (R.bar[2] - R.bar[1]) * (b - .5) * 2 : R.wide, A = at(x0 + a, b), B = at(x0 + d, e);
        let l = Math.hypot(B[0] - A[0], B[1] - A[1]); const tx = (B[0] - A[0]) / l, ty = (B[1] - A[1]) / l, over = (m, v) => m ? (m === 3 && !flat ? R.bar[v ? 2 : 0] : R.wide) / 2 : 0, o = over(p, b), z = over(q, e); l += o + z;     // a runway that meets another one goes on across it
        const s = { x0: A[0] - tx * o, y0: A[1] - ty * o, x1: B[0] + tx * z, y1: B[1] + ty * z, l, tx, ty, w: wide / 2, flat, p, q, o, z, c, row, letter, top: b > .5 }; strokes.push(s); letter.strokes.push(s);
        if (b === 0 && !flat) feet.add(x0 + a);
      }
      // In a corner the outer row of the crossing begins where the outer edges of both runways meet. a0, a1: from where to where it goes.
      for (const s of letter.strokes) if (s.flat) {
        s.a0 = 0; s.a1 = s.l; const c = s.top ? s.w : -s.w, t = letter.strokes.find(t => !t.flat && (s.top ? t.q : t.p) === 3); if (!t) continue;
        for (const end of [0, 1]) if ((end ? s.q : s.p) === 3) { const e = end ? -t.w : t.w, x = t.x0 - t.ty * e - s.x0 + s.ty * c, y = t.y0 + t.tx * e - s.y0 - s.tx * c; s[end ? "a1" : "a0"] = (x * t.ty - y * t.tx) / (s.tx * t.ty - s.ty * t.tx); }
      }
    }
    // One taxiway along the foot of the line, with a link to every runway that begins there.
    const f = [...feet].sort((a, b) => a - b), n = f.length - 1, low = -.115;
    taxi.push([at(f[0], -.01), at(f[0], low * .8), at(f[0] + .15, low), at(f[n] - .15, low), at(f[n], low * .8), at(f[n], -.01)]);
    for (const X of f.slice(1, n)) taxi.push([at(X, -.01), at(X, low)]);
  });
  return { strokes, letters, taxi };
}

// Every lamp of the airport. ax, ay: the way it faces. f and b: its colour from the front and from behind. i: strength. o: how much of it
// is left when it is seen from the side. k: its kind. r: a random number, or its place in the run of the flashers. g: size.
// pools: where they light the ground: x, y, strength, colour.
export function lamps({ strokes, taxi }, F, project) {
  const out = [], pools = [], rnd = random(7); let g = 1, more = 1;
  const add = (x, y, z, ax, ay, f, b, i, o, k, r = rnd()) => out.push({ x, y, z, ax, ay, f, b, i: i * more, o, k, r, g });
  // No lamp stands on the pavement of another runway. m: a margin round it. side: which edge of its own runway the lamp is on. A runway of
  // the same letter that comes from the other side ends at our middle and leaves the lamps of this edge alone.
  const free = (x, y, own, m = 1, side = 0, all = true) => strokes.every(s => {
    if (s === own || !all && s.letter === own.letter) return true; const dx = x - s.x0, dy = y - s.y0, a = dx * s.tx + dy * s.ty; let from = 0, to = s.l, room = m;
    if (side && s.letter === own.letter && side * ((s.y0 + s.ty * s.l / 2 - own.y0) * own.tx - (s.x0 + s.tx * s.l / 2 - own.x0) * own.ty) < 0) { from = s.o; to -= s.z; room = -.4; }
    return a < from - room || a > to + room || Math.abs(dx * s.ty - dy * s.tx) > s.w + room;
  });
  for (const s of strokes) {
    const R = F.rows[s.row]; g = R.size ?? 1; more = R.more ?? 1;
    const at = (a, c) => [s.x0 + s.tx * a - s.ty * c, s.y0 + s.ty * a + s.tx * c], put = (a, c, side, ...lamp) => { const p = at(a, c); if (side === null || free(...p, s, 1, side)) add(...p, ...lamp); };
    // The light on the ground is laid in more patches than there are lamps, so that it is a band and not a ladder. It goes on, weaker, over
    // the wide pavement where two runways of a letter meet and no lamp can stand, or there would be a dark hole.
    const pool = (a, c, i, col) => { const p = at(a, c), k = free(...p, s, 1, c) ? 1 : free(...p, s, 1, c, false) ? .6 : 0; if (k) pools.push([...p, i * k * more, col]); };
    if (s.flat) {
      // The short crossings: white from one end to the other, as many lamps as the eye can part.
      const mid = project((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2), px = F.f / mid[2], gap = Math.max(5, F.pitch / px), n = Math.max(3, Math.round(s.l / gap)), inset = R.wide / 2 + 2;
      for (let i = 0; i <= n; i++) for (const c of [-s.w, s.w]) { const outer = c > 0 === s.top, a = outer ? s.a0 + i * (s.a1 - s.a0) / n : i * s.l / n, m = a < inset ? s.p : a > s.l - inset ? s.q : 0; if (m && !(m === 3 && outer)) continue; put(a, c, c, .5, s.tx, s.ty, C.lamp, C.lamp, 1.15 * (.88 + .24 * rnd()), 1, K.edge); pool(a, c, .92 * Math.min(1, gap / 36), C.lamp); }
      continue;
    }
    // Edges: white, at most 200 ft apart, and amber over the last 2,000 ft, or half of a short runway, for whoever looks that way.
    const n = Math.max(2, Math.round(s.l / (200 * FT * R.gap))), caution = Math.min(2000 * FT, s.l / 2);
    for (let i = 1; i < n; i++) for (const c of [-s.w, s.w]) { const a = i * s.l / n; put(a, c, c, .6, s.tx, s.ty, a < caution ? C.amber : C.lamp, s.l - a < caution ? C.amber : C.lamp, .82 + .36 * rnd(), .72, K.edge); }
    const k = Math.ceil(1.07 * s.l / n / F.pool); for (let i = k; i <= (n - 1) * k; i++) for (const c of [-s.w, s.w]) { const a = i * s.l / n / k; pool(a, c, Math.min(1, s.l / n / 36) / k, s.l - a < caution ? C.amber : C.lamp); }
    // Both ends: green for whoever arrives, red for whoever is on the runway.
    const N = Math.max(4, Math.round(2 * s.w / 3.4));
    for (const [a, d, meets] of [[0, -1, s.p], [s.l, 1, s.q]]) {
      if (meets % 2) continue;
      for (let i = 0; i <= N; i++) { const c = -s.w + 2 * s.w * i / N; put(a, c, meets ? null : 0, .4, s.tx * d, s.ty * d, C.green, C.red, d > 0 ? .62 : .5, .3, K.end); pools.push([...at(a, c), .07 * more, d > 0 ? C.red : C.green]); }
      // A white flash beside the near end, aimed at whoever arrives.
      if (d < 0) for (const c of [-s.w - 7, s.w + 7]) put(a, c, 0, 1, s.tx * d, s.ty * d, C.white, C.none, 1, .2, K.reil);
    }
  }
  g = more = 1;
  // Approach lights for the runway in use (MALSR): five lamps every 200 ft out to 1,400 ft, a crossbar at 1,000 ft, then five flashers.
  const s = strokes.find(q => q.c === F.use && q.row === F.rows.length - 1), u = F.unit * FT, lamp = (a, c, col, i, k, r) => add(s.x0 - s.tx * a * u - s.ty * c * F.unit, s.y0 - s.ty * a * u + s.tx * c * F.unit, 2, -s.tx, -s.ty, col, C.none, i, .12, k, r);
  for (let a = 200; a <= 1400; a += 200) for (const m of a === 1000 ? [-1, 0, 1] : [0]) { for (let j = -2; j <= 2; j++) lamp(a, m * 11 + 1.5 * j, C.lamp, .8, K.approach); pools.push([s.x0 - s.tx * a * u - s.ty * m * 11, s.y0 - s.ty * a * u + s.tx * m * 11, .7, C.lamp]); }
  for (let i = 0; i < 5; i++) lamp(2400 - 200 * i, 0, C.white, 1, K.flasher, i / 5);
  // Taxiways: a few blue lamps along both sides, like thread.
  const T = F.taxi, blue = [];
  for (const p of taxi) for (let i = 1; i < p.length; i++) {
    const [ax, ay] = p[i - 1], [bx, by] = p[i], l = Math.hypot(bx - ax, by - ay), tx = (bx - ax) / l, ty = (by - ay) / l, n = Math.max(1, Math.round(l / F.blue));
    for (let k = 0; k <= n; k++) for (const c of [-T, T]) {
      const x = ax + tx * l * k / n - ty * c, y = ay + ty * l * k / n + tx * c;
      if (free(x, y, null, 3) && !out.some(q => q.k === K.approach && Math.hypot(q.x - x, q.y - y) < 9) && !blue.some(q => Math.hypot(q[0] - x, q[1] - y) < T * 1.7) && taxi.every(q => q === p || q.every((e, j) => !j || away(q[j - 1], e, x, y) > T - .5))) { blue.push([x, y]); add(x, y, .3, 0, 1, C.blue, C.blue, .34, 1, K.taxi); }
    }
  }
  return { lamps: out, pools };
}
const away = (a, b, x, y) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); };
