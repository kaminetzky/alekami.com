// What every row of the window sees: rays through the air as it is right now.
// Four numbers a row: height on the city (in rows of the name's texture), direction in the sky (units), km to the
// water (0: none), km spent too low. Where water meets sky, the sky entry holds the place, as a negative distance.
import { dip } from "./air.js";
import { UNIT } from "./scene.js";
const ray = {}, STRIDE = 6, FINE = 1.2;                       // a ray every sixth row; where the picture bends by more than FINE units, every row
export const pitch = (s, eye) => .5 * (dip(eye) - dip(s.eye)) / UNIT;   // climbing makes the horizon fall. Half of the true amount keeps it in the window.
let bend = new Uint8Array(0);
export const count = { rays: 0 };
// Returns where the water begins, in pixels from the top.
export function look(air, s, la, eye, data) {
  const { D, feet, tall } = s, { H, k } = la, d = dip(s.eye) + pitch(s, eye) * UNIT, n = H + 2, scale = 1024 / tall, S = STRIDE * 4, last = Math.floor((n - 1) / STRIDE) * STRIDE;
  const at = y => { count.rays++; return air.trace(eye, -d + (la.horizon - y) / k * UNIT, D, ray); };
  const one = y => {
    const o = y * 4; at(y); data[o] = Number.isNaN(ray.z) ? -1 : (ray.z / D / UNIT - feet - la.lift) * scale; data[o + 1] = ray.exit / UNIT; data[o + 2] = ray.hit / 1e3; data[o + 3] = Math.min(99, ray.late / 1e3);
  };
  if (bend.length < n) bend = new Uint8Array(n); bend.fill(0); count.rays = 0;
  for (let y = 0; y <= last; y += STRIDE) one(y);
  for (let y = last + 1; y < n; y++) one(y);
  for (let y = STRIDE; y < last; y += STRIDE) {
    const o = y * 4, wet = data[o + 2] > 0, all = wet && data[o - S + 2] > 0 && data[o + S + 2] > 0; if (all) continue;
    const dz = Math.abs(data[o - S] - 2 * data[o] + data[o + S]) / scale, de = Math.abs(data[o - S + 1] - 2 * data[o + 1] + data[o + S + 1]), dl = Math.max(Math.abs(data[o + 3] - data[o - S + 3]), Math.abs(data[o + 3] - data[o + S + 3]));
    if (dz > FINE || de > FINE || dl > 1 || wet || data[o + S + 2] > 0) bend[y] = bend[y - STRIDE] = 1;
  }
  for (let y = 0; y < last; y += STRIDE) for (let j = 1; j < STRIDE; j++) {
    if (bend[y]) { one(y + j); continue; }
    const o = (y + j) * 4, a = y * 4; for (let c = 0; c < 4; c++) data[o + c] = data[a + c] + (data[a + S + c] - data[a + c]) * j / STRIDE;
  }
  // The edge of the water, to a fraction of a row.
  let shore = H;
  for (let y = 0; y < n - 1; y++) {
    const a = data[y * 4 + 2] > 0, b = data[y * 4 + 6] > 0; if (a === b) continue;
    let lo = 0, hi = 1; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; at(y + m); ray.hit > 0 === a ? lo = m : hi = m; }
    data[(a ? y + 1 : y) * 4 + 2] = -Math.max(1e-3, hi); if (b) shore = y + hi;
  }
  return shore;
}
// Slices of city that float over the roofs are the charm of this air, but thin as a hair they look like a fault. Over the
// largest slice of each line (and under it, for a line that hangs in the sky) a slice below LEAST pixels is not drawn, and
// one below FULL is trimmed at both ends, so that it closes like an eye instead of going out like a lamp. Nothing under HAIR
// pixels is left over, also not in the gaps under the largest slice.
// Fills `out` with pairs of heights between which no city is drawn.
const LEAST = 5, FULL = 8, HAIR = 2.5, runs = [];
export function hush(data, s, la, shore, out) {
  const q = la.k * s.tall / 1024, end = Math.floor(shore); let c = 0; out.fill(-9);
  s.lines.forEach(([, from, to], line) => {
    const lo = Math.floor(from / s.tall * 1024 + .5), hi = Math.ceil(to / s.tall * 1024 - .5); runs.length = 0; let body = null, run = null, still = false;
    for (let y = 0; y < end; y++) {
      const o = y * 4, a = data[o], b = data[o + 4], d = b - a, late = (data[o + 3] + data[o + 7]) / 2; let p = 0, r = 1;
      if (Math.abs(d) > 1e-6) { const u = (lo - a) / d, v = (hi - a) / d; p = Math.max(0, Math.min(u, v)); r = Math.min(1, Math.max(u, v)); } else if (a <= lo || a >= hi) r = 0;
      if (r <= p) { run = null; continue; }
      // Rows that are squeezed flat are no part of a slice, but they belong to its edge: where the air turns round, a stray hair of them is left.
      const flat = Math.abs(d) * q >= 5 || late > 9.2; if (run && y + p - run.end > .05) run = null;
      if (!run || !flat && !still && run.thick) runs.push(run = { from: run ? run.b : y + p, a: y + p, b: y + p, end: 0, thick: 0 });
      if (!flat) { if (!still) run.a = y + p; run.b = y + r; if (late < 9) run.thick += r - p; }   // what the haze swallows does not count
      run.end = y + r; still = !flat;
    }
    for (const r of runs) if (!body || r.thick > body.thick) body = r;
    for (const r of runs) {
      // Under the largest slice only hairs go, and nothing at all where the feet tremble.
      const under = r.a > body.a && !line, deep = !line && r.end > shore - (s.breath + 9) * la.k; if (under && deep || c + 4 > out.length) continue;
      const share = r === body || under ? 1 : Math.min(1, (r.thick - LEAST) / (FULL - LEAST)), cut = share * r.thick < HAIR ? r.b - r.a : (r.b - r.a) / 2 * (1 - share);
      out[c++] = r.from - .3; out[c++] = r.a + cut; if (deep) { c += 2; continue; } out[c++] = r.b - cut; out[c++] = r.end + .3;
    }
  });
}
