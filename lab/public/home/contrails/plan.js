// Where every flight goes and when. No drawing here and no memory: the whole sky is a function of the time.
// Metres, seconds and radians. The world is X right, Y up, Z away from the viewer. The picture is in CSS pixels, y down.

const DEG = Math.PI / 180;
export const LAPSE = 2;                      // two seconds up there pass in one second down here
export const SPEED = 250;                    // m/s, Mach 0.85 at 36,000 ft
export const PERIOD = 50, CLOSE = 6.4;       // seconds from one name to the next, and when the first one closes
export const SUN = 243 * DEG;                // compass direction of the Sun, which is already 4 degrees under the horizon

// The name has 40 straight strokes. Capitals in the proportions of Futura, one unit is the height of a capital, baseline at 0.
// First the space the letter keeps left and right, then its strokes. The last stroke is the one that makes the letter: it closes last.
const LETTERS = {
  A: [.01, .01, [0, 0, .43, 1], [.43, 1, .86, 0], [.137, .32, .723, .32]],
  L: [.13, .01, [0, 0, .43, 0], [0, 1, 0, 0]],
  E: [.13, .06, [0, 1, .49, 1], [0, .52, .45, .52], [0, 0, .49, 0], [0, 0, 0, 1]],
  X: [.02, .02, [0, 0, .67, 1], [.03, 1, .70, 0]],
  K: [.13, .01, [0, .34, .58, 1], [.2, .57, .63, 0], [0, 0, 0, 1]],
  M: [.07, .07, [.52, 0, .87, 1], [0, 0, .17, 1], [.87, 1, 1.04, 0], [.17, 1, .52, 0]],
  I: [.13, .13, [0, 0, 0, 1]],
  N: [.13, .13, [0, 0, 0, 1], [.72, 0, .72, 1], [0, 1, .72, 0]],
  T: [.02, .02, [0, 1, .6, 1], [.3, 1, .3, 0]],
  Z: [.05, .05, [.03, 1, .63, 1], [0, 0, .65, 0], [.63, 1, 0, 0]],
  Y: [.01, .01, [0, 1, .355, .47], [.71, 1, .355, .47], [.355, .47, .355, 0]],
};
function setLine(text, track) {
  const strokes = []; let x = 0, w = 0, first = true;
  for (const c of text) {
    if (c === " ") { x += .5; continue; }
    const [left, right, ...s] = LETTERS[c], wide = Math.max(...s.flatMap(k => [k[0], k[2]]));
    if (!first) x += left + track; first = false;
    s.forEach((k, i) => strokes.push({ last: i === s.length - 1, p: [x + k[0], k[1], x + k[2], k[3]] }));
    w = x + wide; x = w + right;
  }
  return { strokes, w };
}

// ---------- the view

// How high the strip of land is. The page takes this from the style sheet, which has the same rule. This copy is for the tests.
const strip = (W, H, safe) => (W > H ? Math.min(108, Math.max(72, H * .116)) : Math.min(138, Math.max(92, H * .136))) + safe.b * .5;

export function view(W, H, safe = { t: 0, r: 0, b: 0, l: 0 }, land = strip(W, H, safe)) {
  // a camera that looks up just so far that the horizon lies on the edge of the land
  const up = W <= H, look = SUN - (up ? 11 : 24) * DEG, hor = H - land, f = (up ? .5 : .6) * H, cx = W / 2, cy = H / 2;
  const pitch = Math.atan((hor - cy) / f), c = Math.cos(pitch), s = Math.sin(pitch);

  // the name: one line on a wide screen, two lines of the same width on an upright one
  const inner = W - safe.l - safe.r, mid = safe.l + inner / 2, strokes = [];
  const put = (line, cap, base) => {
    const x = mid - line.w * cap / 2;
    for (const { last, p: [a, b, c, d] } of line.strokes) strokes.push({ last, p: [x + a * cap, base - b * cap, x + c * cap, base - d * cap] });
  };
  let cap, w, h, top;
  if (up) {
    const first = setLine("ALEX", .1), second = setLine("KAMINETZKY", .06); w = Math.min(inner - 2 * Math.max(20, W * .06), H * .8);
    const big = w / first.w; cap = w / second.w; h = big + cap * 1.92; top = safe.t * .5 + (hor - safe.t * .5) * .43 - h / 2;
    put(first, big, top + big); put(second, cap, top + h);
  } else {
    const line = setLine("ALEX KAMINETZKY", .1); w = Math.min(inner * .82, H * 1.7);
    h = cap = w / line.w; top = hor * .43 - h / 2; put(line, cap, top + h);
  }

  // Pixels per metre at the name, chosen so that an airliner of 63 m is a speck with wings and never a toy. This is about twice as
  // large as it would look from the ground, so everything up there, heights and speeds too, is measured in metres twice as long.
  const scale = Math.min(9, Math.max(3.3, Math.max(cap, up ? 72 : 0) * .05)) / 63;
  const rise = y => c * (cy - y) / f + s;                                  // how steeply one looks up at that line, 0 on the horizon
  const alt = f * rise(top + h / 2) / scale;                               // so high is flight level 360
  const see = (X, Y, Z) => { const z = s * Y + c * Z; return [cx + f * X / z, cy - f * (c * Y - s * Z) / z, f / z]; };
  return {
    W, H, f, cx, cy, hor, pitch, look, cap, scale, strokes, up, box: [mid - w / 2, top, w, h],
    slim: Math.min(1, Math.max(.66, Math.sqrt(cap / 97))),                 // small letters need thinner trails
    sock: Math.round(W * (up ? .7 : .69)),                                 // the windsock stands under the brightest sky
    level: fl => alt * fl / 360,
    see,                                                                   // a place in the world: x, y and pixels per metre in the picture
    sky(x, y, h) { const k = h / Math.max(rise(y), .02); return [(x - cx) / f * k, h, (c - s * (cy - y) / f) * k]; },     // and back, for a known height
    far(az, el) {                                                          // something at an endless distance
      const X = Math.cos(el) * Math.sin(az - look), Y = Math.sin(el), Z = Math.cos(el) * Math.cos(az - look);
      return s * Y + c * Z > .05 ? see(X, Y, Z) : null;
    },
  };
}

// ---------- the flights

const hash = (a, b) => { let h = Math.imul(a + 1013, 374761393) ^ Math.imul(b + 77, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

// One flight: a straight line at one height, or from one height to another, from one point of the picture to another.
export function flight(v, p, end, fl, seed, h0 = v.level(fl), h1 = h0) {
  const a = v.sky(p[0], p[1], h0), d = v.sky(p[2], p[3], h1).map((b, i) => b - a[i]), len = Math.hypot(...d) || 1;
  // the wind is a little different at every level, which is what pulls the letters apart in the end
  const wind = [.5 + .5 * Math.sin(fl * .071), -.1 + .5 * Math.cos(fl * .093)];
  return { a, u: d.map(b => b / len), len, fl, seed, wind, high: (h0 + h1) / 2, t0: end - len / (SPEED * LAPSE), t1: end };
}
// Where it is so many metres after the start of its line, and where the trail is that it left there so many seconds ago.
export const place = (f, s) => f.a.map((a, i) => a + f.u[i] * s);
export const drift = (f, s, age) => { const [x, y, z] = place(f, s); return [x + f.wind[0] * age, y - Math.min(55, .8 * age), z + f.wind[1] * age]; };

// The rule of the airways: tracks from 000 to 179 degrees fly at odd levels, tracks from 180 to 359 at even ones.
export function levels(v, p) {
  const { u } = flight(v, p, 0, 360), track = v.look + Math.atan2(u[0], u[2]);
  return Math.sin(track) >= 0 ? [310, 330, 350, 370, 390, 410] : [300, 320, 340, 360, 380, 400];
}
// How close two flights at the same level ever come while both are in the picture.
export function apart(p, q) {
  const V = SPEED * LAPSE, t0 = Math.max(p.t0, q.t0) - 8, t1 = Math.min(p.t1, q.t1) + 12;
  const [dx, dz] = [0, 2].map(i => p.a[i] + p.u[i] * V * (t0 - p.t0) - q.a[i] - q.u[i] * V * (t0 - q.t0));
  const [vx, vz] = [0, 2].map(i => (p.u[i] - q.u[i]) * V), vv = vx * vx + vz * vz;
  const t = vv < 1e-6 ? 0 : Math.min(Math.max(-(dx * vx + dz * vz) / vv, 0), Math.max(0, t1 - t0));
  return Math.hypot(dx + vx * t, dz + vz * t);
}
// Forty flights for one name, in the order of its strokes. The last strokes, one for every letter, close within a quarter of a second.
export function round(v, n) {
  const close = CLOSE + n * PERIOD, out = [], all = [], [, top, , high] = v.box;
  const plan = v.strokes.map(({ p: [a, b, c, d], last }, i) => {
    // Everybody leaves by the shorter way, so that nobody crosses the finished name for long: horizontal lines are flown to the
    // nearer side, and where the name has two lines the upper one is flown upward and the lower one toward the horizon.
    const rises = v.up ? (b + d) / 2 < top + high * .65 : (i + n) % 2 !== 0;
    const r = hash(i, n), ahead = b === d ? c > a === a + c > v.W : d < b === rises;
    return { i, last, p: ahead ? [a, b, c, d] : [c, d, a, b], end: close - (last ? .25 * r : .5 + 3.6 * r ** .8) };
  });
  // The last ones choose first. Everybody takes the level with the most room around it, or comes a little earlier if there is none.
  for (const { i, last, p, end } of plan.sort((a, b) => b.end - a.end)) {
    let best, room = -1;
    for (let early = 0; room < 500 && early < (last ? 1 : 5); early++) for (const fl of levels(v, p)) {
      const f = flight(v, p, end - early * .25, fl, i + 41 * (n + 2)), d = Math.min(1e5, ...out.filter(o => o.fl === fl).map(o => apart(f, o)));
      if (d > room) { room = d; best = f; }
    }
    out.push(best); all[i] = best;
  }
  return all;
}
// One more, for whoever drew a line. A level flight from the horizon to the top of the sky would begin as a dot that hardly moves and
// end as a giant. So close to the horizon they fly lower, and where that is not enough they climb or descend a few degrees.
export function visitor(v, p, start, seed) {
  const all = levels(v, p), fl = all[Math.floor(hash(seed, 9) * all.length)], near = [[p[0], p[1]], [p[2], p[3]]].map(([x, y]) => v.see(...v.sky(x, y, 1))[2]);
  const low = Math.min(...near), high = Math.max(...near), g = Math.min(1, Math.log(5.5) / Math.log(high / low));     // never more than 5 or 6 times as large
  const k = Math.min(low ** g / (.75 * v.scale), v.level(fl) / high ** (1 - g)), f = flight(v, p, 0, fl, seed, ...near.map(n => k * n ** (1 - g)));
  return { ...f, t0: start, t1: start - f.t0 };
}
