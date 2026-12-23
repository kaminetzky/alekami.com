// The drawing that comes with the glass: two pears leaning together, painted by a small ray marcher in soft light.
// Returns n by n brightness values, first row nearest to the viewer.
const smin = (a, b, k) => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k * .25; };
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

const FLOOR = -1;
// Each pear: where it stands, how big, how far it leans, how it is turned.
const PEARS = [
  { x: -.72, z: 0, s: 1.02, a: -.13, neck: 1.2, nr: .47 },
  { x: 1.02, z: .34, s: .8, a: .27, neck: 1.08, nr: .46 },
].map(p => ({ ...p, c: Math.cos(p.a), q: Math.sin(p.a), y: FLOOR + p.s * .97 }));

function pear(p, x, y, z) {
  x -= p.x; y -= p.y; z -= p.z;
  const u = (x * p.c + y * p.q) / p.s, v = (-x * p.q + y * p.c) / p.s, w = z / p.s;
  const r = Math.hypot(u, w), body = Math.hypot(r, v * 1.02) - 1, bend = .1 * smooth(.2, 1.7, v), n = Math.hypot(u - bend, v - p.neck, w) - p.nr;
  let d = smin(body, n, .95);
  d += .16 * Math.exp(-((u - bend) ** 2 + w * w) * 26) * smooth(.9, 1.5, v);      // dimple around the stem
  return d * p.s * .9;
}
function stem(p, x, y, z) {
  x -= p.x; y -= p.y; z -= p.z;
  const u = (x * p.c + y * p.q) / p.s, v = (-x * p.q + y * p.c) / p.s, w = z / p.s, t = clamp((v - p.neck - .3) / .72);
  return (Math.hypot(u - .1 - .2 * t * t, v - (p.neck + .3 + .72 * t), w) - (.06 + .04 * t * t * t)) * p.s * .8;
}
// A leaf on the stem of the big one: a thin curved lens.
function leaf(x, y, z) {
  x += .32; y -= 1.52; z -= .12; const c = Math.cos(.42), s = Math.sin(.42);
  const u = x * c + y * s, v = -x * s + y * c + .16 * (u - .1) * (u - .9), t = clamp(u / 1.12), wide = .27 * Math.pow(Math.sin(Math.PI * Math.pow(t, .8)), .8) + .012;
  const d = Math.hypot(Math.max(0, Math.abs(v) - wide), (z + .35 * v * v) * 1.0, Math.max(0, u - 1.12, -u)) - .022;
  return d * .6;
}
function scene(x, y, z) {
  const a = pear(PEARS[0], x, y, z), b = pear(PEARS[1], x, y, z);
  return Math.min(a, b, stem(PEARS[0], x, y, z), stem(PEARS[1], x, y, z), leaf(x, y, z));
}
const L = (() => { const v = [-.8, .56, .3], l = Math.hypot(...v); return v.map(a => a / l); })();
function shadow(x, y, z) {
  let t = .06, s = 1;
  for (let i = 0; i < 18 && t < 4.5; i++) { const d = scene(x + L[0] * t, y + L[1] * t, z + L[2] * t); s = Math.min(s, .5 + 3.2 * d / t); if (s < 0) return 0; t += Math.max(.07, d); }
  s = clamp(s); return s * s * (3 - 2 * s);
}
import { blur } from "./solver.js";
export function pears(n, aspect = 1.12) {
  const out = new Float32Array(n * n), hh = 2.14, hw = hh * aspect, dy = -.16, l = Math.hypot(1, dy), dz = -1 / l, ey = dy / l;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const sx = ((i + .5) / n * 2 - 1) * hw + .06, sy = ((j + .5) / n * 2 - 1) * hh + .60;
    let x = sx, y = sy + .16 * 4, z = 4, t = 0, hit = false, near = 9;
    if (x > -2 && x < 2.2) for (let k = 0; k < 44; k++) { const d = scene(x, y + ey * t, z + dz * t); if (d < near) near = d; if (d < .004) { hit = true; break; } t += d; if (t > 7) break; }
    let v;
    if (hit) {
      y += ey * t; z += dz * t; const e = .012, d = scene(x, y, z);
      let nx = scene(x + e, y, z) - d, ny = scene(x, y + e, z) - d, nz = scene(x, y, z + e) - d; const m = Math.hypot(nx, ny, nz); nx /= m; ny /= m; nz /= m;
      const lam = nx * L[0] + ny * L[1] + nz * L[2], sh = shadow(x + nx * .03, y + ny * .03, z + nz * .03), dif = clamp((lam + .12) / 1.12) * (.15 + .85 * sh);
      const hx = L[0], hy = L[1] + .16, hz = L[2] + 1, hm = Math.hypot(hx, hy, hz), sp = clamp((nx * hx + ny * hy + nz * hz) / hm);
      const rim = Math.pow(1 - clamp(nz), 3) * clamp(nx * .8 + .3), bounce = clamp(-ny * .7 + .3 * nx + .15) * .22, ao = clamp(.35 + .8 * (y - FLOOR));
      const wood = Math.min(stem(PEARS[0], x, y, z), stem(PEARS[1], x, y, z)) < .012 ? .62 : 1;
      v = .13 + wood * 1.5 * Math.pow(dif, 1.7) + wood * wood * 1.25 * Math.pow(sp, 16) * sh + .36 * rim + 1.1 * bounce * ao;
    } else {
      // The table, or the wall behind it, melting into each other.
      const T = (FLOOR - (sy + .64)) / ey, zf = 4 + dz * T, wall = .075 + .43 * smooth(-1.7, 2.4, sx + .15 * sy) * smooth(3.4, -.6, sy);
      let floor = wall;
      if (zf > -3.4) { const a = Math.min(pear(PEARS[0], sx, FLOOR, zf), pear(PEARS[1], sx, FLOOR, zf)); floor = (.17 + .46 * shadow(sx, FLOOR + .02, zf)) * clamp(.3 + 1.5 * a) * (.8 + .2 * smooth(-3, 1, zf)); }
      v = wall + (floor - wall) * smooth(-3.3, -1.7, zf);
    }
    const X = Math.abs((i + .5) / n * 2 - 1), Y = Math.abs((j + .5) / n * 2 - 1);
    out[j * n + i] = v * (1 - .3 * smooth(.55, 1.25, Math.hypot(X, Y)));
  }
  return Float32Array.from(blur(n, Float64Array.from(out), n / 256 * 1.1));
}

// The sun smears everything by a millimetre or two, so ask for a little more edge than is wanted.
export function crisp(n, nu, soft, k = .4) { const b = soft(n, Float64Array.from(nu), n / 256 * 2.1), o = new Float32Array(n * n); for (let i = 0; i < n * n; i++) o[i] = Math.max(.35 * nu[i], nu[i] + k * (nu[i] - b[i])); return o; }
