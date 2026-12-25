// The country that has to be learned: where the camera stands, forty strokes that spell the name, and the hills around them.
// Metres: x to the right, y away from the eye, z up. The eye looks level through a shifted lens, so cliffs stay upright in the picture.
(() => {
const PER = 5;                 // planes per unit: a level top and four sides (hills use what they need)

// Letters, one unit high, drawn as they are seen on the screen. w: width, s: thickness of a stem, b: thickness of a bar.
const quad = (x0, x1, y0, X0, X1, y1) => [[x0, y0], [x1, y0], [X1, y1], [X0, y1]];
const LETTERS = {
  A: (w, s, b) => [quad(0, s * .92, 0, w / 2 - s * .54, w / 2 + s * .34, 1), quad(w - s * .92, w, 0, w / 2 - s * .34, w / 2 + s * .54, 1), quad(s * .6, w - s * .6, .14, s * .72, w - s * .72, .14 + b * .78)],
  L: (w, s, b) => [quad(0, s, 0, 0, s, 1), quad(0, w, 0, 0, w, b)],
  E: (w, s, b) => [quad(0, s, 0, 0, s, 1), quad(0, w, 0, 0, w, b), quad(0, w * .93, .5 - b / 2, 0, w * .93, .5 + b / 2), quad(0, w, 1 - b, 0, w, 1)],
  X: (w, s) => [quad(0, s * 1.12, 0, w - s * 1.12, w, 1), quad(w - s * 1.12, w, 0, 0, s * 1.12, 1)],
  K: (w, s) => [quad(0, s, 0, 0, s, 1), quad(s * .3, s * 1.35, .28, w - s * 1.18, w, 1), quad(w - s * 1.1, w + s * .04, 0, .444 * w - s * .2, .444 * w + s * .6, .6)],
  M: (w, s) => [quad(0, s, 0, 0, s, 1), quad(w - s, w, 0, w - s, w, 1), quad(w / 2 - s * .46, w / 2 + s * .46, .12, 0, s * 1.08, 1), quad(w / 2 - s * .46, w / 2 + s * .46, .12, w - s * 1.08, w, 1)],
  I: (w, s) => [quad(0, s, 0, 0, s, 1)],
  N: (w, s) => [quad(0, s, 0, 0, s, 1), quad(w - s, w, 0, w - s, w, 1), quad(w - s * 1.1, w, 0, 0, s * 1.1, 1)],
  T: (w, s, b) => [quad(0, w, 1 - b, 0, w, 1), quad(w / 2 - s / 2, w / 2 + s / 2, 0, w / 2 - s / 2, w / 2 + s / 2, 1)],
  Z: (w, s, b) => [quad(0, w, 1 - b, 0, w, 1), quad(0, w, 0, 0, w, b), quad(0, s * 1.2, b * .3, w - s * 1.2, w, 1 - b * .3)],
  Y: (w, s) => [quad(w / 2 - s / 2, w / 2 + s / 2, 0, w / 2 - s / 2, w / 2 + s / 2, .5), quad(w / 2 - s / 2, w / 2 + s * .5, .36, 0, s * 1.14, 1), quad(w / 2 - s * .5, w / 2 + s / 2, .36, w - s * 1.14, w, 1)],
};
const WIDTH = { A: 1.1, L: .8, E: .83, X: 1.02, K: 1, M: 1.24, I: 0, N: 1, T: .9, Z: .92, Y: 1.02 };

// A line of letters set to a width: strokes in pixels of the screen. pull: how much narrower the far side is than the near one.
function line(text, { left, right, top, foot, stem, bar, gap, space, pull }) {
  const high = foot - top, s = stem, n = text.length;
  let fixed = 0, share = 0;
  [...text].forEach((c, i) => { if (c === " ") fixed += space; else { if (c === "I") fixed += s; else share += WIDTH[c]; if (i && text[i - 1] !== " ") fixed += gap; } });
  const unit = (right - left - fixed) / share, out = [], mid = (left + right) / 2;
  let x = left;
  for (let i = 0; i < n; i++) {
    const c = text[i];
    if (c === " ") { x += space; continue; }
    if (i && text[i - 1] !== " ") x += gap;
    const w = c === "I" ? s : unit * WIDTH[c];
    for (const q of LETTERS[c](w, s, bar / high)) out.push(q.map(([u, v]) => [mid + (x + u - mid) * (1 - pull * v), foot - v * high]));
    x += w;
  }
  return out;
}

// How the poster is laid out at any size. Everything is decided on the screen, then put on the ground below it.
// safe, low: what a notch takes at the sides and a bar at the foot.
function layout(W, H, safe = 0, low = 0) {
  const tall = W / H < .95, k = tall ? Math.min(W / 390, H / 700) : Math.min(W / 1440, H / 640), cx = W / 2;
  const L = { W, H, tall, k, cx };
  if (tall) {
    const m = W * .042;
    L.hy = Math.round(H * .15); L.f = W * 1.25;
    const top = L.hy + H * .125, a = H * .185, gap = H * .065, b = H * .135;
    L.lines = [["ALEX", { left: m, right: W - m, top, foot: top + a, stem: W * .083, bar: a * .2, gap: W * .03, space: 0, pull: .05 }],
      ["KAMINETZKY", { left: m, right: W - m, top: top + a + gap, foot: top + a + gap + b, stem: W * .0325, bar: b * .165, gap: W * .0145, space: 0, pull: .035 }]];
    L.eye = 150; L.rise = 6; L.mid = top + a + gap / 2;
  } else {
    const m = Math.max(W * .043, safe + 12), high = Math.min(W * .148, H * .3);
    L.hy = Math.round(H * .145); L.f = W * .46;
    const top = L.hy + H * .2;
    L.lines = [["ALEX KAMINETZKY", { left: m, right: W - m, top, foot: top + high, stem: W * .0215, bar: high * .165, gap: W * .0125, space: W * .038, pull: .04 }]];
    L.eye = 200; L.rise = 8; L.mid = top + high * .5;
  }
  // The links are two more mesas, near the eye. Their tops are upright rectangles on the screen, so that plain words can lie on them.
  const high = tall ? Math.max(52, Math.round(50 * k)) : Math.max(46, Math.round(50 * k)), wide = tall ? Math.round((W * .916 - W * .035) / 2) : Math.round(high * 3), x = tall ? Math.round(W * .042) : Math.round(Math.max(W * .043, safe + 12)), y = Math.round(H - high - (tall ? Math.max(34, H * .055) : Math.max(26, H * .06)) - low);
  L.links = [0, 1].map(i => [x + i * (wide + (tall ? Math.round(W * .035) : Math.round(high * .45))), y, wide, high]);
  // One metre of the aircraft in metres of the land. It is drawn larger than life, and so are its speed, its turns and its height, so that all of it fits together.
  L.line = down(L, cx, L.mid)[1]; L.size = (tall ? W * .047 : W * .0248) * L.line / L.f / 10.7; L.circles = tall ? 1 : 2; L.up = 50 * (tall ? .8 : 1);
  L.press = (tall ? 66 : 110) * k;                             // how much of the land a finger covers
  L.ratio = Math.min(Math.max(globalThis.devicePixelRatio || 1, 1.5), 3, Math.sqrt((tall ? 3e6 : 5.2e6) / (W * H)));
  L.foot = L.lines.at(-1)[1].foot; L.head = L.lines[0][1].top;
  const n = tent(COUNTRY[tall ? "tall" : "wide"][0].p.map(([u, v]) => down(L, u * W, L.hy + v * (H - L.hy))), COUNTRY[tall ? "tall" : "wide"][0].at.map(([u, v]) => down(L, u * W, L.hy + v * (H - L.hy))), COUNTRY[tall ? "tall" : "wide"][0].h)[2], l = Math.hypot(n[0], n[1], 1);
  L.foot3 = [-n[0] / l, -n[1] / l, 1 / l];                   // which way the land at the foot of the window faces
  return L;
}
// The point of the land at height z that is seen at a point of the screen, and back.
const down = (L, sx, sy, z = 0) => { const y = L.f * (L.eye - z) / (sy - L.hy); return [(sx - L.cx) * y / L.f, y]; };
const seen = (L, x, y, z) => [L.cx + L.f * x / y, L.hy + L.f * (L.eye - z) / y];

// Side planes through the edges of a convex outline at height h, falling outwards with a slope.
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
function sides(p, h, slope) {
  return p.map((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * slope, ny = (b[0] - a[0]) / l * slope; return [nx, ny, h - nx * a[0] - ny * a[1]]; });
}
// Planes through the edges of an outline on the plain and points above it, one for every edge.
function tent(p, tops, h) {
  const turn = area(p) < 0 ? -1 : 1;
  return p.map((a, i) => { const b = p[(i + 1) % p.length], [x, y] = tops[i % tops.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) * turn, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, m = h / (nx * (x - a[0]) + ny * (y - a[1])); return [nx * m, ny * m, -(nx * a[0] + ny * a[1]) * m]; });
}

// Hills and mesas, drawn on the screen too: u across (0 to 1), v from the horizon (0) to the foot of the window (1).
// at + h: a tent with its top there. h alone: a mesa with a level top. up: its top is that part of the window's height above the horizon.
const COUNTRY = {
  wide: [
    { p: [[-.6, .60], [.80, .80], [1.35, 2.4], [-1.6, 2.4]], at: [[.62, .95], [.62, .95], [.02, .74], [.02, .74]], h: 8 },
    { p: [[.43, .665], [1.6, .57], [2.6, 2.4], [.36, 2.4]], at: [[1.12, .70], [1.12, .70], [.60, .80], [.60, .80]], h: 11 },
    { p: [[-.5, .115], [.28, .10], [.47, .20], [.2, .262], [-.5, .25]], at: [[.17, .135]], h: 16 },
    { p: [[.40, .10], [1.3, .09], [1.4, .27], [.74, .25]], at: [[.80, .125]], h: 18 },
    { p: [[-.06, .125], [.085, .118], [.105, .142], [.06, .165], [-.06, .16]], h: 34, m: 1.8 },
    { p: [[.865, .15], [.955, .142], [.985, .165], [.93, .185], [.875, .178]], h: 26, m: 1.9 },
    { p: [[-.03, .022], [.10, .022], [.10, .016], [-.03, .016]], up: .012, m: 1.3 }, { p: [[.115, .022], [.21, .022], [.21, .016], [.12, .016]], up: .020, m: 5 },
    { p: [[.10, .022], [.225, .022], [.225, .016], [.11, .016]], up: .002, m: .55 },
    { p: [[.615, .026], [.735, .026], [.735, .02], [.62, .02]], up: .036, m: 6 }, { p: [[.595, .026], [.755, .026], [.755, .019], [.60, .019]], up: .006, m: .6 },
    { p: [[.80, .026], [.822, .026], [.822, .022], [.802, .022]], up: .050, m: 8 }, { p: [[.79, .026], [.835, .026], [.835, .02], [.79, .02]], up: .008, m: .7 },
  ],
  tall: [
    { p: [[-1.6, .62], [.95, .76], [1.9, 2.4], [-3, 2.4]], at: [[.55, .90], [.55, .90], [-.1, .73], [-.1, .73]], h: 5 },
    { p: [[.35, .69], [2.6, .58], [3.6, 2.4], [.30, 2.4]], at: [[1.25, .70], [1.25, .70], [.58, .79], [.58, .79]], h: 5 },
    { p: [[-.6, .06], [.45, .055], [.75, .10], [-.5, .125]], at: [[.25, .07]], h: 14 },
    { p: [[.80, .062], [1.1, .06], [1.1, .078], [.84, .08]], h: 34, m: 1.9 },
    { p: [[.04, .022], [.27, .022], [.27, .017], [.05, .017]], up: .022, m: 5 }, { p: [[0, .022], [.32, .022], [.32, .016], [0, .016]], up: .002, m: .6 },
    { p: [[.70, .024], [.745, .024], [.745, .021], [.70, .021]], up: .032, m: 8 }, { p: [[.67, .024], [.78, .024], [.78, .019], [.67, .019]], up: .004, m: .7 },
  ],
};

// The land as it should become: a list of units, each the lowest of its planes, z = a x + b y + c. The land is the highest unit.
// With dice it is the blunt land to begin with: every wedge low, gentle, turned and a little off its place.
const CLIFF = 4;
function country(L, dice, off = 1) {
  const units = [], r = n => dice ? (dice() * 2 - 1) * n * off : 0, k = L.k;
  const add = (kind, high, p, planes) => { if (area(p) < 0) p = [...p].reverse(); units.push({ kind, high, outline: p, planes: planes(p) }); };
  const move = (p, turn, dx, dy, small) => {                 // on the screen, about the middle
    const c = [0, 1].map(i => p.reduce((s, q) => s + q[i], 0) / p.length), C = Math.cos(turn) * small, S = Math.sin(turn) * small;
    return p.map(([x, y]) => [c[0] + dx + (x - c[0]) * C - (y - c[1]) * S, c[1] + dy + (x - c[0]) * S + (y - c[1]) * C]);
  };
  for (const [text, set] of L.lines) for (const q of line(text, set)) {
    const h = dice ? L.rise * (.42 + r(.2)) : L.rise, s = set.stem, p = move(q, r(.42 * s / (set.foot - set.top)), r(.17 * s), r(.15 * s), dice ? .92 : 1).map(([x, y]) => down(L, x, y, h));
    add("name", L.rise, p, p => [[0, 0, h], ...sides(p, h, dice ? h * L.f / (p[0][1] * s * .42) : CLIFF)]);
  }
  for (const [x, y, w, h] of L.links) { const p = [[x, y + h], [x + w, y + h], [x + w, y], [x, y]].map(([a, b]) => down(L, a, b, L.rise)); add("link", L.rise, p, p => [[0, 0, L.rise], ...sides(p, L.rise, CLIFF)]); }
  const at = ([u, v]) => down(L, u * L.W, L.hy + v * (L.H - L.hy));
  for (const h of COUNTRY[L.tall ? "tall" : "wide"]) {
    const small = dice && !h.up ? .62 + r(.1) : 1, du = r(.02), dv = r(.006), p = h.p.map(q => at(h.up ? q : [q[0] + du, q[1] + dv]));
    if (h.at) add("hill", h.h, p, () => tent(p, h.at.map(q => at([q[0] + du * 2, q[1] + dv])), h.h * small));
    else { const z = h.up ? L.eye + h.up * L.H * p[0][1] / L.f : h.h * small; add(h.up ? "far" : "mesa", h.up ? z : h.h, p, p => [[0, 0, z], ...sides(p, z, h.m * (dice && !h.up ? .5 : 1))]); }
  }
  return units;
}

// The visible sides of one unit: for every plane the convex polygon where it is the lowest one, cut out of a large square.
const cut = (p, a, b, c) => {            // keeps a x + b y + c >= 0; every corner remembers which plane made the edge that starts there
  const out = [];
  for (let i = 0; i < p.length; i++) {
    const P = p[i], Q = p[(i + 1) % p.length], s = a * P[0] + b * P[1] + c, t = a * Q[0] + b * Q[1] + c;
    if (s >= 0) out.push(P);
    if (s >= 0 !== t >= 0) { const r = s / (s - t); out.push([P[0] + (Q[0] - P[0]) * r, P[1] + (Q[1] - P[1]) * r, s >= 0 ? cut.by : P[2]]); }
  }
  return out;
};
function facets(planes, floor = -4, reach = 60000) {
  return planes.map((p, i) => {
    let poly = [[-reach, -reach, -1], [reach, -reach, -1], [reach, reach, -1], [-reach, reach, -1]];
    cut.by = -1; poly = cut(poly, p[0], p[1], p[2] - floor);
    for (let j = 0; j < planes.length && poly.length; j++) if (j !== i) { const q = planes[j]; cut.by = j; poly = cut(poly, q[0] - p[0], q[1] - p[1], q[2] - p[2]); }
    return poly.length > 2 ? poly.map(([x, y, e]) => [x, y, p[0] * x + p[1] * y + p[2], e]) : [];
  });
}
globalThis.LAND = { PER, layout, line, country, facets, down, seen };
})();
