// The handwriting. Every letter is a list of points the pen passes through, x-height 100,
// baseline 0, upright. A word is one long curve through the points of its letters, which
// is what makes the joins; the slant, the pressure and the small mistakes come after.
import { rng } from "./net.js";

const P = (s) => s.trim().split(/\s+/).map((q) => q.split(",").map(Number));

// letter: [advance, curve, extra strokes made after the word is finished]
const LOW = {
  a: [90, P("60,82 42,98 18,84 6,46 16,7 36,5 55,40 66,95 63,48 68,9 80,1 95,20")],
  b: [76, P("18,58 41,150 45,198 33,212 21,172 14,62 15,12 34,0 56,20 60,60 47,84 38,72 58,64 80,72")],
  c: [68, P("60,74 56,90 40,98 17,84 7,46 18,6 42,1 70,22")],
  d: [92, P("58,82 42,98 18,84 6,46 16,7 36,5 55,40 69,140 74,204 69,120 65,42 70,8 82,1 97,20")],
  e: [60, P("13,34 38,54 48,82 35,99 16,82 9,42 22,4 43,1 64,21")],
  f: [56, P("16,46 38,140 46,196 36,212 25,172 21,60 17,-60 22,-102 36,-92 35,-34 26,2 44,10 62,24")],
  g: [84, P("60,82 42,98 18,84 6,46 16,9 36,7 55,42 66,95 62,16 53,-72 34,-106 15,-88 26,-48 58,-8 88,20")],
  h: [86, P("18,56 41,150 45,198 33,212 21,172 14,70 9,1 17,50 37,90 56,92 63,62 61,14 72,1 90,20")],
  i: [50, P("26,95 21,42 25,8 37,1 54,20"), [P("35,142 37,139")]],
  k: [80, P("18,56 41,150 45,198 33,212 21,172 14,70 9,1 17,44 40,90 57,86 50,58 24,47 40,30 58,5 70,1 86,20")],
  l: [48, P("18,56 42,146 48,196 36,212 24,172 18,60 22,9 35,1 52,20")],
  m: [122, P("14,88 20,92 16,48 11,1 18,52 36,90 51,91 54,54 50,1 58,52 76,90 92,92 98,62 96,14 107,1 126,20")],
  n: [86, P("14,88 20,92 16,48 11,1 18,52 37,90 56,92 63,62 61,14 72,1 90,20")],
  o: [76, P("46,97 21,88 6,48 16,7 38,2 58,32 60,74 46,96 40,86 56,75 80,78")],
  p: [80, P("20,94 15,20 5,-98 13,-14 24,62 43,95 61,84 63,42 48,7 28,7 44,0 66,3 84,20")],
  r: [68, P("15,82 22,102 28,87 44,87 52,82 46,42 48,8 59,1 73,20")],
  s: [62, P("36,102 38,78 51,42 41,6 19,3 10,13 34,4 66,20")],
  t: [50, P("20,62 34,150 26,80 22,22 32,2 54,20"), [P("4,104 28,108 60,113")]],
  u: [90, P("18,94 13,40 22,5 41,8 57,46 65,94 62,42 67,8 79,1 94,20")],
  v: [72, P("13,86 21,70 33,3 42,20 56,76 52,96 58,82 78,80")],
  w: [106, P("15,92 12,42 22,5 39,11 51,52 54,86 51,44 60,5 78,16 90,68 85,96 92,82 112,80")],
  y: [80, P("18,94 13,52 23,16 42,20 58,60 65,94 61,16 51,-72 32,-106 13,-88 24,-48 56,-8 84,20")],
};
LOW.x = LOW.z = LOW.q = LOW.j = LOW.s;

// capital: [advance, strokes before the join, does the last one run on into the word]
const CAP = {
  A: [106, [P("30,66 58,70 96,73"), P("2,-2 38,94 76,192 81,94 88,10 98,1 114,20")], 1],
  B: [112, [P("30,186 24,92 17,0"), P("6,166 46,194 86,172 74,124 34,101 84,96 102,46 70,5 12,3")]],
  C: [94, [P("92,158 70,191 30,164 9,92 24,16 62,0 99,20")], 1],
  D: [126, [P("32,186 26,92 18,3"), P("2,168 40,194 96,172 118,104 92,28 44,0 4,8")]],
  G: [122, [P("96,160 74,191 30,164 9,92 24,14 62,1 90,38 94,82"), P("60,80 94,84 120,86")]],
  H: [104, [P("26,190 20,94 13,0"), P("14,92 50,96 90,101"), P("96,192 87,94 84,12 94,1 112,20")], 1],
  I: [66, [P("18,184 46,189 74,192"), P("47,189 39,94 31,3"), P("6,0 32,3 60,5")]],
  K: [104, [P("26,190 20,94 13,0"), P("94,188 52,116 24,92 50,72 80,12 94,1 112,20")], 1],
  L: [84, [P("42,190 34,96 20,12 8,4 26,12 56,0 90,20")], 1],
  M: [140, [P("6,0 18,96 30,188 46,92 61,18 84,106 106,190 110,94 114,12 126,1 146,20")], 1],
  N: [122, [P("6,0 16,96 24,188 54,96 90,4 98,96 110,196")]],
  O: [122, [P("64,191 26,164 8,92 26,12 68,2 104,58 104,138 66,190 46,176")]],
  P: [92, [P("30,186 24,92 17,0"), P("4,164 46,194 90,170 82,112 28,88")]],
  R: [104, [P("30,186 24,92 17,0"), P("4,166 46,194 86,170 76,116 28,94 54,72 80,12 94,1 112,20")], 1],
  S: [94, [P("86,166 62,191 32,168 42,116 76,74 72,18 36,0 6,22")]],
  T: [90, [P("2,176 50,185 108,196"), P("60,187 51,94 42,2")]],
  W: [140, [P("8,186 18,94 32,4 58,88 74,148 80,84 92,4 120,98 142,192")]],
  Y: [92, [P("8,188 24,116 50,104 76,140 90,190"), P("90,190 72,90 54,0 36,-44")]],
};
CAP.E = CAP.C; CAP.F = CAP.T; CAP.U = CAP.V = CAP.W;

const STEP = 7; // length of one drawn piece, in the same units
const SLANT = 0.24;
const NIB = 6.4;

// One piece of a word is twelve numbers: where it starts and ends, how far an unsure hand would
// push each of those two points, half the width of the line there, how far the pen has
// travelled, and how much ink it leaves. Because the shaking is stored apart, a word can become steady without being
// written again.
export const PIECE = 12;
const TALL = 0.86; // loops above and below the small letters, a little shorter than drawn
export function writeWord(text, seed) {
  const r = rng(seed);
  const j = (a) => (r() + r() - 1) * a;
  const strokes = [];
  const late = [];
  let run = null;
  let x = 0;
  const size = 1 + j(0.05);
  const slant = SLANT + j(0.05);
  const rise = j(0.022);
  const place = (p, w) => {
    const sy = 1 + j(0.07), sx = 1 + j(0.09), dy = j(4);
    return p.map(([a, b]) => [x + a * sx * 1.05 + j(3), (b > 100 ? 100 + (b - 100) * TALL : b < 0 ? b * TALL : b) * sy + dy + j(2.6), w]);
  };
  for (const ch of text) {
    if (LOW[ch]) {
      const [adv, main, extra] = LOW[ch];
      const pts = place(main);
      if (run && ch !== "c") run.push(...pts); // before a c the pen is lifted, or it reads as an e
      else {
        // the first letter gets a short run-up from the line
        run = main[0][1] > 60 && main[0][0] > 30 ? pts.slice() : [[x - 6, 14 + j(8)], ...pts];
        strokes.push(run);
      }
      if (extra) for (const e of extra) late.push(place(e));
      x += adv * (1.13 + j(0.07));
    } else if (CAP[ch]) {
      const [adv, list, joins] = CAP[ch];
      list.forEach((s) => strokes.push(place(s)));
      run = joins ? strokes[strokes.length - 1] : null;
      x += adv * (1.05 + j(0.04)) + (joins ? 0 : 8);
    } else if (ch === ".") {
      late.push([[x + 8 + j(4), 4], [x + 11, 1 + j(3)]]);
      x += 22;
    } else if (ch === ",") {
      late.push([[x + 12, 6], [x + 13, -6], [x + 2, -30 + j(6)]]);
      x += 24;
    } else x += 40;
  }
  const width = x * size;

  const seg = [];
  let travelled = 0;
  const f1 = 0.03 + r() * 0.015, f2 = 0.045 + r() * 0.02, a1 = r() * 6, a2 = r() * 6;
  for (const pts of strokes.concat(late)) {
    const curve = trace(pts);
    const n = curve.length / 2;
    let px, py, pr, pu, pv, load = 1;
    for (let i = 0; i < n; i++) {
      const a = curve[2 * i], b = curve[2 * i + 1];
      const s = travelled + i * STEP;
      const u = 5.5 * Math.sin(s * f1 + a1) * Math.sin(s * 0.013 + a2);
      const v = 6.5 * Math.sin(s * f2 + a2);
      const X = (a + b * slant) * size, Y = (b + a * rise) * size;
      const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1);
      const dx = curve[2 * i1] - curve[2 * i0], dy = curve[2 * i1 + 1] - curve[2 * i0 + 1];
      const down = -dy / (Math.hypot(dx, dy) + 1e-6); // the pen presses on the way down
      const end = n < 4 ? 1.25 : Math.min(1, 0.62 + i * 0.13, 0.5 + (n - 1 - i) * 0.12);
      let rad = NIB * (0.84 + 0.36 * down + 0.09 * Math.sin(s * 0.021 + a1)) * end;
      // ink gathers where the pen turns, at the foot of a stroke, and where it stops
      const ex = curve[2 * i] - curve[2 * i0], ey = curve[2 * i + 1] - curve[2 * i0 + 1];
      const gx = curve[2 * i1] - curve[2 * i], gy = curve[2 * i1 + 1] - curve[2 * i + 1];
      const turn = Math.abs(Math.atan2(ex * gy - ey * gx, ex * gx + ey * gy + 1e-6));
      const drop = 0.6 + 0.16 * down + 0.62 * Math.min(1, turn * 1.3) + 0.12 * Math.sin(s * 0.011 + a2) + (n - 1 - i < 4 ? 0.22 : 0) + (i < 3 ? 0.12 : 0);
      load += (Math.min(1.25, drop) - load) * (i ? 0.3 : 1);
      if (i) {
        rad = pr + (rad - pr) * 0.45;
        seg.push(px, py, X, Y, pu, pv, u, v, pr, rad, s, load);
      }
      px = X;
      py = Y;
      pr = rad;
      pu = u;
      pv = v;
    }
    travelled += n * STEP + 40;
  }
  return { width, length: travelled, n: seg.length / PIECE, seg: Float32Array.from(seg) };
}

// Centripetal Catmull-Rom through the points, resampled to even steps.
function trace(pts) {
  const n = pts.length;
  const at = (i) => (i < 0 ? [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]] : i >= n ? [2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]] : pts[i]);
  const fine = [pts[0][0], pts[0][1]];
  for (let i = 0; i < n - 1; i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    const k = (p, q) => Math.max(1e-3, Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1])));
    const t1 = k(a, b), t2 = t1 + k(b, c), t3 = t2 + k(c, d);
    for (let q = 1; q <= 12; q++) {
      const t = t1 + ((t2 - t1) * q) / 12;
      for (let e = 0; e < 2; e++) {
        const A1 = ((t1 - t) * a[e] + t * b[e]) / t1;
        const A2 = ((t2 - t) * b[e] + (t - t1) * c[e]) / (t2 - t1);
        const A3 = ((t3 - t) * c[e] + (t - t2) * d[e]) / (t3 - t2);
        const B1 = ((t2 - t) * A1 + t * A2) / t2;
        const B2 = ((t3 - t) * A2 + (t - t1) * A3) / (t3 - t1);
        fine.push(((t2 - t) * B1 + (t - t1) * B2) / (t2 - t1));
      }
    }
  }
  const out = [fine[0], fine[1]];
  let need = STEP;
  for (let i = 2; i < fine.length; i += 2) {
    let x0 = fine[i - 2], y0 = fine[i - 1];
    const x1 = fine[i], y1 = fine[i + 1];
    let l = Math.hypot(x1 - x0, y1 - y0);
    while (l >= need) {
      const u = need / l;
      x0 += (x1 - x0) * u;
      y0 += (y1 - y0) * u;
      out.push(x0, y0);
      l -= need;
      need = STEP;
    }
    need -= l;
  }
  out.push(fine[fine.length - 2], fine[fine.length - 1]);
  return out;
}
