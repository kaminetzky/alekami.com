// Thirty six tunnels, ten degrees apart, measuring lift, drag and pitching moment all the way round.
// While they measure, the wall of the shape rocks gently. The part of the answer that keeps time
// with the rocking is the pitch damping, which a still model cannot show.

import { Tunnels } from "./tunnel.js";

export const COUNT = 36;
export const START = -150;                       // the first tunnel, so that zero sits near the middle
export const angleOf = (i) => ((START + 10 * i + 180) % 360 + 360) % 360 - 180;
export const ROCK = 0.12;                        // rocking: speed of the tips over speed of the air
const LEVEL = { high: { w: 160, h: 128, size: 32 }, low: { w: 112, h: 90, size: 22 } };

export class Survey {
  constructor(ctx, o = {}) {
    const g = LEVEL[o.level || "high"];
    this.cols = o.cols || 6;
    this.tun = new Tunnels(ctx, {
      ...g, cols: this.cols, rows: COUNT / this.cols, U: 0.12, Re: 1000, every: 5, drift: 5, hold: 2,
      lines: o.lines || 18, slots: o.slots || 118, ...(o.tunnel || {}),
    });
    const t = this.tun;
    this.chord = t.size / t.U;                  // steps for the air to pass the shape once
    t.period = Math.round(3.2 * this.chord);
    t.swing = ROCK * 2 * t.U / t.size;
    this.settle = Math.round(8 * this.chord);
    this.goal = this.settle + Math.round(4 * t.period);
    this.angles = Array.from({ length: COUNT }, (_, i) => angleOf(i) * Math.PI / 180);
    t.setAngles(this.angles);
    this.now = new Float32Array(COUNT * 3);     // smoothed present force, for the eye
    this.clear();
  }

  clear() {
    this.sums = Array.from({ length: COUNT }, () => new Float64Array(6 + 9));
    this.now.fill(0);
    this.bad = false;
  }

  start(sdf) {
    this.tun.reset();
    this.tun.setShape(sdf);
    this.tun.fillSmoke();
    this.clear();
  }

  run(steps) {
    this.tun.run(steps, this.tun.t < this.goal + 40);
    this.tun.collect((i, t, fx, fy, m) => this._take(i, t, fx, fy, m));
  }

  _take(i, t, fx, fy, m) {
    const T = this.tun, q = 0.5 * T.U * T.U * T.size;
    let cd = -fx / q, cl = fy / q, cm = m / (q * T.size);
    if (!(Math.abs(cd) + Math.abs(cl) < 60)) { if (t > this.chord) this.bad = true; return; }
    // The walls are close, so the air squeezes past a little faster than it came. Taken out here.
    const k = squeeze(cd, T.size / T.h);
    cd *= k; cl *= k; cm *= k;
    const n = this.now, j = i * 3, e = 0.08;
    n[j] += (cd - n[j]) * e; n[j + 1] += (cl - n[j + 1]) * e; n[j + 2] += (cm - n[j + 2]) * e;
    if (t < this.settle) return;
    const s = this.sums[i], a = 2 * Math.PI * t / T.period, si = Math.sin(a), co = Math.cos(a);
    s[0] += 1; s[1] += si; s[2] += co; s[3] += si * si; s[4] += co * co; s[5] += si * co;
    const v = [cl, cd, cm];
    for (let c = 0; c < 3; c++) { s[6 + c * 3] += v[c]; s[7 + c * 3] += v[c] * si; s[8 + c * 3] += v[c] * co; }
  }

  get progress() { return Math.min(1, this.tun.t / this.goal); }
  get samples() { return this.sums[0][0]; }

  // [lift, drag, moment, lift from turning, moment from turning] for every angle
  table() {
    return this.sums.map((s) => {
      const f = (c) => solve3(s[0], s[1], s[2], s[3], s[5], s[4], s[6 + c * 3], s[7 + c * 3], s[8 + c * 3]);
      const L = f(0), D = f(1), M = f(2);
      return [L[0], D[0], M[0], L[1] / ROCK, M[1] / ROCK];
    });
  }
}

export function squeeze(cd, ratio) { return 1 / (1 + 0.5 * Math.max(0, cd) * ratio); }

// least squares for a + b sin + c cos
function solve3(n, s, c, ss, sc, cc, y, ys, yc) {
  if (n < 6) return [y / Math.max(1, n), 0, 0];
  const A = ss * cc - sc * sc, B = sc * c - s * cc, C = s * sc - ss * c, det = n * A + s * B + c * C;
  if (Math.abs(det) < 1e-9 * n * n * n) return [y / n, 0, 0];
  const E = n * cc - c * c, F = s * c - n * sc, G = n * ss - s * s;
  return [(A * y + B * ys + C * yc) / det, (B * y + E * ys + F * yc) / det, (C * y + F * ys + G * yc) / det];
}
