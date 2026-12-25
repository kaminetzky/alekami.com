// The name as one stroke. Every letter is a short list of knots, "x,y,direction" (or "x,y,in,out" where the pen turns on
// the spot), in units of which the small letters are 100 high; a fifth number turns the lamp down. Between the knots runs the
// curve of John Hobby (METAFONT), which needs few knots and finds calm, round shapes by itself. The slant comes afterwards.
export const LETTERS = {
  A: [172, "-36,54,262 -10,0,8 48,122,65 88,262,64 100,275,350 108,258,276 127,58,275 110,5,180 -8,82,80 46,118,358 122,104,352"],
  l: [54, "38,130,70 48,254,90 32,292,180 12,240,270 6,50,270 32,0,0"],
  e: [74, "27,45,33 49,78,90 30,100,180 5,48,270 38,0,0"],
  x: [96, "10,94,8 38,60,282 32,24,244 8,1,190,36 40,52,48 78,99,24,206 47,48,270 76,0,0"],
  " ": [92, "26,96,62 66,262,58 84,284,0"],
  K: [176, "0,250,272 -4,120,270 -2,2,270,88 5,70,80 56,160,48 120,280,46,228 54,170,222 -8,122,196 -16,137,80 -4,146,350 18,118,306 122,0,0"],
  a: [100, "16,82,54 42,101,0 61,95,325,165 36,101,180 4,48,270 29,0,0 56,58,77 64,100,80,268 61,40,270 84,0,0"],
  m: [164, "25,103,0 39,66,272 39,2,270,86 47,64,72 68,100,0 82,64,272 82,2,270,86 90,62,72 111,97,0 125,50,270 146,0,0"],
  i: [70, "27,100,62,268 24,40,270 47,0,0"],
  n: [122, "25,101,0 39,66,272 39,2,270,86 47,64,72 69,98,0 83,50,270 104,0,0"],
  t: [84, "38,186,75,264 28,36,268 52,0,10"],
  z: [90, "32,106,0 70,99,346 44,48,230 4,4,222,0 40,4,352 68,2,0"],
  k: [96, "40,130,72 50,254,90 34,292,180 14,238,270 9,60,270 8,2,270,86 17,66,66 42,95,0 57,75,270 26,53,190,330 48,20,310 76,0,0"],
  y: [96, "20,100,64,262 15,40,270 35,0,0 62,60,78 69,98,82,268 65,0,268 47,-116,250 20,-152,180 -2,-116,90 62,-14,33 156,74,26"],
};

const RAD = Math.PI / 180, OFF = 9;                                          // a knot with OFF: the lamp is out on both sides of it

// The control points of one string of knots between two known directions, after "Smooth, easy to compute interpolating splines".
function hobby(z, from, to) {
  const n = z.length - 1, d = [], turn = new Float64Array(n + 1), th = new Float64Array(n + 1), angle = [];
  for (let k = 0; k < n; k++) { d[k] = Math.hypot(z[k + 1][0] - z[k][0], z[k + 1][1] - z[k][1]); angle[k] = Math.atan2(z[k + 1][1] - z[k][1], z[k + 1][0] - z[k][0]); }
  const near = a => Math.atan2(Math.sin(a), Math.cos(a));
  for (let k = 1; k < n; k++) turn[k] = near(angle[k] - angle[k - 1]);
  // A tridiagonal system for the angle at which the curve leaves each knot, solved front to back.
  const u = new Float64Array(n + 1), v = new Float64Array(n + 1), last = -near(angle[n - 1] - to) * -1;
  if (from === null) { u[0] = 1; v[0] = -turn[1]; } else { u[0] = 0; v[0] = near(from - angle[0]); }
  for (let k = 1; k < n; k++) {
    const A = 1 / d[k - 1], B = 2 / d[k - 1], C = 2 / d[k], D = 1 / d[k], r = -B * turn[k] - D * turn[k + 1], t = B + C - u[k - 1] * A;
    u[k] = D / t; v[k] = (r - v[k - 1] * A) / t;
  }
  th[n] = to === null ? v[n - 1] / (u[n - 1] - 1) : near(to - angle[n - 1]);
  for (let k = n - 1; k >= 0; k--) th[k] = v[k] - u[k] * th[k + 1];
  const rho = (a, b) => (2 + Math.SQRT2 * (Math.sin(a) - Math.sin(b) / 16) * (Math.sin(b) - Math.sin(a) / 16) * (Math.cos(a) - Math.cos(b))) / (3 * (1 + .5 * (Math.sqrt(5) - 1) * Math.cos(a) + .5 * (3 - Math.sqrt(5)) * Math.cos(b)));
  return d.map((len, k) => {
    const a = th[k], b = k === n - 1 ? -th[n] : -turn[k + 1] - th[k + 1], p = rho(a, b) * len, q = rho(b, a) * len;
    return [z[k], [z[k][0] + p * Math.cos(angle[k] + a), z[k][1] + p * Math.sin(angle[k] + a)], [z[k + 1][0] - q * Math.cos(angle[k] - b), z[k + 1][1] - q * Math.sin(angle[k] - b)], z[k + 1]];
  });
}

// Knots to cubic curves: four points each, and how far the lamp is turned down at both ends (on the way from the x to the K).
export function strings(knots) {
  const out = []; let run = [], from = null;
  const flush = to => { if (run.length > 1) for (const s of hobby(run, from, to)) out.push(Object.assign(s, { dim: s[0][2] || s[3][2] })); };
  for (const [x, y, a, b, dim = 0] of knots) { const z = [x, y, dim]; run.push(z); if (a !== undefined) { flush(a * RAD); run = [z]; from = (b ?? a) * RAD; } }
  flush(null);
  return out;
}
// Knots to a string of evenly spaced points: x, y and the dimming.
export function curve(knots, step = 1) {
  const out = [];
  for (const [a, b, c, d] of strings(knots)) { const n = Math.max(4, Math.ceil(Math.hypot(d[0] - a[0], d[1] - a[1]) / 2)); for (let i = out.length ? 1 : 0; i <= n; i++) { const t = i / n, s = 1 - t; out.push([s * s * s * a[0] + 3 * s * s * t * b[0] + 3 * s * t * t * c[0] + t * t * t * d[0], s * s * s * a[1] + 3 * s * s * t * b[1] + 3 * s * t * t * c[1] + t * t * t * d[1], a[2] > 1 || d[2] > 1 ? OFF : a[2] + (d[2] - a[2]) * t * t * (3 - 2 * t)]); } }
  return even(out, step);
}
export function even(p, step) {
  const L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const n = Math.max(1, Math.round(L[L.length - 1] / step)), out = []; let k = 1;
  for (let i = 0; i <= n; i++) { const w = L[L.length - 1] * i / n; while (k < p.length - 1 && L[k] < w) k++; const f = (w - L[k - 1]) / (L[k] - L[k - 1] || 1); out.push(p[k].map((v, j) => p[k - 1][j] + (v - p[k - 1][j]) * f)); }
  return out;
}
export const parse = (text, dx = 0, dy = 0, dim = 0) => text.trim().split(/\s+/).map(t => { const [x, y, a, b, d] = t.split(",").map(v => v === "" ? undefined : Number(v)); return [x + dx, y + dy, a, b, d ?? dim]; });

// Like a pen, the lamp lifts, and comes back at the very end for the bar of the t and the dot of the i. The dot is a round as
// small as a drone can hover it.
export const HIGH = 154;
const dot = (x, y, r = 3) => [[0, r, 180], [-r, 0, 270], [0, -r, 0], [r, 0, 90], [0, r, 180]].map(([a, b, way]) => Object.assign([x + a, y + b, way, way, .35], { fixed: true }));
export function write(words, x = 0) {
  const knots = [], at = {};
  for (const c of words) { const [w, t] = LETTERS[c]; at[c] = x; knots.push(...parse(t, x, 0, c === " " ? 1 : 0)); x += w; }
  if (at.t) knots.push(...parse(`${at.y + 150},160,150,150,9 ${at.t + 76},138,188,,-.55 ${at.t - 18},128,186,,-.55 ${at.i + 90},180,,,9 `), ...dot(at.i + 27, HIGH));
  return { knots, x, at };
}

// How fast the light may go along the stroke. It brakes for bends like anything with mass, and it takes the way down slower
// than the way up, which on film gives the thick and thin of a pen. Returns the time at every point, in seconds.
export function pace(p, { grip, top, down = .5, near = 4, from, ds = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) }) {
  const n = p.length, v = new Float64Array(n), k = new Float64Array(n), t = new Float64Array(n);
  const w = Math.max(1, Math.round(near / ds));
  for (let i = 0; i < n; i++) {
    const a = p[Math.max(0, i - w)], b = p[i], c = p[Math.min(n - 1, i + w)], ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
    k[i] = i && i < n - 1 ? Math.abs(Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)) / (w * ds) : 0;
    const dy = (c[1] - a[1]) / (Math.hypot(c[0] - a[0], c[1] - a[1]) || 1);
    v[i] = Math.min(top * (1 - down * Math.max(0, -dy)), Math.sqrt(grip / (k[i] + 1e-6)));
  }
  v[n - 1] = Math.sqrt(grip * ds); v[0] = from === undefined ? v[n - 1] : Math.max(v[n - 1], from);
  const run = (i, j) => { const side = v[i] * v[i] * k[i], along = Math.sqrt(Math.max(.04, 1 - (side / grip) ** 2)) * grip; v[j] = Math.min(v[j], Math.sqrt(v[i] * v[i] + 2 * along * ds)); };
  for (let i = 0; i < n - 1; i++) run(i, i + 1);
  for (let i = n - 1; i > 0; i--) run(i, i - 1);
  for (let i = 1; i < n; i++) t[i] = t[i - 1] + 2 * ds / (v[i] + v[i - 1]);
  return t;
}
