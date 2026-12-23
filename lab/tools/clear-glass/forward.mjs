// An independent look at a finished surface: sun rays from everywhere on the solar disc, through the block, onto the table.
// It gets only the heights. The target is used afterwards, for the comparison.
import * as O from "../../public/clear-glass/optics.js";

export function forward(layout, h, n, { pose, rays = 700, bins = 128, seed = 3, margin = 1.25 } = {}) {
  const a = O.activeArea(layout), r = O.pictureRect(layout), p = pose || O.lockPose(layout), o = [0, 0, 0, 0], M = bins, img = new Float64Array(M * M);
  const du = (a.u1 - a.u0) / n, dv = (a.v1 - a.v0) / n; let s = seed; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  const at = (g, i, j) => h[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))];
  // Smooth surface through the heights (Catmull-Rom), with slopes.
  const w = t => [[-.5 * t + t * t - .5 * t ** 3, 1 - 2.5 * t * t + 1.5 * t ** 3, .5 * t + 2 * t * t - 1.5 * t ** 3, -.5 * t * t + .5 * t ** 3], [-.5 + 2 * t - 1.5 * t * t, -5 * t + 4.5 * t * t, .5 + 4 * t - 4.5 * t * t, -t + 1.5 * t * t]];
  const surf = (u, v) => { const x = (u - a.u0) / du - .5, y = (v - a.v0) / dv - .5, i = Math.floor(x), j = Math.floor(y), [A, dA] = w(x - i), [B, dB] = w(y - j); let z = 0, zx = 0, zy = 0; for (let q = 0; q < 4; q++) for (let k = 0; k < 4; k++) { const c = at(0, i + k - 1, j + q - 1); z += A[k] * B[q] * c; zx += dA[k] * B[q] * c; zy += A[k] * dB[q] * c; } return [z, zx / du, zy / dv]; };
  // A handful of points on the sun, each with its own tracer.
  const suns = []; for (let k = 0; k < 24; k++) { const q = Math.sqrt((k + .5) / 24) * O.SUN / 2 / Math.PI * 180, f = k * 2.39996; suns.push(O.makeTracer({ ...layout, sunElev: layout.sunElev + q * Math.sin(f), sunAz: layout.sunAz + q * Math.cos(f) / Math.cos(layout.sunElev * Math.PI / 180) }, p)); }
  let sent = 0, landed = 0, inside = 0, through = 0;
  for (let j = 0; j < rays; j++) for (let i = 0; i < rays; i++) {
    const u = a.u0 + (i + rnd()) / rays * (a.u1 - a.u0), v = a.v0 + (j + rnd()) / rays * (a.v1 - a.v0), [z, zx, zy] = surf(u, v); suns[(rnd() * 24) | 0](u, v, z, zx, zy, o); sent++; if (!o[2]) continue; landed++; through += o[2];
    const x = (o[0] - r.cx) / r.w + .5, y = (o[1] - r.cy) / r.d + .5; if (x > 0 && y > 0 && x < 1 && y < 1) { inside++; img[(y * M | 0) * M + (x * M | 0)]++; }
  }
  const mean = inside / M / M; for (let q = 0; q < M * M; q++) img[q] /= mean;
  return { img, bins: M, sent, landed, inside: inside / sent, through: through / sent };
}
export function compare(img, M, nu, n) {
  const t = new Float64Array(M * M), k = n / M; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) t[(j / k | 0) * M + (i / k | 0)] += nu[j * n + i];
  let ma = 0, mb = 0; for (let q = 0; q < M * M; q++) { ma += t[q]; mb += img[q]; } ma /= M * M; mb /= M * M; let ab = 0, aa = 0, bb = 0, e = 0; for (let q = 0; q < M * M; q++) { const a = t[q] / ma - 1, b = img[q] / mb - 1; ab += a * b; aa += a * a; bb += b * b; e += Math.abs(a - b); }
  return { corr: ab / Math.sqrt(aa * bb), error: e / M / M, target: t.map(v => v / ma) };
}
