// The country below, painted once into a tile that repeats every 6 km, and the list of
// trees and houses that stand on it.
import { rng } from "./sim.js";

export const TILE = 6144; // metres

const FIELDS = [
  "#a9b487", "#9aac7d", "#b7ba8c", "#8fa379", "#c9c493", "#d5c99a", "#bfae84", "#a3b492",
  "#93a886", "#cfcaa4", "#b0a27f", "#9fb08a", "#c2bd8b", "#8a9e7a", "#b4a990", "#d9c97e",
];

export function paintGround(size) {
  const r = rng(77);
  const cv = document.createElement("canvas");
  cv.width = cv.height = size;
  const c = cv.getContext("2d");
  const ms = Math.max(256, size / 4);
  const water = document.createElement("canvas");
  water.width = water.height = ms;
  const w = water.getContext("2d", { willReadFrequently: true });
  const k = size / TILE;
  c.fillStyle = "#a4b086"; c.fillRect(0, 0, size, size);
  w.fillStyle = "#000"; w.fillRect(0, 0, ms, ms);

  // Field corners: a lattice bent by a few slow waves that fit the tile, so it repeats.
  const N = 13, TAU = Math.PI * 2;
  const bend = (u, v) => [
    u + 0.034 * Math.sin(TAU * (v * 2 + 0.1)) + 0.02 * Math.sin(TAU * (u * 3 + v * 2 + 0.4)) + 0.009 * Math.sin(TAU * (v * 7 - u * 2)),
    v + 0.036 * Math.sin(TAU * (u * 2 + 0.3)) + 0.018 * Math.sin(TAU * (v * 3 - u + 0.7)) + 0.008 * Math.sin(TAU * (u * 8 + v * 3)),
  ];
  const jit = new Float32Array(N * N * 2);
  for (let i = 0; i < jit.length; i++) jit[i] = (r() - 0.5) * 0.36;
  const corner = (i, j) => {
    const a = ((i % N) + N) % N, b = ((j % N) + N) % N, q = (a * N + b) * 2;
    const p = bend((i + jit[q]) / N, (j + jit[q + 1]) / N);
    return [p[0] * TILE, p[1] * TILE];
  };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const wrap = (ctx, scale, x0, y0, x1, y1, draw) => {
    for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
      if (x1 + ox * TILE < 0 || x0 + ox * TILE > TILE || y1 + oy * TILE < 0 || y0 + oy * TILE > TILE) continue;
      ctx.setTransform(scale, 0, 0, scale, ox * TILE * scale, oy * TILE * scale);
      draw(ctx);
    }
  };
  const box = (pts, pad = 40) => {
    let a = 1e9, b = 1e9, e = -1e9, d = -1e9;
    for (const p of pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); e = Math.max(e, p[0]); d = Math.max(d, p[1]); }
    return [a - pad, b - pad, e + pad, d + pad];
  };

  // River: one line that leaves the tile where it enters it.
  const river = [];
  for (let i = -4; i <= 104; i++) {
    const t = i / 100;
    river.push([(0.3 + 0.1 * Math.sin(TAU * (t + 0.05)) + 0.035 * Math.sin(TAU * (t * 3 + 0.2)) + 0.014 * Math.sin(TAU * (t * 7))) * TILE, t * TILE]);
  }
  const lakes = [[1330, 2250, 520, 300, 0.5], [4700, 4300, 360, 230, -0.4], [3300, 700, 210, 130, 0.9]];
  const lakePts = lakes.map(([x, y, a, b, rot], n) => {
    const pts = [];
    for (let i = 0; i < 60; i++) {
      const t = (i / 60) * TAU, q = 1 + 0.16 * Math.sin(t * 2 + n) + 0.1 * Math.sin(t * 3 + n * 2) + 0.05 * Math.sin(t * 7 + n);
      const px = Math.cos(t) * a * q, py = Math.sin(t) * b * q;
      pts.push([x + px * Math.cos(rot) - py * Math.sin(rot), y + px * Math.sin(rot) + py * Math.cos(rot)]);
    }
    return pts;
  });

  const trees = [], houses = [];
  const poly = (ctx, pts) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); };
  const hedge = (a, b, dens, scale = 1) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.floor((L / 13) * dens);
    for (let i = 0; i < n; i++) {
      const t = r(), p = mix(a, b, t);
      trees.push([p[0] + (r() - 0.5) * 6, p[1] + (r() - 0.5) * 6, (3 + r() * r() * 7) * scale]);
    }
  };

  const paintField = (pts, col, dir) => {
    const bb = box(pts, 4);
    wrap(c, k, ...bb, (g) => {
      g.save(); poly(g, pts); g.fillStyle = col; g.fill(); g.clip();
      // Broad flat strokes along the way the field is worked.
      const cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2, R = Math.hypot(bb[2] - bb[0], bb[3] - bb[1]) / 2;
      g.translate(cx, cy); g.rotate(dir);
      const q = rng(Math.floor(((pts[0][0] + TILE) % TILE) * 7 + pts[2][1]));
      const step = 14 + q() * 16;
      for (let s = -R; s < R; s += step) {
        g.fillStyle = q() > 0.5 ? `rgba(255,250,215,${0.03 + q() * 0.09})` : `rgba(58,70,52,${0.02 + q() * 0.08})`;
        g.fillRect(-R, s, 2 * R, step * (0.5 + q() * 0.6));
      }
      g.restore();
    });
  };

  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const P = [corner(i, j), corner(i + 1, j), corner(i + 1, j + 1), corner(i, j + 1)];
    const kind = r();
    const along = Math.atan2(P[1][1] - P[0][1], P[1][0] - P[0][0]);
    const pick = () => FIELDS[Math.floor(r() * FIELDS.length)];
    if (kind < 0.12) {
      // Wood.
      const bb = box(P, 4);
      wrap(c, k, ...bb, (g) => { poly(g, P); g.fillStyle = "#6f8565"; g.fill(); });
      const n = 330;
      for (let q = 0; q < n; q++) {
        const p = mix(mix(P[0], P[1], 0.02 + r() * 0.96), mix(P[3], P[2], 0.02 + r() * 0.96), 0.02 + r() * 0.96);
        trees.push([p[0], p[1], 7 + r() * 6]);
      }
    } else {
      const parts = kind < 0.42 ? 1 : kind < 0.75 ? 2 : 3, flip = r() < 0.5;
      const [A, B, C, D] = flip ? P : [P[1], P[2], P[3], P[0]];
      let t0 = 0;
      for (let s = 0; s < parts; s++) {
        const t1 = s === parts - 1 ? 1 : t0 + (1 / parts) * (0.8 + r() * 0.4);
        const Q = [mix(A, B, t0), mix(A, B, t1), mix(D, C, t1), mix(D, C, t0)];
        paintField(Q, pick(), along + (flip ? Math.PI / 2 : 0) + (r() < 0.2 ? 0.5 : 0));
        if (s) hedge(Q[0], Q[3], 0.35 + r() * 0.7, 0.85);
        t0 = t1;
      }
    }
    if (r() < 0.86) hedge(P[0], P[1], 0.5 + r() * 0.8);
    if (r() < 0.86) hedge(P[0], P[3], 0.5 + r() * 0.8);
    if (r() < 0.3) { const m = mix(P[0], P[2], 0.3 + r() * 0.4); for (let q = 0; q < 6 + r() * 14; q++) trees.push([m[0] + (r() - 0.5) * 90, m[1] + (r() - 0.5) * 70, 6 + r() * 6]); }
  }

  // Lanes follow the field edges.
  c.lineCap = c.lineJoin = "round";
  const lane = (fixed, horizontal, width) => {
    const pts = [];
    for (let i = -1; i <= N + 1; i++) pts.push(horizontal ? corner(i, fixed) : corner(fixed, i));
    wrap(c, k, ...box(pts), (g) => {
      g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
      g.strokeStyle = "#8e9a76"; g.lineWidth = width + 7; g.stroke();
      g.strokeStyle = "#ddd6bf"; g.lineWidth = width; g.stroke();
    });
    for (let i = 0; i < N; i++) {
      if (r() < 0.42) {
        const a = pts[i + 1], n = 2 + Math.floor(r() * 5);
        for (let q = 0; q < n; q++) {
          const s = r() < 0.5 ? 1 : -1;
          houses.push([a[0] + (r() - 0.5) * 130 + 16 * s, a[1] + (r() - 0.5) * 130 + 16 * s, r() * 3.14, 0.8 + r() * 0.7, r()]);
        }
        for (let q = 0; q < 9; q++) trees.push([a[0] + (r() - 0.5) * 190, a[1] + (r() - 0.5) * 190, 5 + r() * 5]);
      }
    }
  };
  lane(3, true, 8); lane(8, true, 7); lane(5, false, 8); lane(11, false, 7);

  // Water, into the picture and into the mask that makes it reflect.
  const wk = ms / TILE;
  const rl = (g, lw, st) => { g.beginPath(); river.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.lineWidth = lw; g.strokeStyle = st; g.stroke(); };
  w.lineCap = w.lineJoin = "round";
  wrap(c, k, ...box(river, 80), (g) => { rl(g, 74, "#8b9d77"); rl(g, 44, "#a9bcc2"); });
  wrap(w, wk, ...box(river, 80), (g) => rl(g, 44, "#fff"));
  lakePts.forEach((pts) => {
    wrap(c, k, ...box(pts), (g) => { poly(g, pts); g.lineWidth = 34; g.strokeStyle = "#90a27b"; g.stroke(); g.fillStyle = "#adc0c6"; g.fill(); });
    wrap(w, wk, ...box(pts), (g) => { poly(g, pts); g.fillStyle = "#fff"; g.fill(); });
    for (let q = 0; q < 70; q++) { const p = pts[Math.floor(r() * 60)]; const m = mix(p, [pts[0][0] * 0.5 + pts[30][0] * 0.5, pts[0][1] * 0.5 + pts[30][1] * 0.5], -0.09 - r() * 0.12); trees.push([m[0], m[1], 5 + r() * 6]); }
  });
  for (let q = 0; q < 330; q++) { const p = river[4 + Math.floor(r() * 100)]; const s = r() < 0.5 ? -1 : 1; trees.push([p[0] + s * (34 + r() * 16), p[1] + (r() - 0.5) * 60, 4 + r() * 7]); }

  // Nothing grows in the water.
  const md = w.getImageData(0, 0, ms, ms).data;
  const wet = (x, y) => { const a = Math.floor((((x % TILE) + TILE) % TILE) * wk), b = Math.floor((((y % TILE) + TILE) % TILE) * wk); return md[(b * ms + a) * 4] > 60; };
  const T = trees.filter((t) => !wet(t[0], t[1])), H = houses.filter((h) => !wet(h[0], h[1]) && !wet(h[0] + 14, h[1]) && !wet(h[0] - 14, h[1]));

  // Long soft shadows on the ground, away from a low sun.
  c.setTransform(k, 0, 0, k, 0, 0);
  c.strokeStyle = "rgba(52,70,66,0.34)";
  c.lineCap = "round";
  const sx = SHADOW[0], sy = SHADOW[1];
  for (const [x, y, s] of T) {
    const X = ((x % TILE) + TILE) % TILE, Y = ((y % TILE) + TILE) % TILE;
    c.lineWidth = s * 1.1; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + sx * s * 2.4, Y + sy * s * 2.4); c.stroke();
  }
  for (const [x, y] of H) {
    const X = ((x % TILE) + TILE) % TILE, Y = ((y % TILE) + TILE) % TILE;
    c.lineWidth = 11; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + sx * 20, Y + sy * 20); c.stroke();
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  return { canvas: cv, water, trees: T, houses: H };
}

// Sun: low, ahead and to the left of the first heading (world x is ahead, y is right).
const az = -0.42, el = 0.3;
export const SUN = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
export const SHADOW = [-Math.cos(az), -Math.sin(az)];
