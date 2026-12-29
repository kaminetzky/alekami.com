// The compositions: where the letters, the river, the roads and the lights of the towns lie in the picture. There are three drawings,
// for a wide window, an upright phone and a phone on its side. Every other window shows one of them, larger or smaller.
import { layout, lamps, random, C, K } from "./airport.js";
import { camera, project } from "./view.js";

const FORMATS = {
  wide: {
    W: 1440, H: 900, name: [84, 1354], cx: 764, hy: 212, f: 1500, h: 457.2, high: 500, use: "T", unit: 1, blue: 58, taxi: 12, pitch: 5.4, pool: 25, fade: 1.4, star: 20, craft: { u: 1, down: 300, from: .945, big: [1.62, 1.3] },
    rows: [{ text: "ALEX KAMINETZKY", quad: [[84, 574], [1354, 548], [1317, 396], [126, 405]], wide: 22.86, gap: .72, bar: [46, 71, 112] }],
    port: [[26, 628], [66, 490], [106, 372], [560, 360], [1010, 356], [1330, 362], [1382, 480], [1428, 600], [900, 628], [660, 646], [340, 644]],
    river: [[912, 243], [968, 249.5], [936, 258], [996, 267], [1088, 278], [1082, 292], [1168, 305], [1292, 321], [1372, 345], [1460, 366], [1640, 420], [1900, 560]],
    apron: [463, 610.4, 236, 76], roads: [[[-330, 900], [-60, 806], [90, 744], [230, 682], [340, 655], [450, 648], [600, 662], [800, 676], [980, 666], [1160, 640], [1330, 630], [1500, 602], [1800, 560]], [[470.5, 648], [479, 636], [487, 624.5]], [[1352, 1100], [1268, 800], [1222, 704], [1192, 636]]],
    town: [184, 268, 1700, .52], farms: [[1262, 700], [1268, 703], [58, 672], [1010, 768], [330, 742], [1410, 338], [620, 330], [628, 331], [860, 300], [540, 292], [1180, 352]],
    peak: [.205, .088, .115], moon: [.845, .092, 9.5], glow: [.54, .42], ridges: [15, 17, 18, 1], air: 9500, mist: .55, fog: .5, row: 205, clouds: [[.74, .040, .20, .0040, 3], [.60, .060, .13, .0028, 8], [.93, .064, .16, .0042, 5], [.40, .034, .10, .0026, 12], [.03, .074, .16, .0052, 17], [1.24, .044, .15, .0036, 21]],
  },
  tall: {
    W: 390, H: 844, name: [13, 377], cx: 232, hy: 172, f: 560, h: 1028.7, high: 1300, use: "T", unit: .57, blue: 40, taxi: 8, pitch: 3.6, pool: 10, fade: 1.8, star: 16, craft: { u: .66, down: 130, from: .842, big: [2.35, 1.8] },
    rows: [{ text: "ALEX", quad: [[52, 412], [340, 408], [325, 312], [69, 314]], wide: 29.7, gap: .5, size: .64, more: 1.75, bar: [41, 57, 85] }, { text: "KAMINETZKY", quad: [[13, 566], [377, 559], [364, 450], [27, 453]], wide: 17.1, gap: .31, size: .60, more: 1.2, bar: [17, 21.7, 29.7] }],
    port: [[2, 598], [13, 440], [32, 288], [195, 280], [357, 284], [376, 440], [390, 596], [300, 603], [195, 607], [136, 618], [58, 619]],
    river: [[226, 199], [262, 205], [232, 212], [280, 221], [336, 226], [330, 240], [420, 256], [560, 290], [720, 420]],
    apron: [92.5, 592.8, 150, 54], roads: [[[-160, 730], [-60, 684], [20, 648], [90, 621], [170, 615], [260, 613], [340, 622], [450, 607], [560, 600]], [[97, 620.4], [98, 613], [98.6, 606]]],
    town: [62, 226, 1500, .42], farms: [[352, 668], [355, 669], [36, 700], [150, 262], [374, 296], [300, 214]],
    peak: [.24, .064, .26], moon: [.80, .092, 8], glow: [.60, .75], ridges: [13, 14, 15, .53], air: 24000, mist: .5, fog: .45, row: 235, clouds: [[.74, .045, .34, .0034, 3], [.30, .064, .3, .0026, 8]],
  },
  side: {
    W: 844, H: 390, name: [72, 772], cx: 446.8, hy: 80, f: 826, h: 457.2, high: 500, use: "T", unit: 1, blue: 62, taxi: 12, pitch: 3.5, pool: 25, fade: 1.4, star: 14, craft: { u: 1, down: 300, from: .93, big: [1.62, 1.3] },
    rows: [{ text: "ALEX KAMINETZKY", quad: [[72, 279.5], [772, 265], [751.5, 181.4], [95, 186.3]], wide: 22.86, gap: .82, size: .74, bar: [52, 80, 124] }],
    port: [[42, 308], [62, 233], [86, 168], [334, 161], [582, 159], [757, 162], [786, 228], [812, 294], [700, 309], [522, 303], [290, 315]],
    river: [[522, 97.6], [568, 102], [538, 107.5], [593, 114], [659, 117.5], [654, 126.3], [714, 137.3], [759, 140.6], [782, 153.3], [830, 165], [929, 194.6], [1100, 260]],
    apron: [440, 297.5, 236, 76], roads: [[[-200, 452], [-60, 408], [75, 376], [152, 340], [213, 322], [273, 316], [356, 325], [466, 333], [565, 330], [664, 318], [758, 314], [852, 297], [1000, 280]], [[452, 331.5], [453, 318], [454, 306]]],
    town: [108, 109, 1700, .46], farms: [[806, 346], [809, 347], [520, 352], [365, 140], [369, 140.5], [500, 128], [800, 150]],
    peak: [.205, .085, .115], moon: [.845, .092, 7], glow: [.54, .42], ridges: [17, 19, 20, .45], air: 9500, mist: .55, fog: .5, row: 205, clouds: [[.74, .040, .20, .0040, 3], [.60, .060, .13, .0028, 8], [.93, .064, .16, .0042, 5], [.40, .034, .10, .0026, 12], [.03, .074, .16, .0052, 17]],
  },
};

// Which drawing a window gets, how large, and which part of it. side: the width of a notch.
export function compose(W, H, side = 0) {
  const kind = W < H * .9 ? "tall" : H < 480 && W > H * 1.5 ? "side" : "wide", F = FORMATS[kind];
  const s = kind === "tall" ? Math.min(W / F.W, H / 690) : kind === "side" ? Math.min((W - 2 * Math.max(side, 20)) / 726, H / F.H) : Math.min(W / F.W, H / 760), w = W / s, h = H / s;
  return { ...world(kind), W, H, s, x: (F.W - w) / 2, y: (F.H - h) * (kind === "tall" ? .36 : .42), w, h };
}

const made = {};
function world(kind) {
  if (made[kind]) return made[kind];
  const F = FORMATS[kind], { f, cx, hy, h } = F, ground = (X, Y) => { const v = f * h / (Y - hy); return [(X - cx) * v / f, v]; };
  const pivot = ground(cx, F.rows.length > 1 ? 470 : F.rows[0].quad.reduce((a, q) => a + q[1] / 4, 0)), cam = camera({ f, cx, hy, h, pivot }), plan = layout(F.rows, ground), to = (x, y) => project(cam, x, y), rnd = random(23);
  // The apron: a floodlit yard behind the taxiway, with its hangars and the tower. Two links lead from it to the taxiway.
  const [ax, ay] = ground(F.apron[0], F.apron[1]), apron = { x: ax, y: ay, w: F.apron[2], d: F.apron[3], k: F.apron[2] / 236 }, main = plan.taxi.findLast(l => l.length > 2);
  for (const m of [-.40, .42]) { const x = ax + apron.w * m, [a, b] = [main[2], main[3]]; plan.taxi.push([[x, ay + apron.d / 2], [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])]]); }
  const lit = lamps(plan, F, to);
  const run = plan.strokes.find(q => q.c === F.use && q.row === F.rows.length - 1), always = [];
  const add = (x, y, z, c, i, g, k = K.always) => lit.lamps.push({ x, y, z, ax: 0, ay: 0, f: c, b: c, i, o: 1, k, r: rnd(), g });
  // A town: streets in two directions, most of them still under sodium light.
  { const [X, Y, size, g] = F.town, [tx, ty] = ground(X, Y);
    for (let i = 0; i < 34; i++) { const off = (rnd() + rnd() - 1) * size, len = size * (1.4 - Math.abs(off) / size) * (.4 + .7 * rnd()), mid = (rnd() - .5) * size * .5, a = .35 + i % 2 * 1.57;
      for (let t = -len; t < len; t += 105) { if (rnd() < .42) continue; const x = t + mid, near = Math.exp(-1.1 * (x * x + off * off) / (size * size)); add(tx + (Math.cos(a) * x - Math.sin(a) * off) * 1.25, ty + (Math.sin(a) * x + Math.cos(a) * off) * 1.5, 8, rnd() < .72 ? C.sodium : C.warm, (.10 + .9 * rnd() ** 4) * (.2 + near) * 2.4, g); } } }
  // Farms with a lamp in the yard.
  for (const [X, Y] of F.farms) { const [x, y] = ground(X, Y); add(x, y, 5, C.warm, Y > F.H * .6 ? .9 : .6, Y > F.H * .6 ? .62 : .5); if (Y > F.H * .6) always.push([x, y, .55, 15 * h / 457]); }
  // Stars stand still for everybody. Most of them only show when the lamps are low and the eye has opened.
  { const far = 4e5, put = (X, Y, i) => { const dx = (X - cx) / f, dz = (hy - Y) / f; lit.lamps.push({ x: dx * far, y: far, z: dz * far + h, ax: 0, ay: 0, f: [.80, .88, 1], b: [.80, .88, 1], i, o: 1, k: K.star, r: rnd(), g: .5 }); };
    for (let i = 0; i < 90; i++) { const X = (rnd() * 1.5 - .25) * F.W, Y = hy * (.62 * rnd() ** 1.2) - hy * .1 * rnd(), b = rnd(); if (Math.hypot(X - F.moon[0] * F.W, Y - F.moon[1] * F.H) > F.moon[2] * 5) put(X, Y, i < F.star ? .22 + .8 * b ** 3 : -.10 - .30 * b ** 2); } }
  for (const m of [-.31, -.435]) always.push([ax + apron.w * m, ay - apron.d / 2 - 33 * apron.k, 1.5, 14 * apron.k]);
  const line = p => spline(p).map(q => ground(...q));
  let reach = 0; for (const s of plan.strokes) reach = Math.max(reach, Math.hypot(s.x0 - pivot[0], s.y0 - pivot[1]));
  return made[kind] = { kind, F, cam, plan, ...lit, always, run, apron, reach, top: Math.max(...plan.strokes.map(s => s.y1)), ref: f * h / (F.rows[F.rows.length - 1].quad[0][1] - hy), river: line(F.river), roads: F.roads.map(line), port: F.port.map(q => ground(...q)), ground };
}

// A smooth line through the points.
function spline(p, n = 12) {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) for (let k = 0; k < n; k++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], t = k / n;
    out.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
  }
  out.push(p[p.length - 1]); return out;
}
