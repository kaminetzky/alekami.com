// The sky: one sunset, and strips cut out of it through which the light from lower down shines. The strips are the boxes of the
// network. While the error is large every strip has a tone of its own, when it is small they are one shape, the name.
import { N, thickness, weights } from "./net.js";
import { ramp, toSheet, HOURS } from "./land.js";
import { UNIT } from "./flight.js";

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const css = c => `rgb(${c.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255)).join()})`;
// Two hours of the evening are mixed, k from 0 to 1. `lower`: the same sunset, taken from that much further down.
function sunset(ctx, k, horizon, lower) {
  const g = ctx.createLinearGradient(0, 0, 0, horizon), a = [], b = [];
  for (let i = 0; i <= 24; i++) { ramp(HOURS[0].sky, i / 24 + lower, a); ramp(HOURS[1].sky, i / 24 + lower, b); g.addColorStop(i / 24, css(a.map((v, c) => v + (b[c] - v) * k))); }
  return g;
}
const TONES = 7, order = Float32Array.from({ length: N / 6 }, (_, i) => (i * .618034 + .1) % 1);
export function tones(ctx, k, horizon) {
  const top = ramp(HOURS[0].sky, 0), late = ramp(HOURS[1].sky, 0);
  return { top: css(top.map((v, c) => v + (late[c] - v) * k)), sky: sunset(ctx, k, horizon, 0), name: sunset(ctx, k, horizon, .78), strips: Array.from({ length: TONES }, (_, i) => sunset(ctx, k, horizon, .3 + .75 * i / (TONES - 1))) };
}
// How far the strips have come apart, 0 to 1, for a distance r from the end of the training.
export const loosened = r => .16 + .84 * smooth(.05, .3, r);
// place: centre x and y and half width of the name in pixels. loose: 0 for the finished name, 1 for strips on their own.
export function strips(ctx, w, { x, y, half }, tone, loose) {
  const all = [];
  for (let j = 0; j < N; j += 6) {
    const k = smooth(.0006, .0022, thickness(w, j)); if (!k) continue;
    const cx = x + w[j] * half, cy = y - w[j + 1] * half, s = w[j + 2] * w[j + 5] - w[j + 3] * w[j + 4] < 0 ? -half : half, ax = w[j + 2] * half * k, ay = -w[j + 3] * half * k, bx = w[j + 4] * s, by = -w[j + 5] * s;
    all.push([cx - ax - bx, cy - ay - by, cx + ax - bx, cy + ay - by, cx + ax + bx, cy + ay + by, cx - ax + bx, cy - ay + by, order[j / 6]]);
  }
  const trace = (q, d) => { ctx.moveTo(q[0] + d, q[1] + d); ctx.lineTo(q[2] + d, q[3] + d); ctx.lineTo(q[4] + d, q[5] + d); ctx.lineTo(q[6] + d, q[7] + d); ctx.closePath(); };
  if (loose > .004) {
    all.sort((a, b) => a[8] - b[8]);
    for (const q of all) {
      ctx.globalAlpha = .16 * loose; ctx.fillStyle = "#2a1040"; ctx.beginPath(); trace(q, half * .0055); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = tone.strips[Math.floor(q[8] * TONES)]; ctx.beginPath(); trace(q, 0); ctx.fill();
    }
  }
  ctx.globalAlpha = 1 - loose; ctx.fillStyle = tone.name; ctx.beginPath(); for (const q of all) trace(q, 0); ctx.fill(); ctx.globalAlpha = 1;
}

// The weights that belong to the place under the plane, and how far that is from the end of the training.
// bend: 1 while it arrives, then the picture is not the flat sheet but what the training really had on its way, from the first
// random strips at the ridge to the name in the valley. open: 0 shows the finished name, 1 the truth.
const spot = [0, 0];
export function weightsAt(w, plane, { kind, sheet, marks, turn }, bend, open) {
  const x = plane.x / UNIT, z = plane.z / UNIT; toSheet(x, z, turn, spot); weights(sheet, spot[0], spot[1], w);
  const { end, xy } = sheet, far = i => Math.hypot(xy[i][0], xy[i][1]); let r = Math.hypot(spot[0], spot[1]);
  if (bend > .002) {
    const R = smooth(.35, 1.02, Math.hypot(x, z)) ** (kind === "tall" ? 3 : 1.6); let i = 0; while (i < xy.length - 2 && far(i + 1) > R) i++;
    if (marks[i + 1]) {
      const a = far(i), k = Math.max(0, Math.min(1, (a - R) / (a - far(i + 1) || 1))), m = marks[i], n = marks[i + 1];
      for (let j = 0; j < N; j++) w[j] += (m[j] + (n[j] - m[j]) * k - w[j]) * bend; r += (R - r) * bend;
    }
  }
  if (open < 1) for (let j = 0; j < N; j++) w[j] = end[j] + (w[j] - end[j]) * open;
  return r * open;
}
