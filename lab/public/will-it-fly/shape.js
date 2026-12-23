// From one stroke to a body: outline, distance field, area, centre and inertia.
// A body is measured in units of its own size: its enclosing circle has diameter 1.

export const POINTS = 64;
export const HALF = 0.036;      // half the thickness of the paper, in sizes
export const GRID = 192;        // distance field resolution
const SPAN = 1.25;              // the field covers this many sizes

function resample(p, n, closed) {
  const q = closed ? [...p, p[0]] : p;
  const len = [0];
  for (let i = 1; i < q.length; i++) len.push(len[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const total = len[len.length - 1], out = [];
  const m = closed ? n : n - 1;
  for (let i = 0, k = 1; i < n; i++) {
    const s = total * i / m;
    while (k < q.length - 1 && len[k] < s) k++;
    const f = (s - len[k - 1]) / Math.max(1e-9, len[k] - len[k - 1]);
    out.push([q[k - 1][0] + (q[k][0] - q[k - 1][0]) * f, q[k - 1][1] + (q[k][1] - q[k - 1][1]) * f]);
  }
  return out;
}

function circle(p) {
  // smallest enclosing circle, by walking towards the farthest point
  let x = 0, y = 0;
  for (const a of p) { x += a[0] / p.length; y += a[1] / p.length; }
  let r = 0;
  for (let k = 1; k < 3000; k++) {
    let far = 0, d = -1;
    for (let i = 0; i < p.length; i++) {
      const e = (p[i][0] - x) ** 2 + (p[i][1] - y) ** 2;
      if (e > d) { d = e; far = i; }
    }
    r = Math.sqrt(d);
    x += (p[far][0] - x) / (k + 1); y += (p[far][1] - y) / (k + 1);
  }
  return [x, y, r];
}

// raw: points in any unit with y up. Returns null when there is too little to work with.
export function fromStroke(raw, minSize = 0) {
  const p = [];
  for (const a of raw) {
    const b = p[p.length - 1];
    if (!b || Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-6) p.push([a[0], a[1]]);
  }
  if (p.length < 2) return null;
  let len = 0;
  for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  const c0 = circle(resample(p, 48, false));
  const diam = 2 * c0[2];
  if (diam < minSize || diam <= 0) return null;
  const gap = Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]);
  const closed = gap < 0.27 * diam && len > 1.7 * diam;
  let q = resample(p, POINTS * 3, closed);
  // take the shake out of the hand
  const n = q.length;
  for (let k = 0; k < 2; k++) {
    q = q.map((a, i) => {
      if (!closed && (i === 0 || i === n - 1)) return a;
      const b = q[(i + n - 1) % n], c = q[(i + 1) % n];
      return [(b[0] + 2 * a[0] + c[0]) / 4, (b[1] + 2 * a[1] + c[1]) / 4];
    });
  }
  q = resample(q, POINTS, closed);
  const c = circle(q);
  const R = 2 * c[2] / (1 - 2 * HALF);
  const pts = new Int8Array(POINTS * 2);
  q.forEach((a, i) => {
    pts[i * 2] = Math.max(-127, Math.min(127, Math.round((a[0] - c[0]) / R * 254)));
    pts[i * 2 + 1] = Math.max(-127, Math.min(127, Math.round((a[1] - c[1]) / R * 254)));
  });
  const s = fromPoints(pts, closed);
  s.place = { x: c[0], y: c[1], size: R };   // where it was drawn
  return s;
}

export function fromPoints(pts, closed) {
  const n = pts.length / 2, X = new Float64Array(n), Y = new Float64Array(n);
  for (let i = 0; i < n; i++) { X[i] = pts[i * 2] / 254; Y[i] = pts[i * 2 + 1] / 254; }
  const sdf = field(X, Y, closed);
  // area, centre and inertia straight from the field
  let A = 0, cx = 0, cy = 0;
  const h = SPAN / GRID;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const w = Math.max(0, Math.min(1, 0.5 - sdf[j * GRID + i] / h));
    if (!w) continue;
    A += w; cx += w * ((i + 0.5) * h - SPAN / 2); cy += w * ((j + 0.5) * h - SPAN / 2);
  }
  cx /= A; cy /= A;
  let I = 0;
  for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) {
    const w = Math.max(0, Math.min(1, 0.5 - sdf[j * GRID + i] / h));
    if (w) I += w * (((i + 0.5) * h - SPAN / 2 - cx) ** 2 + ((j + 0.5) * h - SPAN / 2 - cy) ** 2);
  }
  return { pts, closed, X, Y, sdf, area: A * h * h, cx, cy, inertia: I * h * h };
}

function field(X, Y, closed) {
  const n = X.length, d = new Float32Array(GRID * GRID), h = SPAN / GRID, m = closed ? n : n - 1;
  const ax = new Float64Array(m), ay = new Float64Array(m), bx = new Float64Array(m), by = new Float64Array(m), il = new Float64Array(m);
  for (let k = 0; k < m; k++) {
    const e = (k + 1) % n;
    ax[k] = X[k]; ay[k] = Y[k]; bx[k] = X[e] - X[k]; by[k] = Y[e] - Y[k];
    il[k] = 1 / Math.max(1e-12, bx[k] * bx[k] + by[k] * by[k]);
  }
  for (let j = 0; j < GRID; j++) {
    const y = (j + 0.5) * h - SPAN / 2;
    for (let i = 0; i < GRID; i++) {
      const x = (i + 0.5) * h - SPAN / 2;
      let best = 9, wind = 0;
      for (let k = 0; k < m; k++) {
        const px = x - ax[k], py = y - ay[k];
        let t = (px * bx[k] + py * by[k]) * il[k];
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = px - t * bx[k], ey = py - t * by[k], e = ex * ex + ey * ey;
        if (e < best) best = e;
        if (closed) {
          const y2 = ay[k] + by[k], cr = bx[k] * py - px * by[k];
          if (ay[k] <= y) { if (y2 > y && cr > 0) wind++; } else if (y2 <= y && cr < 0) wind--;
        }
      }
      best = Math.sqrt(best);
      d[j * GRID + i] = wind !== 0 ? -best - HALF : best - HALF;
    }
  }
  return d;
}

export function distanceAt(s, x, y) {
  const u = Math.max(0, Math.min(GRID - 1.001, (x / SPAN + 0.5) * GRID - 0.5));
  const v = Math.max(0, Math.min(GRID - 1.001, (y / SPAN + 0.5) * GRID - 0.5));
  const i = u | 0, j = v | 0, f = u - i, g = v - j, q = j * GRID + i, d = s.sdf;
  return (d[q] * (1 - f) + d[q + 1] * f) * (1 - g) + (d[q + GRID] * (1 - f) + d[q + GRID + 1] * f) * g;
}

// The nearest point of the paper to a place, for the clip.
export function snap(s, x, y) {
  if (distanceAt(s, x, y) <= -0.012) return [x, y];
  let bx = 0, by = 0, best = 9;
  const h = SPAN / GRID;
  for (let j = 0; j < GRID; j += 2) for (let i = 0; i < GRID; i += 2) {
    if (s.sdf[j * GRID + i] > -0.014) continue;
    const px = (i + 0.5) * h - SPAN / 2, py = (j + 0.5) * h - SPAN / 2, e = (px - x) ** 2 + (py - y) ** 2;
    if (e < best) { best = e; bx = px; by = py; }
  }
  return [bx, by];
}

// ---- shapes to take when nobody wants to draw. All face right.
const T = Math.PI * 2;
function trace(list, steps = 10) {
  // a soft curve through the points; a point given twice stays a corner
  const out = [], n = list.length;
  for (let i = 0; i < n; i++) {
    const p0 = list[(i + n - 1) % n], p1 = list[i], p2 = list[(i + 1) % n], p3 = list[(i + 2) % n];
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}
const potato = [];
for (let i = 0; i < 60; i++) {
  const a = T * i / 60;
  const r = 1 + 0.09 * Math.cos(2 * a + 0.6) + 0.07 * Math.sin(3 * a) + 0.03 * Math.cos(5 * a + 1);
  potato.push([1.25 * r * Math.cos(a), 0.78 * r * Math.sin(a)]);
}
const wing = [];
for (let i = 0; i <= 80; i++) {
  // a thin section, slightly arched in front and turned up at the back, traced once around
  const a = T * i / 81, x = 0.5 + 0.5 * Math.cos(a), s = Math.sin(a);
  const from = 1 - x;
  const th = 0.62 * 0.12 * (1.4845 * Math.sqrt(from) - 0.63 * from - 1.758 * from ** 2 + 1.4215 * from ** 3 - 0.5075 * from ** 4);
  const camber = 0.16 * from * (1 - from) * (0.86 - from);
  wing.push([x, camber + Math.sign(s) * th]);
}
export const PRESETS = {
  wing: { path: wing, clip: [0.36, 0.0] },
  fish: {
    path: trace([[-0.62, 0.02], [-0.98, 0.3], [-0.98, 0.3], [-0.9, 0.0], [-0.98, -0.3], [-0.98, -0.3], [-0.62, -0.02], [-0.2, -0.24], [0.35, -0.27], [0.85, -0.09], [0.99, 0.0], [0.85, 0.12], [0.4, 0.29], [0.18, 0.31], [-0.02, 0.44], [-0.1, 0.27]]),
    clip: [0.4, 0.0],
  },
  potato: { path: potato, clip: [0.3, 0.0] },
  chair: {
    path: [[-0.42, 1.0], [-0.4, 0.5], [-0.38, 0.02], [-0.44, -0.4], [-0.5, -0.8], [-0.44, -0.4], [-0.38, 0.02], [0.0, 0.03], [0.42, 0.02], [0.46, -0.4], [0.52, -0.8]],
    clip: [0.1, 0.0],
  },
};
