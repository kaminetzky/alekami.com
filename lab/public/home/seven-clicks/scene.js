// Puts the airport and the land round it into a window of any shape. Upright windows get ALEX over KAMINETZKY.
import { layout, lamps, random, C, K } from "./airport.js";
import { camera, painted, aim, project, ground } from "./view.js";

const RAD = Math.PI / 180;
export const REACH = { turn: 11 * RAD, tilt: 5 * RAD };    // how far a visitor can look round

export function compose(W, H, side = 0) {
  const tall = W < H * .82, w = tall ? Math.min(.915 * W, .6 * H) : Math.min(.86 * W, 2.3 * H, W - 2 * side - 70);
  const rows = tall ? [{ text: "ALEX", U: 1090, H: 2900, y: 2560 }, { text: "KAMINETZKY", U: 400, H: 1850, y: 0 }] : [{ text: "ALEX KAMINETZKY", U: 500, H: 2150, y: 0 }];
  // We stand in front of the middle, a breath to one side: seen quite straight on, an airport looks like a sign.
  const tilt = (tall ? 47.5 : 38) * RAD, rest = -.02, cy = H * (tall ? .472 : .53), hy = H * (tall ? .155 : .18), f = w * (tall ? 2.4 : 1.9), over = tall ? 70 : 80;
  const span = layout(rows, over).box, plan = layout(rows, over, painted({ m: (span[2] - span[0]) / w, f, far: w * (tall ? 10 : 19), tilt, turn: rest })), { strokes, letters, box } = plan;
  const cam = camera({ W, H, w, cy, hy, tilt, turn: rest, f, ends: strokes.flatMap(s => [[s.x0, s.y0], [s.x1, s.y1]]), u0: box[3] + 300 });

  // Places are given in the picture: x across the window, v from the horizon (0) to the top of the name (1), or below the name from 1 to 2.
  const top = tall ? .325 * H : .43 * H, foot = tall ? .67 * H : .635 * H, p = {};
  const at = (x, v) => { ground(cam, x * W, v <= 1 ? hy + v * (top - hy) + .6 : foot + (v - 1) * (H - foot), p); return [p.x, p.y]; };

  // Taxiways: one along the foot of every line of letters, with a link to every runway that ends there.
  const taxi = [], find = c => letters.find(l => l.c === c);
  for (let row = 0; row < rows.length; row++) {
    const feet = strokes.filter(s => s.letter.row === row && s.ty > .5 && s.y0 < s.letter.y + 10).sort((a, b) => a.x0 - b.x0), low = Math.min(...feet.map(s => s.y0)) - 200, down = s => [s.x0 - s.tx / s.ty * (s.y0 - low), low], n = feet.length - 1;
    taxi.push([[feet[0].x0, feet[0].y0], down(feet[0]), down(feet[n]), [feet[n].x0, feet[n].y0]]);
    for (const s of feet.slice(1, n)) taxi.push([[s.x0, s.y0], down(s)]);
  }
  // The apron with its hangars lies below the taxiway: under the gap between the two words, or under the first A. way: how an
  // airplane gets there from the runway in use, first the place where it leaves the runway, last its stand.
  const k = find("K"), run = k.strokes[0], low = k.y - 210, x = tall ? k.x + 1.92 * k.U : find(" ").x, y = low - 190, apron = { x, y, w: 270, h: 130 };
  const way = [[run.x0, run.y0 + 40], [run.x0 - run.tx / run.ty * 210, low], [x + 80, low], [x + 80, y + 20], [x + 20, y + 20]];
  for (const m of [-80, 80]) taxi.push([[x + m, low], [x + m, y + 62]]);
  const approach = tall ? [{ s: find("T").strokes[0], kind: "ALSF" }] : [{ s: find("I").strokes[0], kind: "ALSF" }, { s: find("A").strokes[0], kind: "MALSR" }];
  const all = lamps(plan, { taxi, approach }), add = (x, y, z, c, i, k = K.always, r = rnd()) => all.push({ x, y, z, ax: 0, ay: 0, f: c, b: c, i, o: 1, k, r }), rnd = random(23);

  // Floodlights along the back of the apron.
  for (let i = 0; i < 5; i++) add(apron.x - 104 + i * 52, apron.y - 62, 14, C.warm, .7);
  // A small town far left: streets, crowded in the middle, most of them still under sodium light.
  const [tx, ty] = at(tall ? .13 : .1, tall ? .2 : .17), size = tall ? 900 : 1000, town = [tx, ty, size];
  for (let i = 0; i < (tall ? 18 : 30); i++) {
    const off = (rnd() + rnd() - 1) * size * 1.1, len = size * (1.5 - Math.abs(off) / size) * (.4 + .7 * rnd()), mid = (rnd() - .5) * size * .5, a = .5 + i % 2 * 1.57;
    for (let t = -len; t < len; t += 62) {
      if (rnd() < .3) continue;
      const x = t + mid, c = rnd() < .74 ? C.sodium : C.warm, near = Math.exp(-.8 * (x * x + off * off) / (size * size));
      add(tx + (Math.cos(a) * x - Math.sin(a) * off) * 1.5, ty + Math.sin(a) * x + Math.cos(a) * off, 6, c, (.02 + .2 * rnd() ** 4) * (.25 + near));
    }
  }
  // Villages, thinner the nearer they are, and a few farms in the dark in front.
  for (let v = 0; v < 18; v++) { const x = rnd(), y = .02 + .4 * rnd() ** 1.7, n = 1 + rnd() * rnd() * 9; for (let i = 0; i < n; i++) add(...at(x + (rnd() - .5) * .024, y + (rnd() - .5) * .016), 6, rnd() < .6 ? C.sodium : C.warm, .025 + .16 * rnd() ** 3); }
  // In front of the airport the places are given from its last taxiway (0) down to the edge of the window (1).
  const base = project(cam, 0, low, 0, p).y, put = (x, v) => (ground(cam, x * W, base + v * (H - base), p), [p.x, p.y]);
  for (const [x, v] of tall ? [[.83, .17], [.44, .43]] : [[.8, .11], [.965, .02], [.2, .61]]) add(...put(x, v), 6, [1, .7, .36], .5);
  // One country road passes the airport, with lamps only where the way to the terminal leaves it.
  const [gx, gy] = [apron.x - 60, apron.y - 210], road = line(tall
    ? [put(-.15, .57), put(-.03, .39), put(.08, .2), [gx, gy], put(.40, .15), put(.60, .285), put(.80, .31), put(1.05, .23), put(1.2, .19)]
    : [put(-.02, 1.17), put(.035, .8), put(.115, .5), put(.20, .26), [gx, gy], put(.42, .165), put(.56, .23), put(.72, .205), put(.86, .34), put(1.02, .44), put(1.15, .44)]), roads = [road, [[gx, gy], [gx + 6, apron.y - 100]]];
  for (let i = -4; i <= 4; i++) { const q = road.reduce((b, r) => Math.abs(r[0] - gx - i * 62) < Math.abs(b[0] - gx - i * 62) ? r : b); add(gx + i * 62, q[1] + 9, 8, C.sodium, .3 - .03 * Math.abs(i)); }
  // What stands in the sky has a direction: across from the middle of the window and up from the horizon, in window heights.
  const aside = -Math.tan(rest) * cam.f / H, across = k => k * W / H + aside;
  for (let i = 0; i < 17; i++) add(across(rnd() * 1.6 - .8), .045 + .3 * rnd() ** .7, 0, [.78, .88, 1], .02 + .07 * rnd() ** 2, K.star);

  const river = line((tall
    ? [[.6, 0], [.655, .02], [.585, .07], [.71, .15], [.695, .25], [.86, .33], [1.1, .4], [1.35, .5]]
    : [[.632, 0], [.66, .015], [.622, .04], [.668, .075], [.722, .09], [.7, .135], [.742, .2], [.812, .2], [.848, .265], [.826, .35], [.872, .45], [.95, .45], [1.05, .63], [1.2, .7]]).map(q => at(...q)));

  // The moon, a day or two old: its place, its radius, how much of it is lit.
  const moon = [across(tall ? .30 : .335), tall ? .083 : .098, Math.max(.0088 * Math.min(1, cam.f / H / 2.2), 6 / H), .1];

  // The volcano behind the town: place, height, width. And where the sun went down.
  const glow = across(.12), peak = [across(tall ? -.27 : -.295), tall ? .036 : .056, tall ? .082 : .13];

  // The mist in front: how high it lies, as a share of the way down to the ground from where we stand, and where it begins and is thickest.
  const home = [cam.d * cam.k * cam.ts, -cam.d * cam.k * cam.tk], below = v => box[1] - at(.5, v)[1], deck = { home, at: .86, high: .14 * cam.z, size: tall ? 9000 : 8000, edge: [box[2], box[1], below(tall ? 1.10 : 1.14), below(tall ? 1.75 : 1.8)] };

  // The piece of land that can come into view, for the map of it.
  const map = [1e9, 1e9, -1e9, -1e9];
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { aim(cam, rest + a * (REACH.turn + .08), tilt + b * (REACH.tilt + .01)); for (let i = 0; i <= 8; i++) for (const y of [cam.horizon + 1, H]) { ground(cam, i / 8 * W, y, p); map[0] = Math.min(map[0], p.x); map[1] = Math.min(map[1], p.y); map[2] = Math.max(map[2], p.x); map[3] = Math.max(map[3], p.y); } }
  aim(cam, rest, tilt);
  return { tall, plan, cam, tilt, rest, top, lamps: all, taxi, roads, apron, run, way, river, town, map, beacon: [apron.x + 165, apron.y - 70], moon, peak, glow, deck };
}

// A smooth line through the points.
function line(p) {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < 16; k++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], t = k / 16;
    out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  return out;
}
