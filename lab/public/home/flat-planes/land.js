// The country that has to be learned: where the eye is, forty strokes that spell the name, and the land around them.
// Everything is in metres: x to the right, y away from the eye, z up. The letters are 240 m long and 30 m high, and we look down at them from 1200 m.
(() => {
const DEG = Math.PI / 180, RISE = 30, CLIFF = 7, FLOOR = -60, PLAIN = .50, NEAR = .38;        // PLAIN, NEAR: the ink of the ground under the second word and under the first
const SUN = { high: .8 * DEG, turn: 58 * DEG };             // turn: from the left edge towards the back
const sun = [-Math.cos(SUN.turn) * Math.cos(SUN.high), Math.sin(SUN.turn) * Math.cos(SUN.high), Math.sin(SUN.high)];
const TO = [-Math.cos(SUN.turn), Math.sin(SUN.turn)], SLOPE = Math.tan(SUN.high);

// Letters, one unit high and w wide. s: thickness of a stem, b: of a bar. Every stroke ends flush inside its neighbours, so that no splinter sticks out.
const quad = (x0, x1, y0, X0, X1, y1) => [[x0, y0], [x1, y0], [X1, y1], [X0, y1]];
const LETTERS = {
  A: (w, s, b) => [quad(0, s * 1.06, 0, w / 2 - s * .58, w / 2 + s * .3, 1), quad(w - s * 1.06, w, 0, w / 2 - s * .3, w / 2 + s * .58, 1), quad(s * .7, w - s * .7, .17, s * .85, w - s * .85, .17 + b * .92)],
  L: (w, s, b) => [quad(0, s, 0, 0, s, 1), quad(0, w, 0, 0, w, b)],
  E: (w, s, b) => [quad(0, s, 0, 0, s, 1), quad(0, w, 0, 0, w, b), quad(0, w * .92, .5 - b / 2, 0, w * .92, .5 + b / 2), quad(0, w, 1 - b, 0, w, 1)],
  X: (w, s) => [quad(0, s * 1.2, 0, w - s * 1.2, w, 1), quad(w - s * 1.2, w, 0, 0, s * 1.2, 1)],
  K: (w, s) => [quad(0, s, 0, 0, s, 1), quad(s * .4, Math.max(s * 1.62, .75 * (w - s) + .01), .27, w - s * 1.24, w, 1), quad(w - s * 1.2, w + s * .06, 0, .42 * w - s * .16, .42 * w + s * .72, .62)],
  M: (w, s) => [quad(0, s, 0, 0, s, 1), quad(w - s, w, 0, w - s, w, 1), quad(w / 2 - s * .36, w / 2 + s * .36, .3, 0, s, 1), quad(w / 2 - s * .36, w / 2 + s * .36, .3, w - s, w, 1)],
  I: (w, s) => [quad(0, s, 0, 0, s, 1)],
  N: (w, s) => [quad(0, s, 0, 0, s, 1), quad(w - s, w, 0, w - s, w, 1), quad(w - s, w, 0, 0, s, 1)],
  T: (w, s, b) => [quad(0, w, 1 - b, 0, w, 1), quad(w / 2 - s / 2, w / 2 + s / 2, 0, w / 2 - s / 2, w / 2 + s / 2, 1 - b * .4)],
  Z: (w, s, b) => { const x = s * 1.28 - (w - s * 1.28) * b * .8 / (1 - b * 1.9); return [quad(0, w, 1 - b, 0, w, 1), quad(0, w, 0, 0, w, b), [[0, b], [x, b * .1], [w, 1 - b], [w - x, 1 - b * .1]]]; },      // the ends of the diagonal lie deep in the bars, else its cliff sticks out at the corner
  Y: (w, s) => [quad(w / 2 - s / 2, w / 2 + s / 2, 0, w / 2 - s / 2, w / 2 + s / 2, .5), quad(w / 2 - s * .4, w / 2 + s * .5, .37, 0, s * 1.2, 1), quad(w / 2 - s * .5, w / 2 + s * .4, .37, w - s * 1.2, w, 1)],
};
const WIDTH = { A: 1.12, L: .8, E: .84, X: 1.06, K: 1.03, M: 1.28, I: 0, N: 1.04, T: .92, Z: .94, Y: 1.06 };
// A row of letters on the ground, from the foot of the first letter in a direction. stem, bar, gap: in heights of a letter.
function row(text, { from, turn, long, unit = 0, high, stem, bar, gap }) {
  const e = [Math.cos(turn), Math.sin(turn)], n = [-e[1], e[0]]; let share = 0, used = 0, x = 0; const out = [];
  [...text].forEach((c, i) => { if (c === "I") used += stem; else share += WIDTH[c]; if (i) used += gap; });
  const u = unit || (long / high - used) / share;
  for (const c of text) { const w = c === "I" ? stem : u * WIDTH[c]; out.push(LETTERS[c](w, stem, bar).map(q => q.map(([a, b]) => [from[0] + (e[0] * (x + a) + n[0] * b) * high, from[1] + (e[1] * (x + a) + n[1] * b) * high]))); x += w + gap; }
  out.unit = u; out.gap = gap; return out;
}

// A plain camera, no tricks: it looks at the middle of the land from a distance. see: point of the land to the screen. down: point of the screen to the land at height z.
// How high the shade of the evening stands over a point of the land.
const shade = (evening, [x, y]) => evening + SLOPE * (x * TO[0] + y * TO[1]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function camera(W, H, f, dist, pitch, yaw = 0) {
  const p = pitch * DEG, y = yaw * DEG, C = Math.cos(p), S = Math.sin(p), c = Math.cos(y), s = Math.sin(y);
  const fwd = [s * C, c * C, -S], right = [c, -s, 0], up = [s * S, c * S, C], at = fwd.map(v => -v * dist), X = W / 2, Y = H / 2;
  const cam = { W, H, f, at, fwd, right, up, pitch, yaw,
    view: q => { const d = [q[0] - at[0], q[1] - at[1], q[2] - at[2]]; return [dot(d, right), dot(d, up), dot(d, fwd)]; },
    see: q => { const v = cam.view(q); return [X + f * v[0] / v[2], Y - f * v[1] / v[2], v[2]]; },
    down: (sx, sy, z = 0) => { const a = (sx - X) / f, b = (Y - sy) / f, d = [0, 1, 2].map(i => fwd[i] + right[i] * a + up[i] * b), t = (z - at[2]) / d[2]; return [at[0] + d[0] * t, at[1] + d[1] * t]; } };
  return cam;
}

// The desert as it is seen: every plane has one ink (0: where the sky glows, 1: the night) and its corners on the screen. u from 0 to 1 across, v in the parts of the picture:
// 0 the top, 1 the head of the name, 2 its foot, 3 the bottom. So no crease ever moves into the name. Each word stands on a plane of its own.
const COUNTRY = {
  wide: { planes: [
    [.05, [-.347,-1.585],[.764,-1.585],[.486,0],[.361,.119],[.208,.23],[-.347,.872]],
    [.17, [-.347,.872],[.208,.23],[.361,.119],[.444,.499],[.229,.777],[-.347,1.301]],
    [.24, [.361,.119],[.486,0],[.764,-1.585],[1.458,-1.585],[.903,0],[.813,.19],[.528,.475],[.444,.499]],
    [.31, [-.347,.872],[.208,.23],[.361,.119],[.486,0],[.389,.143],[.188,.333],[-.347,1.023]],
    [.38, [-.347,1.301],[.229,.777],[.444,.559],[.528,.475],[.813,.19],[.903,0],[1.458,-1.585],[1.458,.19],[1,.895],[.417,1.423],[-.347,1.645]],
    [.43, [.813,.19],[.903,0],[1.458,-1.585],[1.458,.19],[1,.895],[.417,1.423],[.569,.991]],
    [.54, [-.347,1.301],[.229,.777],[.174,1.079],[-.347,1.513]],
    [.49, [.229,.777],[.528,.475],[.326,.888],[.174,1.079]],
    [.47, [.528,.475],[.813,.19],[.569,.499],[.326,.888]],
    [.74, [.174,4.792],[.431,3],[.701,2.364],[1.458,1.489],[1.458,4.792]],
    [.85, [.25,4.792],[.528,3],[.736,2.444],[1.458,1.711],[1.458,4.792]],
    [.97, [.208,4.792],[.715,3],[1.458,1.89],[1.458,4.792]]],
    mesas: [
    [.1, [-.063,.016],[.042,-.055],[.104,.008],[.117,.174],[.078,.309],[-.063,.238]],
    [.1, [.067,-.02],[.129,.024],[.161,.119],[.115,.222],[.076,.198]],
    [.24, [.444,.055],[.497,-.016],[.55,.024],[.533,.182],[.486,.222],[.453,.158]],
    [.24, [.497,-.016],[.585,-.008],[.574,.087],[.533,.147]],
    [.3, [.606,.206],[.626,.174],[.637,.214],[.619,.262]],
    [.38, [.844,.055],[.932,-.079],[1.111,-.079],[1.111,.293],[.967,.349],[.876,.222]],
    [.38, [.786,.135],[.861,.03],[.903,.23],[.833,.277]],
    [.37, [.749,.349],[.776,.309],[.789,.365],[.772,.42],[.753,.412]]] },
  tall: { planes: [
    [.05, [-.769,-1.3],[1.077,-1.3],[.513,-.26],[.256,.087],[-.769,.485]],
    [.18, [-.769,.485],[.256,.087],[.513,-.26],[1.077,-1.3],[1.795,-1.3],[.846,.113],[.231,.616],[-.769,1.2]],
    [.38, [-.769,1.2],[.231,.616],[.846,.113],[1.795,-1.3],[2.308,-1.3],[2.308,.837],[1,1.353],[-.769,1.969]],
    [.52, [-.769,1.2],[.231,.616],[.846,.113],[.308,.715],[-.769,1.483]],
    [.76, [-.769,2.825],[.308,2.443],[2.308,1.548],[2.308,3.972],[-.769,3.972]],
    [.85, [-.769,2.885],[.436,2.498],[2.308,1.847],[2.308,3.972],[-.769,3.972]],
    [.95, [-.769,3.169],[2.308,2.317],[2.308,3.972],[-.769,3.972]]],
    mesas: [
    [.1, [-.1,.108],[.121,.065],[.269,.147],[.249,.243],[.1,.286],[-.1,.243]],
    [.3, [.815,.303],[.974,.234],[1.128,.26],[1.128,.555],[.944,.581],[.862,.451]],
    [.3, [.738,.364],[.872,.338],[.913,.485],[.79,.511]],
    [.36, [.672,.589],[.718,.559],[.746,.607],[.726,.659],[.682,.659]],
    [.18, [.503,.165],[.544,.139],[.564,.178],[.528,.217]]] },
};

// The picture for a window. left: where the K and the links begin. safe: what a notch takes at the right.
function layout(W, H, left, safe = 0) {
  const tall = W / H < .95, L = { W, H, tall, left }; let rows;
  if (tall) {
    const k = L.k = W / 390, wide = W - 2 * left; L.f = 710 * k; L.dist = 1300; L.pitch = 58; L.cam = camera(W, H, L.f, L.dist, L.pitch);
    const foot = Math.max(H * .566, H * .15 + 242 * k), a = L.cam.down(left, foot, RISE), b = L.cam.down(W - left - 1 * k, foot - wide * .055, RISE), turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const c = L.cam.down(left + 2 * k, foot - 129 * k, RISE), d = L.cam.down(W - left - 10 * k, foot - 129 * k - wide * .055, RISE);
    rows = [["ALEX", { from: c, turn, long: Math.hypot(d[0] - c[0], d[1] - c[1]), high: 260, stem: .2, bar: .17, gap: .075 }], ["KAMINETZKY", { from: a, turn, long: Math.hypot(b[0] - a[0], b[1] - a[1]), high: 170, stem: .125, bar: .125, gap: .075 }]];
    L.foot = foot; L.head = foot - 247 * k;
  } else {
    const low = H < 520, k = L.k = Math.min((W - left - Math.max(W * .061, safe + 14)) / 1268, H / 640); L.f = 1200 * k; L.dist = 1500; L.pitch = low ? 54 : 55; L.cam = camera(W, H, L.f, L.dist, L.pitch);
    const foot = H * (.752 - Math.max(0, H / L.f - .75) * .3), turn = 2.4 * DEG, high = low ? 215 : 240, from = L.cam.down(left, foot, RISE), n = [-Math.sin(turn), Math.cos(turn)], set = { turn, high, stem: .16, bar: .15, gap: .115 };
    const second = { ...set, from, long: 1348 }, unit = row("KAMINETZKY", second).unit;
    rows = [["ALEX", { ...set, unit, from: from.map((v, i) => v + n[i] * high * 1.52) }], ["KAMINETZKY", second]];
    L.foot = foot; L.head = L.cam.see([...from.map((v, i) => v + n[i] * high * 2.52), RISE])[1] - 14 * k;
  }
  L.rows = rows.map(([text, set]) => row(text, set)); L.letters = L.rows.flat();
  L.at = (u, v) => [u * W, v < 1 ? v * L.head : v < 2 ? L.head + (v - 1) * (L.foot - L.head) : L.foot + (v - 2) * (H - L.foot)];
  // The evening is a plane that falls away from the sun as its light does. At the end it lies just under the letter that is nearest to the sun.
  const near = Math.max(...L.letters.flat(2).map(p => p[0] * TO[0] + p[1] * TO[1]));
  L.last = RISE - SLOPE * (near + 60); L.first = L.last - 5;
  // The circle of the aircraft beside the eye: its middle (to the right, ahead), how far below us, where on it the steady turn begins, and when (so that it comes into the picture when the last letter burns). best: the moment for a still picture.
  const wider = tall ? Math.max(0, Math.min(1, (W / H - .6) / .1)) : Math.max(0, Math.min(1, (W / H - 1.75) / .2)), slim = Math.max(0, Math.min(1, (W / H - 2) / .15));      // room for the circle: above the links of a tablet, below the edge of a low window. The whole aircraft stays in the picture, and so its flash is seen
  L.turn = tall ? { middle: [36 + 4 * wider, 110 + 20 * wider], below: 150 + 35 * wider, enter: -1.3, best: 14.4, steady: 6.8 } : { middle: [52 + 2 * wider, 152 + 5 * wider + 12 * slim], below: 192 + 12 * wider + 18 * slim, enter: -.35, best: 14.7, steady: 6.3 };
  L.glide = tall ? [-4, 3] : [-4, 3];                           // how far the eye is still away when the page opens: degrees to the side and down
  L.middle = L.letters.map(l => [0, 1].map(j => { const q = l.flat(); return q.reduce((s, p) => s + p[j], 0) / q.length; }));
  L.press = (tall ? 62 : 120) * L.k;
  L.ratio = Math.min(Math.max(globalThis.devicePixelRatio || 1, 1.5), 2, Math.sqrt(5.2e6 / (W * H)));
  return L;
}

// Side planes through the edges of a convex outline at height h, falling outwards with a slope.
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2, left = p => area(p) < 0 ? [...p].reverse() : p;
const sides = (p, h, slope) => p.map((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * slope, ny = (b[0] - a[0]) / l * slope; return [nx, ny, h - nx * a[0] - ny * a[1]]; });

// The forty strokes as they should become: each one the lowest of five planes z = a x + b y + c, a level top and four cliffs. The land is the highest stroke.
// With dice they are the beginning: every stroke whole, but a little turned, a little off its place and too low. The first word stands almost, the second one still lies deep in the shade of the evening.
function strokes(L, dice) {
  // Every error is between a third and the whole of its size: none so small that nobody sees it.
  const out = [], gap = L.rows[1].gap, r = n => { const u = dice() * 2 - 1; return n * (u + Math.sign(u) / 2) / 1.5; }, mean = p => [0, 1].map(j => p.reduce((s, a) => s + a[j], 0) / p.length);
  const put = ([turn, x, y], c) => { const a = r(turn), X = c[0] + r(x), Y = c[1] + r(y), C = Math.cos(a), S = Math.sin(a); return p => [X + (p[0] - c[0]) * C - (p[1] - c[1]) * S, Y + (p[0] - c[0]) * S + (p[1] - c[1]) * C]; };
  L.letters.forEach((letter, i) => { const first = i < 4, long = Math.hypot(...[0, 1].map(j => letter[0][3][j] - letter[0][0][j])), share = !dice ? 1 : first ? .93 : .3;
    const off = v => [v[0], v[1] * long, v[2] * long], whole = dice && !first ? put(off([.55 * gap, .25 * gap, .045]), mean(letter.flat())) : p => p, each = [0, 0, 0];      // the strokes of one letter stay together: a step in a joint would look like a cutting mistake and not like learning
    for (let q of letter) { q = left(q); const p = dice ? q.map(whole).map(put(each, mean(q))) : q;
      out.push({ kind: "name", letter: i, tone: first ? NEAR : PLAIN, outline: p, planes: [[0, 0, RISE * share], ...sides(p, RISE * share, CLIFF * share)] }); } });
  return out;
}
// What does not have to be learned: the planes of the desert, one over the other, and a few mesas of the same height as the letters.
function country(L) {
  const { planes, mesas } = COUNTRY[L.tall ? "tall" : "wide"], sky = (L.H / 2 - L.f * Math.tan(L.pitch * DEG)) * .6, on = (p, z) => left(p.map(([u, v]) => { const [x, y] = L.at(u, v); return L.cam.down(x, Math.max(sky, y), z); }));      // never above the horizon, which lies far outside the picture
  return [...planes.map(([tone, ...p]) => ({ kind: "land", tone, outline: on(p, 0) })), ...mesas.map(([tone, ...m]) => { const p = on(m, RISE); return { kind: "mesa", tone, outline: p, planes: [[0, 0, RISE], ...sides(p, RISE, CLIFF)] }; })];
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
function facets(planes, floor = FLOOR, reach = 30000) {
  return planes.map((p, i) => {
    let poly = [[-reach, -reach, -1], [reach, -reach, -1], [reach, reach, -1], [-reach, reach, -1]];
    cut.by = -1; poly = cut(poly, p[0], p[1], p[2] - floor);
    for (let j = 0; j < planes.length && poly.length; j++) if (j !== i) { const q = planes[j]; cut.by = j; poly = cut(poly, q[0] - p[0], q[1] - p[1], q[2] - p[2]); }
    return poly.length > 2 ? poly.map(([x, y, e]) => [x, y, p[0] * x + p[1] * y + p[2], e]) : [];
  });
}
globalThis.LAND = { DEG, RISE, PLAIN, shade, FLOOR, SLOPE, TO, sun, camera, layout, strokes, country, facets };
})();
