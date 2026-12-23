// The flight: a rigid body in still air, pushed only by the numbers from the tunnel.
//
// Every step is plain adding, multiplying, dividing and square roots, with its own sine and
// arctangent, so that a flight in a link comes out the same on every machine, to the last digit.

const PI = 3.141592653589793, TAU = 6.283185307179586;
export function dsin(x) {
  x -= Math.round(x / TAU) * TAU;
  if (x > PI / 2) x = PI - x; else if (x < -PI / 2) x = -PI - x;
  const y = x * x;
  return x * (1 + y * (-1 / 6 + y * (1 / 120 + y * (-1 / 5040 + y * (1 / 362880 + y * (-1 / 39916800 + y / 6227020800))))));
}
export const dcos = (x) => dsin(x + PI / 2);
export function datan2(y, x) {
  const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
  if (ax + ay === 0) return 0;
  let t = ax > ay ? ay / ax : ax / ay, off = 0;
  if (t > 0.41421356237309503) { t = (t - 1) / (t + 1); off = PI / 4; }
  const s = t * t;
  let a = off + t * (1 + s * (-1 / 3 + s * (1 / 5 + s * (-1 / 7 + s * (1 / 9 + s * (-1 / 11 + s * (1 / 13 - s / 15 + s * s / 17)))))));
  if (ay > ax) a = PI / 2 - a;
  if (x < 0) a = PI - a;
  return y < 0 ? -a : a;
}

// The world, in metres, kilograms and seconds.
export const WORLD = {
  size: 0.4,          // every shape is this large across
  foam: 22,           // kg per cubic metre, light foam
  clip: 1,            // the clip weighs as much as the shape
  air: 1.3,           // cold air
  g: 9.81,
  cliff: 24,
  hand: 1.0,          // the hand is this far above the edge
  max: 8,             // hardest throw, metres per second
  spin: 0.06,         // drag of a turning plate, on top of what was measured
  dt: 1 / 480,
};

// The numbers are packed into bytes once and flown from those bytes, here and at the other end of a link.
const RANGE = [4, 5, 1, 8, 2];                 // lift, drag, moment, lift from turning, moment from turning
export function pack(table) {
  const b = new Uint8Array(table.length * 5);
  table.forEach((r, i) => r.forEach((v, k) => {
    v = Number.isFinite(v) ? v : 0;
    if (k === 1) v = Math.max(0.02, v);
    if (k === 3) v = Math.max(-2, Math.min(7, v));
    if (k === 4) v = Math.max(-1.6, Math.min(-0.04, v));  // turning is never helped along by noise
    b[i * 5 + k] = k === 1 ? Math.max(1, Math.min(255, Math.round(v / RANGE[k] * 255)))
      : Math.max(1, Math.min(255, Math.round(v / RANGE[k] * 127) + 128));
  }));
  return b;
}
export function unpack(b) {
  const n = b.length / 5, f = new Float64Array(b.length);
  for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) f[i * 5 + k] = k === 1 ? b[i * 5 + k] * RANGE[1] / 255 : (b[i * 5 + k] - 128) * RANGE[k] / 127;
  return f;
}

// Smooth, periodic look up. alpha in radians, start is the angle of the first tunnel in degrees.
const N = 36, STEP = TAU / N;
export function lookup(f, alpha, start, out) {
  let u = (alpha - start * PI / 180) / STEP;
  u -= Math.floor(u / N) * N;
  let i = Math.floor(u); const t = u - i; i %= N;
  const a = (i + N - 1) % N, c = (i + 1) % N, d = (i + 2) % N;
  for (let k = 0; k < 5; k++) {
    const p0 = f[a * 5 + k], p1 = f[i * 5 + k], p2 = f[c * 5 + k], p3 = f[d * 5 + k];
    out[k] = 0.5 * (2 * p1 + t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * p1 - p0 - 3 * p2 + p3))));
  }
  if (out[1] < 0.02) out[1] = 0.02;
  return out;
}

export function body(shape, clip) {
  const L = WORLD.size, m0 = WORLD.foam * shape.area * L * L, m1 = m0 * WORLD.clip, m = m0 + m1;
  const gx = (m0 * shape.cx + m1 * clip[0]) / m, gy = (m0 * shape.cy + m1 * clip[1]) / m;
  const I = L * L * (m0 * (shape.inertia / shape.area + (shape.cx - gx) ** 2 + (shape.cy - gy) ** 2)
    + m1 * ((clip[0] - gx) ** 2 + (clip[1] - gy) ** 2 + 0.0012));
  // points that can touch the snow
  const P = [];
  for (let i = 0; i < shape.X.length; i += 2) P.push([(shape.X[i] - gx) * L, (shape.Y[i] - gy) * L]);
  const e = shape.X.length - 1;
  if (!shape.closed) P.push([(shape.X[e] - gx) * L, (shape.Y[e] - gy) * L]);
  return { L, m, I, gx, gy, P, rim: 0.036 * L, reach: L };
}

export class Flight {
  // table: from unpack. pull: { speed, angle } of the throw.
  constructor(shape, clip, table, start, pull) {
    this.b = body(shape, clip);
    this.f = table; this.start = start;
    this.c = new Float64Array(5);
    const a = pull.angle;
    this.x = 0; this.y = WORLD.cliff + WORLD.hand;
    this.th = a; this.w = 0;
    this.vx = pull.speed * dcos(a); this.vy = pull.speed * dsin(a);
    this.t = 0; this.done = false; this.touched = 0; this.still = 0;
    this.alpha = 0; this.speed = pull.speed; this.turns = 0; this.top = this.y;
    this.hit = 0; this.hits = [];
  }

  step() {
    if (this.done) return;
    const { b, c } = this, W = WORLD, L = b.L;
    const near = this.y - b.reach < (this.x < 0.6 ? W.cliff : 0) + 0.02 || (this.x < 0.6 && this.y < W.cliff + 0.5);
    const sub = near ? 4 : 1, dt = W.dt / sub;
    for (let s = 0; s < sub; s++) {
      const cs = dcos(this.th), sn = dsin(this.th);
      // the tunnel turned the shape about the middle of its circle: speed of that point
      const rx = -(cs * b.gx - sn * b.gy) * L, ry = -(sn * b.gx + cs * b.gy) * L;
      const ux = this.vx - this.w * ry, uy = this.vy + this.w * rx;
      const V = Math.sqrt(ux * ux + uy * uy);
      let fx = 0, fy = -W.g * b.m, M = 0;
      if (V > 1e-6) {
        const ex = ux / V, ey = uy / V;
        let al = this.th - datan2(uy, ux);
        al -= Math.round(al / TAU) * TAU;
        this.alpha = al;
        lookup(this.f, al, this.start, c);
        const q = 0.5 * W.air * V * V * L, k = 0.25 * W.air * V * L * L * this.w; // k = q times the turning rate w L / 2V
        const lift = q * c[0] + k * c[3], drag = q * c[1];
        const ax = -drag * ex - lift * ey, ay = -drag * ey + lift * ex;
        M += (q * c[2] + k * c[4]) * L + rx * ay - ry * ax;
        fx += ax; fy += ay;
      }
      this.speed = V;
      M -= 0.5 * W.air * W.spin * this.w * (this.w < 0 ? -this.w : this.w) * L * L * L * L;
      if (near) {
        const r = this._snow(cs, sn, fx, fy, M, dt);
        fx = r[0]; fy = r[1]; M = r[2];
      }
      this.vx += fx / b.m * dt; this.vy += fy / b.m * dt; this.w += M / b.I * dt;
      this.x += this.vx * dt; this.y += this.vy * dt; this.th += this.w * dt;
      this.t += dt;
    }
    if (this.y > this.top) this.top = this.y;
    if (this.touched) {
      const v = this.vx * this.vx + this.vy * this.vy + (this.w * L) ** 2 * 0.2;
      this.still = v < 0.004 && this.hit > 0 ? this.still + W.dt : 0;
      if (this.still > 0.25 || this.t - this.touched > 7) this.done = true;
    }
    if (this.t > 90) this.done = true;
  }

  // Snow: gives way, holds what has gone in deep, does not bounce.
  _snow(cs, sn, fx, fy, M, dt) {
    const { b } = this, W = WORLD, n = b.P.length;
    this.hit = 0;
    let deep = 0;
    const mi = b.m / 5;
    for (let i = 0; i < n; i++) {
      const p = b.P[i], rx = cs * p[0] - sn * p[1], ry = sn * p[0] + cs * p[1];
      const x = this.x + rx, y = this.y + ry - b.rim;
      const floor = x < 0 ? W.cliff : 0;
      let d = floor - y, nx = 0, ny = 1;
      if (d <= 0) continue;
      if (x < 0 && -x < d) { d = -x; nx = 1; ny = 0; }
      if (d > 0.5) d = 0.5;
      const vx = this.vx - this.w * ry, vy = this.vy + this.w * rx;
      const vn = vx * nx + vy * ny, vt = -vx * ny + vy * nx;
      // push back: a little spring, a lot of crushing, only against the motion inwards
      let fn = 320 * d + (vn < 0 ? -vn * (14 + 420 * d) : -vn * 30 * d);
      if (fn < 0) fn = 0;
      const grip = 0.22 * fn + 260 * d;
      const slow = vt / (Math.abs(vt) + 0.04);
      const ft = -grip * slow;
      const ffx = mi * (fn * nx - ft * ny), ffy = mi * (fn * ny + ft * nx);
      fx += ffx; fy += ffy; M += rx * ffy - ry * ffx;
      this.hit++;
      if (d > deep) deep = d;
    }
    if (this.hit) {
      const v = Math.sqrt(this.vx * this.vx + this.vy * this.vy);
      if (!this.touched) { this.touched = this.t; this.touchX = this.x; this.touchV = v; this.touchA = this.th; }
      M -= this.w * b.I * 6 * (this.hit > 3 ? 1 : 0.4);
    }
    this.deep = deep;
    return [fx, fy, M];
  }
}

// Fly it at once, without watching. Used by the tests and by the sentence at the end.
export function flyOut(shape, clip, table, start, pull, every = 8) {
  const f = new Flight(shape, clip, table, start, pull), path = [];
  for (let i = 0; !f.done && i < 60000; i++) {
    if (i % every === 0) path.push([f.x, f.y, f.th, f.alpha, f.speed, f.t]);
    f.step();
  }
  path.push([f.x, f.y, f.th, f.alpha, f.speed, f.t]);
  return { x: f.x, t: f.touched, end: f, path };
}

// What kind of flight was it? path as above, before the touch down.
export function verdict(path, touched, x) {
  const p = path.filter((a) => a[5] <= touched);
  let turn = 0, most = 0, tops = 0, stalled = 0, back = 0, last = 0;
  for (let i = 1; i < p.length; i++) {
    turn += p[i][2] - p[i - 1][2];
    most = Math.max(most, Math.abs(turn));
    const vy = p[i][1] - p[i - 1][1];
    if (last > 0 && vy <= 0 && p[i][5] > 0.7) tops++;
    if (vy !== 0) last = vy;
    const a = Math.abs(p[i][3]);
    if (a > 0.35) stalled++;
    if (a > 1.6) back++;
  }
  const n = Math.max(1, p.length);
  const end = p[p.length - 1] || path[0], b = p[Math.max(0, p.length - 40)] || end;
  const slope = Math.atan2(b[1] - end[1], Math.max(0.01, end[0] - b[0]));
  if (most > 1.9 * Math.PI) return { kind: "tumble", turns: Math.round(most / TAU) };
  if (back / n > 0.6) return { kind: "backwards" };
  if (tops >= 2) return { kind: "porpoise", tops };
  if (slope > 1.05 && x < 14) return { kind: "brick" };
  if (stalled / n > 0.6) return { kind: "mush" };
  if (slope > 0.95) return { kind: x < 14 ? "brick" : "dive" };
  return { kind: "glide", ratio: 1 / Math.tan(Math.max(0.02, slope)) };
}
