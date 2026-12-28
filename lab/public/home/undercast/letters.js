// The name as rows of lamps. Every letter is drawn with straight strokes; lamps sit in even rows along each stroke, the same
// distance apart everywhere. One unit is that distance. n: units from the foot of a letter to its top, r: rows in a stroke.
const mirror = w => p => [w - p[0], p[1]], flip = n => p => [p[0], n - p[1]], turn = (w, n) => p => [w - p[0], n - p[1]];

// One stroke from a to b: its rows, each a list of points with equal steps. Rows of a slanted stroke are moved sideways, so that
// they all end on the same height.
function stroke(a, b, r) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), k = Math.max(1, Math.round(len)), rows = [];
  const flat = Math.abs(dy) < 1e-6, side = flat ? [0, 1] : [len / Math.abs(dy), 0];
  for (let i = 0; i < r; i++) { const o = i - (r - 1) / 2, row = []; for (let j = 0; j <= k; j++) row.push([a[0] + dx * j / k + side[0] * o, a[1] + dy * j / k + side[1] * o]); rows.push(row); }
  return rows;
}
// Strokes run along the middle of the letter's arms. h is half a stroke.
// n: how high, m: what the widths are measured by, so that a letter can be taller without being wider.
const SHAPE = {
  I: (n, h) => ({ w: 2 * h, s: [[[h, 0], [h, n]]], sym: [] }),
  L: (n, h, m) => { const w = Math.round(m * .56); return { w, s: [[[h, 0], [h, n]], [[0, h], [w, h]]], sym: [] }; },
  E: (n, h, m) => { const w = Math.round(m * .58); return { w, s: [[[h, 0], [h, n]], [[0, h], [w, h]], [[0, n / 2], [w - Math.round(m * .07), n / 2]]], sym: [flip(n)] }; },
  T: (n, h, m) => { let w = Math.round(m * .74); if ((w - 2 * h) % 2) w++; return { w, s: [[[0, n - h], [w, n - h]], [[w / 2, 0], [w / 2, n - 2 * h - 1]]], sym: [mirror(w)] }; },
  Z: (n, h, m) => { const w = Math.round(m * .70), k = 1.0 + h * .9; return { w, s: [[[0, h], [w, h]], [[k, 2 * h], [w - k, n - 2 * h]]], sym: [turn(w, n)] }; },
  N: (n, h, m) => { const w = Math.round(m * .80), k = h * 1.25 + (h > .7 ? .25 : .1); return { w, s: [[[h, 0], [h, n]], [[k, n], [w - k, 0]]], sym: [turn(w, n)] }; },
  M: (n, h, m) => { const w = m, k = h * 1.3 + .2, y = Math.round(n * .26); return { w, s: [[[h, 0], [h, n]], [[k, n], [w / 2, y]]], sym: [mirror(w)] }; },
  // the bar of the A: each row fills the room between the legs with equal steps
  A: (n, h, m) => {
    const w = m * .90, k = h * 1.08, y = Math.round(n * .29 - h), dots = [], lean = Math.hypot(1, (w / 2 - k) / n);
    for (let j = 0; j <= 2 * h; j++) { const room = 2 * ((w / 2 - k) * (1 - (y + j) / n) - h * lean), c = Math.max(1, Math.round(room) - 1); for (let i = 1; i <= c; i++) dots.push([w / 2 + room * (i / (c + 1) - .5), y + j]); }
    return { w, s: [[[k, 0], [w / 2, n]]], dots, sym: [mirror(w)] };
  },
  X: (n, h, m) => { const w = m * .80, k = h * 1.25; return { w, s: [[[k, 0], [w - k, n]]], sym: [mirror(w), flip(n), turn(w, n)] }; },
  Y: (n, h, m) => { const w = m * .86, k = h * 1.25; return { w, s: [[[w / 2, 0], [w / 2, Math.round(n * .42)]], [[k, n], [w / 2, n * .42]]], sym: [mirror(w)] }; },
  K: (n, h, m) => { const w = m * .76, k = h * 1.3; return { w, s: [[[h, 0], [h, n]], [[w - k, n], [h, n / 2 - h * 1.1 + .1]]], sym: [flip(n)] }; },
};
const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

function letter(ch, n, r, m) {
  const h = (r - 1) / 2, L = SHAPE[ch](n, h, m), out = [], NEAR = .86;
  const orbit = p => { const o = [p]; for (const f of L.sym) { const q = f(p); if (o.every(a => far(a, q) > .02)) o.push(q); } return o; };
  const add = p => { const o = orbit(p); for (let i = 0; i < o.length; i++) for (let j = 0; j < i; j++) if (far(o[i], o[j]) < NEAR) return; if (o.every(a => out.every(b => far(a, b) >= NEAR))) out.push(...o); };
  const lines = L.s.map(([a, b]) => stroke(a, b, r));
  for (const rows of lines) for (const row of rows) row.forEach(add);
  if (L.dots) out.push(...L.dots);
  // where strokes meet, a lamp may be missing: look for places inside the strokes that are far from every lamp
  const ink = lines.flat(2), box = [Math.min(...ink.map(p => p[0])), Math.max(...ink.map(p => p[0]))];
  for (let y = 0; y <= n; y += .25) for (let x = box[0]; x <= box[1]; x += .25) { const p = [x, y]; if (L.s.some(([a, b]) => inside(p, a, b, h)) && out.every(q => far(p, q) > 1.04)) add(p); }
  return { pts: out, w: L.w };
}
function inside(p, a, b, h) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l; return t >= 0 && t <= l && Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / l <= h + .02; }

const KERN = { EX: -.45, LE: -.1, AL: -.1, KY: -.4, TZ: -.2, KA: -.5, AM: -.15, ET: -.2, ZK: -.1 };
// Lines of text: points [x, y, which letter, how far along], centred on the origin, in units; and the size of it all.
export function write(lines, n, r, { wide = n, gap = r > 2 ? 4 : 3, space = wide * .72, lead = n + wide * .55, left = false } = {}) {
  const drawn = {}, rows = lines.map(text => {
    let x = 0; const pts = [], marks = [];
    [...text].forEach((ch, i) => {
      if (ch === " ") { x += space; return; }
      const prev = text[i - 1]; if (i && prev !== " ") x += gap * (1 + (KERN[prev + ch] || 0) * .4);
      const g = drawn[ch] ||= letter(ch, n, r, wide); marks.push([x, x + g.w]); for (const p of g.pts) pts.push([p[0] + x, p[1], marks.length - 1]); x += g.w;
    });
    return { pts, w: x, letters: marks.length };
  });
  const w = Math.max(...rows.map(l => l.w)), h = n + (rows.length - 1) * lead, out = []; let first = 0;
  rows.forEach((l, i) => { const ox = left ? -w / 2 : -l.w / 2, oy = h / 2 - n - i * lead; for (const p of l.pts) out.push([p[0] + ox, p[1] + oy, p[2] + first]); first += l.letters; });
  return { pts: out, w, h, letters: first };
}
