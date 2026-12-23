// The free yarn. One point per stitch, so a kink is a whole stitch long and the shader draws it from the slack.
// Two pieces share one polyline:
//   strand   a fixed number of nodes between the cloth and the hand (or the pile). Yarn runs through it.
//   chain    points that have left the hand. They fall, land on the pile, and go to sleep for good.
// The pile is a height field: a landing point raises it by the volume of its own yarn, and slides if the slope is too steep.
// Yarn numbers run from 0 (first stitch cast on) to N (last stitch) and on to N + T (the tip of the loose end).

import { LOOP, SHAPE, PW } from "./yarn.js";

export const M = 40;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export class Sim {
  reset(g, T) {
    this.g = g; this.N = g.cols * g.rows; this.T = T; this.L = LOOP * g.w; this.r = g.w * SHAPE.R;
    const zh = this.zh = clamp(g.H * 0.2, 62, 200);
    this.floor = g.H - zh * 0.3 - 5;
    const cap = this.N + 80 + M;
    this.rows = Math.ceil(cap / PW);
    this.pos = new Float32Array(this.rows * PW * 4);
    this.vel = new Float32Array(cap * 3);
    this.still = new Int16Array(cap);                                  // -1 asleep, otherwise steps in contact
    this.hc = Math.max(8, g.w * 1.15); this.hnx = Math.ceil(g.W / this.hc) + 1; this.hnz = Math.ceil(2 * zh / this.hc);
    this.hx0 = 0; this.hz0 = -zh;
    this.H = new Float32Array(this.hnx * this.hnz);
    this.dep = Math.PI * this.r * this.r * this.L / 0.27 / (this.hc * this.hc);
    this.n = 0; this.out = 0; this.first = 0; this.dirty = 0; this.heapDirty = true;
    this.sx = new Float64Array(M); this.sy = new Float64Array(M); this.sz = new Float64Array(M);
    this.ox = new Float64Array(M); this.oy = new Float64Array(M); this.oz = new Float64Array(M);
    this.Y = T; this.energy = 1; this.angle = 0; this.hand = null; this.gust = 0; this.time = 0;
    this.px = g.W / 2; this.py = this.floor; this.drop = 0; this.on = 0; this.ax = g.W / 2; this.heave = 0;
  }
  // A hand that is above the hem holds a bight: the yarn goes up to it, over a finger and straight down again,
  // and only opens into loops below the cloth. So the words stay clear. The way down belongs to the strand and is paid for in yarn.
  get down() { return this.drop > 0 ? Math.hypot(this.ax - this.sx[M - 1], this.drop) / (this.L * 0.965) : 0; }
  sag(x, y, rate, dt, spare) {
    const g = this.g, s = clamp((rate - 4) / 26, 0, 1); this.on = Math.max(this.on, s * s * (3 - 2 * s));
    const t = this.on * clamp(this.cloth + g.w * 1.5 + 8 + 16 * Math.min(1, rate / 90) - y, 0, Math.max(0, this.floor - this.heapAt(x, 0) - 24 - y));
    this.drop = t > this.drop ? Math.min(t, this.drop + Math.max(0, spare) * this.L * 0.9) : Math.max(t, this.drop - dt * 2400);
    if (this.drop < 1) this.ax = x; else this.ax = x + clamp((this.ax - x) * Math.exp(-dt * 13), -0.5 * this.drop, 0.5 * this.drop);
  }
  fold() {                                                             // let go of the bight: up and down become one free strand
    if (this.drop > 0 && this.Y > 0) {
      const e = M - 1, d = Math.min(this.down, this.Y * 0.9), up = this.Y - d, hy = this.sy[e], tmp = new Float64Array(M);
      for (const [A, end] of [[this.sx, this.ax], [this.ox, this.ax], [this.sy, hy + this.drop], [this.oy, hy + this.drop], [this.sz, this.sz[e]], [this.oz, this.sz[e]]]) {
        for (let i = 0; i < M; i++) { const s = i / e * this.Y; if (s <= up) { const u = s / up * e, j = Math.min(M - 2, u | 0); tmp[i] = A[j] + (A[j + 1] - A[j]) * (u - j); } else tmp[i] = A[e] + (end - A[e]) * (s - up) / d; }
        A.set(tmp);
      }
    }
    this.drop = 0; this.on = 0;
  }
  hang(x, y) {                                                         // put the strand below x,y at rest
    const l = this.Y * this.L * 0.66 / (M - 1);
    for (let i = 0; i < M; i++) {
      const yy = y + i * l, over = Math.max(0, yy - this.floor);
      const din = x > this.g.W / 2 ? -1 : 1, u = over / 26;      // what reaches the floor lies in a loop, towards the middle
      this.sx[i] = this.ox[i] = clamp(x + din * (Math.sin(i * 0.25) * 3 + over * 0.93), 14, this.g.W - 14); this.sy[i] = this.oy[i] = Math.min(yy, this.floor); this.sz[i] = this.oz[i] = i * 0.4 + 4 + Math.sin(Math.min(1.9, u / 5) * 1.6) * this.zh * 0.3;
    }
  }
  heapAt(x, z) {
    const { hc, hnx, hnz, H } = this, u = clamp((x - this.hx0) / hc - 0.5, 0, hnx - 1.001), v = clamp((z - this.hz0) / hc - 0.5, 0, hnz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * hnx + i;
    const i1 = i < hnx - 1 ? 1 : 0, j1 = j < hnz - 1 ? hnx : 0;
    return (H[k] * (1 - a) + H[k + i1] * a) * (1 - b) + (H[k + j1] * (1 - a) + H[k + i1 + j1] * a) * b;
  }
  deposit(x, z, sign) {
    const { hc, hnx, hnz, H } = this, u = (x - this.hx0) / hc - 0.5, v = (z - this.hz0) / hc - 0.5, i0 = Math.round(u), j0 = Math.round(v);
    let sum = 0;
    for (let p = 0; p < 2; p++) for (let j = j0 - 2; j <= j0 + 2; j++) for (let i = i0 - 2; i <= i0 + 2; i++) {
      if (i < 0 || j < 0 || i >= hnx || j >= hnz) continue;
      const w = Math.exp(-((i - u) * (i - u) + (j - v) * (j - v)) / 1.7);
      if (!p) sum += w; else { const k = j * hnx + i; H[k] = Math.max(0, H[k] + sign * this.dep * w / sum); }
    }
    this.heapDirty = true;
  }
  put(k, x, y, z, vx, vy, vz) {
    const p = this.pos, q = k * 4, v = k * 3;
    p[q] = x; p[q + 1] = y; p[q + 2] = z; p[q + 3] = this.N + this.T - k;
    this.vel[v] = vx; this.vel[v + 1] = vy; this.vel[v + 2] = vz; this.still[k] = 0;
    if (k < this.dirty) this.dirty = k;
  }
  // cut the strand at fraction f: what lies beyond becomes chain
  letGo(f) {
    this.fold();
    const { N, T } = this, sEnd = N + T - this.out, s0 = sEnd - this.Y, sf = s0 + this.Y * f, X = this.sx, Yy = this.sy, Z = this.sz;
    const at = (s, A) => { const u = clamp((s - s0) / Math.max(this.Y, 1e-6), 0, 1) * (M - 1), i = Math.min(M - 2, u | 0), a = u - i; return A[i] * (1 - a) + A[i + 1] * a; };
    const want = Math.max(0, Math.floor(N + T - sf + 1e-6) + (N + T - sf > 0.01 ? 1 : 0));
    for (let k = this.n; k < want; k++) {
      const s = N + T - k, u = clamp((s - s0) / Math.max(this.Y, 1e-6), 0, 1) * (M - 1), i = Math.min(M - 2, u | 0);
      this.put(k, at(s, X), at(s, Yy), at(s, Z), (X[i] - this.ox[i]) * 60, (Yy[i] - this.oy[i]) * 60, 0);
    }
    this.n = Math.max(this.n, want);
    if (f > 0) {
      const nx = [], ny = [], nz = [];
      for (let i = 0; i < M; i++) { const s = s0 + (sf - s0) * i / (M - 1); nx.push(at(s, X)); ny.push(at(s, Yy)); nz.push(at(s, Z)); }
      for (let i = 0; i < M; i++) { this.sx[i] = this.ox[i] = nx[i]; this.sy[i] = this.oy[i] = ny[i]; this.sz[i] = this.oz[i] = nz[i]; }
    }
    this.out = N + T - sf; this.Y = Math.max(0, sf - s0); this.energy = 1;
  }
  // yarn leaves the hand
  feed(amount, x, y, vx, vy, rate) {
    this.Y -= amount; if (this.drop > 0) { x = this.ax; y += this.drop; }
    const o = this.out + amount, R = Math.min(this.L * (0.5 + Math.min(1, rate / 260) * 1.15), 70);
    while (this.n <= o) {
      const k = this.n;
      const rr = R * (0.65 + 0.35 * Math.sin(k * 0.043 + 1)), wide = (22 + this.heapAt(x, 0) * 1.7) * Math.min(1, rate / 90);
      this.angle += Math.min(1.1, this.L * (0.46 + 0.12 * Math.sin(k * 0.31)) / rr);
      const a = this.angle, wx = (Math.sin(k * 0.0171 + 2) + Math.sin(k * 0.0407) * 0.8) * wide, wz = Math.sin(k * 0.0263 + 0.5) * Math.min(this.zh * 0.62, 20 + wide);
      const X = clamp(x + wx + Math.cos(a) * rr, 10, this.g.W - 10), Z = clamp(wz + Math.sin(a) * rr * 0.9, -this.zh + 6, this.zh - 6);
      const top = this.floor - this.heapAt(X, Z) - this.r - 8;
      this.put(k, X, Math.min(y + Math.sin(a * 0.5) * rr * 0.3, top), Z, vx * 0.25 + Math.cos(a) * rate * 0.35, vy * 0.2 + 60 + rate * 0.3, Math.sin(a) * rate * 0.3);
      this.n++;
      if (this.n + M + 4 >= this.still.length) break;
    }
    this.out = o; this.energy = 1;
  }
  // the needles take yarn back: the last to land is the first to go
  take(out) {
    this.out = Math.max(0, out);
    const want = out <= 0.02 ? 0 : Math.floor(this.out) + 1;
    while (this.n > want) { const k = --this.n, q = k * 4; if (this.still[k] < 0) this.deposit(this.pos[q], this.pos[q + 2], -1); }
    if (this.first > this.n) this.first = this.n;
    this.dirty = Math.min(this.dirty, this.n); this.energy = 1;
    if (!this.n) this.H.fill(0);
  }
  step(dt, F, end) {                                                   // F: where the cloth lets go. end: the pinned far end, or null
    const { pos: p, vel: v, still, floor, L, r, zh, g } = this, W = g.W;
    this.time += dt;
    const grav = 2500, n = this.n;
    let moved = 0;
    // strand
    const { sx, sy, sz, ox, oy, oz } = this, held = !!end;
    if (this.Y > 0 && F) {
      this.rest = held || this.gust || this.awake || this.pull ? 0 : (this.rest || 0) + dt;
      const hi = Math.max(0.3, (this.Y - this.down) * L * 0.965 / (M - 1)), lo = hi * 0.60, damp = Math.exp(-dt * (held ? 11 : 2.4 + Math.pow(this.rest, 3) * 1.2));
      for (let i = 1; i < M; i++) {
        const vx = (sx[i] - ox[i]) * damp, vy = (sy[i] - oy[i]) * damp, vz = (sz[i] - oz[i]) * damp;
        moved = Math.max(moved, Math.abs(vx) + Math.abs(vy));
        ox[i] = sx[i]; oy[i] = sy[i]; oz[i] = sz[i];
        const wind = this.gust * (i / M) * Math.sin(this.time * 3.1 - i * 0.11);
        sx[i] += vx + wind * dt * dt; sy[i] += vy + (grav - Math.abs(wind) * 0.45 - this.heave * i * i / (M * M)) * dt * dt; sz[i] += vz;
      }
      sx[0] = ox[0] = F.x; sy[0] = oy[0] = F.y; sz[0] = oz[0] = F.z || 0;
      const e = M - 1;
      for (let it = 0; it < 14; it++) {
        if (held) { sx[e] = end.x; sy[e] = end.y; sz[e] = end.z ?? 12; }
        const back = it & 1;
        for (let c = 0; c < e; c++) {
          const i = back ? e - 1 - c : c, j = i + 1;
          let dx = sx[j] - sx[i], dy = sy[j] - sy[i], dz = sz[j] - sz[i]; const d = Math.hypot(dx, dy, dz) || 1e-6;
          const t = d > hi ? hi : d < lo ? lo : held ? 0 : lo * 1.1; if (!t) continue;
          const k = (d - t) / d * (d > hi ? 1 : d < lo ? 0.35 : 0.02), wi = i === 0 ? 0 : 1, wj = j === e && held ? 0 : 1, s = wi + wj; if (!s) continue;
          dx *= k / s; dy *= k / s; dz *= k / s;
          if (wi) { sx[i] += dx; sy[i] += dy; sz[i] += dz; } if (wj) { sx[j] -= dx; sy[j] -= dy; sz[j] -= dz; }
        }
        // a little stiffness: wool does not fold flat on itself
        for (let i = 1; i < e; i++) { const mx = (sx[i - 1] + sx[i + 1]) / 2 - sx[i], my = (sy[i - 1] + sy[i + 1]) / 2 - sy[i]; sx[i] += mx * 0.06; sy[i] += my * 0.06; }
      }
      for (let i = 1; i < M; i++) {
        const top = floor - this.heapAt(sx[i], sz[i]) - r * 0.6;
        if (sy[i] > top && !(held && i === e)) { sy[i] = top; ox[i] = sx[i] - (sx[i] - ox[i]) * 0.35; oy[i] = sy[i]; }
        if (i > 1 && sy[i] < this.cloth && sz[i] < g.w * Math.min(1, i / 5)) sz[i] = g.w * Math.min(1, i / 5);
        if (!held) { if (sx[i] < 10) sx[i] = 10; else if (sx[i] > W - 10) sx[i] = W - 10; if (sy[i] < top - 2) sz[i] += (6 + i * 0.4 - sz[i]) * 0.02; }
      }
    }
    // chain
    const hi = L * 0.94, lo = L * 0.52, air = Math.exp(-dt * 2.6);
    for (let k = this.first; k < n; k++) {
      if (still[k] < 0) continue;
      const q = k * 4, u = k * 3;
      v[u] *= air; v[u + 1] = v[u + 1] * air + grav * dt; v[u + 2] *= air;
      p[q] += v[u] * dt; p[q + 1] += v[u + 1] * dt; p[q + 2] += v[u + 2] * dt;
    }
    const lastLoose = n > 0 && still[n - 1] >= 0 && this.Y > 0 && F, gap = clamp(this.out - (n - 1), 0.02, 1);
    const kx = held && this.drop > 0 ? this.ax : 0, ky = held ? this.drop : 0;      // where the free yarn starts: the hand, or the lower end of the bight
    for (let it = 0; it < 4; it++) {
      if (lastLoose) {
        const q = (n - 1) * 4, u = q / 4 * 3, e = M - 1, dx = p[q] - (kx || sx[e]), dy = p[q + 1] - sy[e] - ky, dz = p[q + 2] - sz[e], d = Math.hypot(dx, dy, dz) || 1e-6, h = Math.max(3, hi * gap);
        if (d > h) { const k = (d - h) / d, a = held ? 1 : 0.7; p[q] -= dx * k * a; p[q + 1] -= dy * k * a; p[q + 2] -= dz * k * a; v[u] -= dx * k * a / dt * 0.5; v[u + 1] -= dy * k * a / dt * 0.5; v[u + 2] -= dz * k * a / dt * 0.5; if (!held) { sx[e] += dx * k * 0.3; sy[e] += dy * k * 0.3; } }
      } else if (n > 0 && still[n - 1] < 0 && this.Y > 0 && F && !held) {
        const q = (n - 1) * 4, e = M - 1, dx = p[q] - sx[e], dy = p[q + 1] - sy[e], d = Math.hypot(dx, dy) || 1e-6, h = Math.max(3, hi * gap);
        if (d > h) { const k = (d - h) / d; sx[e] += dx * k; sy[e] += dy * k; }
      }
      for (let k = n - 1; k > Math.max(0, this.first - 1); k--) {
        const a = still[k] >= 0 ? 1 : 0, b = still[k - 1] >= 0 ? 1 : 0; if (!(a + b)) continue;
        const q = k * 4, w = q - 4; let dx = p[w] - p[q], dy = p[w + 1] - p[q + 1], dz = p[w + 2] - p[q + 2]; const d = Math.hypot(dx, dy, dz) || 1e-6;
        const t = d > hi ? hi : d < lo ? lo : lo * 1.06;                 // between the two the kinks pull it short again
        const c = (d - t) / d / (a + b) * (d > hi ? 1 : d < lo ? 0.3 : 0.05); dx *= c; dy *= c; dz *= c; const f = 0.42 / dt;
        if (a) { p[q] += dx; p[q + 1] += dy; p[q + 2] += dz; const u = k * 3; v[u] += dx * f; v[u + 1] += dy * f; v[u + 2] += dz * f; }
        if (b) { p[w] -= dx; p[w + 1] -= dy; p[w + 2] -= dz; const u = k * 3 - 3; v[u] -= dx * f; v[u + 1] -= dy * f; v[u + 2] -= dz * f; }
      }
    }
    let awake = 0; const front = g.w * 1.3;
    for (let k = this.first; k < n; k++) {
      if (still[k] < 0) continue;
      const q = k * 4, u = k * 3; awake++;
      let x = p[q], z = p[q + 2];
      if (x < 8) { x = 8; v[u] = Math.abs(v[u]) * 0.2; } else if (x > W - 8) { x = W - 8; v[u] = -Math.abs(v[u]) * 0.2; }
      if (z < -zh + 4) { z = -zh + 4; v[u + 2] *= -0.2; } else if (z > zh - 4) { z = zh - 4; v[u + 2] *= -0.2; }
      if (p[q + 1] < this.cloth && z < front) { z = front; if (v[u + 2] < 0) v[u + 2] = 0; }        // in front of the cloth, never through it
      const h = this.heapAt(x, z), top = floor - h - r;
      if (p[q + 1] >= top) {
        const c = this.hc, gx = (this.heapAt(x + c, z) - this.heapAt(x - c, z)) / (2 * c), gz = (this.heapAt(x, z + c) - this.heapAt(x, z - c)) / (2 * c), sl = Math.hypot(gx, gz);
        p[q + 1] = top; if (v[u + 1] > 0) v[u + 1] *= -0.06;
        const fr = Math.exp(-dt * 26); v[u] *= fr; v[u + 2] *= fr;
        if (sl > 0.55 && still[k] < 70) { const a = Math.min(2.2, sl - 0.45) * 9000 * dt / sl; v[u] -= gx * a; v[u + 2] -= gz * a; if (sl > 1.4 && still[k] > 20) still[k] -= 1; }
        still[k]++;
        const sp = Math.abs(v[u]) + Math.abs(v[u + 2]);
        if ((still[k] > 7 && sp < 30 && sl < 0.75) || still[k] > 80) { still[k] = -1; this.deposit(x, z, 1); }
      }
      p[q] = x; p[q + 2] = z;
    }
    while (this.first < n && still[this.first] < 0) this.first++;
    if (this.first < this.dirty) this.dirty = this.first;
    this.awake = awake;
    this.energy = Math.max(awake ? 1 : 0, this.rest > 4.5 ? 0 : Math.min(1, moved / dt / 60));
    return this.energy;
  }
  // write the strand behind the chain and say which rows of the texture changed
  polyline(U) {
    const p = this.pos, n = this.n; let q = n * 4;
    const s1 = this.N + this.T - this.out;
    let c = n; const X = this.tx ||= new Float64Array(M), Yy = this.ty ||= new Float64Array(M), Z = this.tz ||= new Float64Array(M);
    for (const [a, b] of [[this.sx, X], [this.sy, Yy], [this.sz, Z]]) {      // drawn a little smoother than it is solved, so the kinks stay even
      b.set(a); for (let t = 0; t < 4; t++) { let l = b[0]; for (let i = 1; i < M - 1; i++) { const m = b[i]; b[i] = l * 0.25 + m * 0.5 + b[i + 1] * 0.25; l = m; } }
    }
    const e = M - 1, d = this.down, s2 = s1 - d;
    if (this.Y > 0 && d > 0) for (let i = 0; i < 9; i++, q += 4, c++) { const a = i / 9, b = 1 - a; p[q] = X[e] + (this.ax - X[e]) * b * b; p[q + 1] = Yy[e] + this.drop * b; p[q + 2] = Z[e]; p[q + 3] = s1 - d * a; }
    if (this.Y > 0) for (let i = e; i >= 0; i--, q += 4, c++) { p[q] = X[i]; p[q + 1] = Yy[i]; p[q + 2] = Z[i]; p[q + 3] = U + (s2 - U) * i / e; }
    const from = Math.max(0, Math.min(this.dirty, n) - 1);
    this.dirty = n; this.count = c;
    return from;
  }
  // a pile that was never dropped, for a window that changed its size half way through
  scatter(count, x) {
    const s = Math.max(60, this.g.W * 0.2);
    let a = 0, seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let cx = x, cz = 0;
    for (let k = 0; k < count; k++) {
      a += 0.5 + rnd() * 0.4; cx += (x + (rnd() + rnd() + rnd() - 1.5) * 4.4 * s - cx) * 0.055; cz += ((rnd() - 0.5) * 1.7 * this.zh - cz) * 0.05;
      { const c = this.hc * 2, gx = this.heapAt(cx + c, cz) - this.heapAt(cx - c, cz), gz = this.heapAt(cx, cz + c) - this.heapAt(cx, cz - c); cx = clamp(cx - gx * 0.35, 40, this.g.W - 40); cz = clamp(cz - gz * 0.35, -this.zh + 30, this.zh - 30); }
      let X = clamp(cx + Math.cos(a) * 34, 9, this.g.W - 9), Z = clamp(cz + Math.sin(a) * 30, -this.zh + 5, this.zh - 5);
      for (let t = 0; t < 2; t++) { const c = this.hc, gx = this.heapAt(X + c, Z) - this.heapAt(X - c, Z), gz = this.heapAt(X, Z + c) - this.heapAt(X, Z - c); if (Math.hypot(gx, gz) < 1.4 * c) break; X = clamp(X - Math.sign(gx) * c, 9, this.g.W - 9); Z = clamp(Z - Math.sign(gz) * c, -this.zh + 5, this.zh - 5); }
      this.put(k, X, this.floor - this.heapAt(X, Z) - this.r, Z, 0, 0, 0); this.still[k] = -1; this.deposit(X, Z, 1);
    }
    this.n = count; this.first = count; this.out = Math.max(0, count - 0.5); this.dirty = 0;
  }
}
