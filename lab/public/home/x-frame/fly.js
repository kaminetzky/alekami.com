// An X frame quadcopter, 31 cm from motor to motor, and the small network that flies it.
// Right-handed axes: x to the right of the page, y up the page, z out of the page towards the viewer. Metres, seconds, radians.
// The same file runs in the page, in the worker and in node.
(function (root) {
  "use strict";
  const DT = .02, G = 9.81, LIFT = 2.2,             // full throttle carries 2.2 times its weight
    ARM = .11, LAG = .06,                           // motors sit at (+-ARM, +-ARM) and need 60 ms to change speed
    DRAG = .4, SPINDRAG = 1.2, YAWDRAG = .6,
    K2 = .085 * .085, KZ2 = .12 * .12, REACTION = .016,   // radii of gyration squared, and rotor drag torque per thrust
    HOVER = Math.sqrt(1 / LIFT), GYRO = 1 - KZ2 / K2, A = G * LIFT / 4, KM = 1 - Math.exp(-DT / LAG),
    ROTOR = .075;
  const SX = [1, -1, -1, 1], SY = [1, 1, -1, -1], SPIN = [1, -1, 1, -1];
  const TX = SY.map(s => s * ARM / K2), TY = SX.map(s => -s * ARM / K2), TZ = SPIN.map(s => s * REACTION / KZ2);
  const NI = 18, NH = 32, NO = 4, NW = NH * (NI + 1) + NO * (NH + 1), REACH = .5;
  const SP = 4, SV = 1, SW = .15, SU = 3;           // scales of what the network sees
  const squash = x => x / Math.sqrt(1 + x * x);

  function rotation(q, o, R) {
    const w = q[o], x = q[o + 1], y = q[o + 2], z = q[o + 3];
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - w * z); R[2] = 2 * (x * z + w * y);
    R[3] = 2 * (x * y + w * z); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - w * x);
    R[6] = 2 * (x * z - w * y); R[7] = 2 * (y * z + w * x); R[8] = 1 - 2 * (x * x + y * y);
  }
  // State: 0-2 place, 3-5 speed, 6-9 quaternion, 10-12 turning rates, 13-16 motor speeds (0 to 1).
  // For the network place and speed are relative to where it should be, and the heading to where it should point.
  function see(s, o, R, obs, b) {
    const x = s[o], y = s[o + 1], z = s[o + 2], k = SP / Math.sqrt(1 + (x * x + y * y + z * z) / (REACH * REACH));
    const vx = s[o + 3], vy = s[o + 4], vz = s[o + 5];
    for (let j = 0; j < 3; j++) {
      obs[b + j] = k * (R[j] * x + R[j + 3] * y + R[j + 6] * z);
      obs[b + 3 + j] = SV * (R[j] * vx + R[j + 3] * vy + R[j + 6] * vz);
      obs[b + 9 + j] = SW * s[o + 10 + j];
    }
    obs[b + 6] = R[6]; obs[b + 7] = R[7]; obs[b + 8] = R[8] - 1;
    obs[b + 12] = R[3]; obs[b + 13] = R[0] - 1;
    for (let j = 0; j < 4; j++) obs[b + 14 + j] = SU * (s[o + 13 + j] - HOVER);
  }
  // Weights: hidden rows (NI and a bias each), then output rows (NH and a bias each).
  function think(w, obs, b, pre, h, hb, out, ob) {
    let k = 0;
    for (let i = 0; i < NH; i++) { let a = w[k + NI]; for (let j = 0; j < NI; j++) a += w[k + j] * obs[b + j]; k += NI + 1; pre[hb + i] = a; h[hb + i] = squash(a); }
    for (let i = 0; i < NO; i++) { let a = w[k + NH]; for (let j = 0; j < NH; j++) a += w[k + j] * h[hb + j]; k += NH + 1; out[ob + i] = a; }
  }
  function born(rng) {
    const w = new Float64Array(NW); let k = 0;
    const n = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(6.283185 * rng());
    for (let i = 0; i < NH; i++) { for (let j = 0; j < NI; j++) w[k++] = n() * .3; w[k++] = 0; }
    const y = 2 * HOVER - 1, bias = y / Math.sqrt(1 - y * y);
    for (let i = 0; i < NO; i++) { for (let j = 0; j < NH; j++) w[k++] = n() * .06; w[k++] = bias; }
    return w;
  }
  function random(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // One flying machine for the page: everything the training knows, plus the floor, ground effect and a hand that can hold it.
  class Drone {
    constructor(skid) {
      this.s = new Float64Array(17); this.s[6] = 1; this.skid = skid;       // skid: how high the lamp hangs when it stands
      this.R = new Float64Array(9); this.rel = new Float64Array(17); this.obs = new Float64Array(NI);
      this.pre = new Float64Array(NH); this.h = new Float64Array(NH); this.out = new Float64Array(NO);
      this.wind = [0, 0, 0]; this.hand = null; this.force = [0, 0, 0, 0, 0, 0];
      rotation(this.s, 6, this.R);
    }
    // w: weights, or null when nobody flies and the motors only turn at the speed idle (0 to 1). to: where it should be, { x, y, z, vx, vy, vz, turn }.
    step(w, to, idle = 0) {
      const s = this.s, R = this.R, r = this.rel, F = this.force;
      if (w) {
        r.set(s); r[0] -= to.x; r[1] -= to.y; r[2] -= to.z; r[3] -= to.vx; r[4] -= to.vy; r[5] -= to.vz;
        const c = Math.cos(to.turn / 2), d = -Math.sin(to.turn / 2);        // heading relative to the wanted one
        // Place and speed have to be seen in the same turned frame, so turn them too.
        const C = Math.cos(to.turn), S = Math.sin(to.turn), x = r[0], y = r[1], vx = r[3], vy = r[4];
        r[0] = C * x + S * y; r[1] = C * y - S * x; r[3] = C * vx + S * vy; r[4] = C * vy - S * vx;
        r[6] = c * s[6] - d * s[9]; r[7] = c * s[7] - d * s[8]; r[8] = c * s[8] + d * s[7]; r[9] = c * s[9] + d * s[6];
        rotation(r, 6, R); see(r, 0, R, this.obs, 0); think(w, this.obs, 0, this.pre, this.h, 0, this.out, 0);
      }
      for (let i = 0; i < 4; i++) s[13 + i] += ((w ? .5 + .5 * squash(this.out[i]) : idle) - s[13 + i]) * KM;
      // The feet are stiff springs, so close to the floor the same step is taken in five parts.
      const parts = s[2] < this.skid + .06 ? 5 : 1; let feet = 0;
      for (let i = 0; i < parts; i++) feet = this.push(DT / parts);
      if (feet > 2 && !w && Math.hypot(s[3], s[4], s[5]) < .05) for (let j = 0; j < 6; j++) s[j < 3 ? 3 + j : 7 + j] *= .7;    // it stands
      return feet;
    }
    push(dt) {
      const s = this.s, R = this.R, F = this.force;
      rotation(s, 6, R);
      F.fill(0);
      if (this.hand) this.hold();
      // The floor: four feet on springs with friction.
      let feet = 0;
      for (let i = 0; i < 4; i++) {
        const fx = SX[i] * .115, fy = SY[i] * .115, fz = -this.skid;
        const rx = R[0] * fx + R[1] * fy + R[2] * fz, ry = R[3] * fx + R[4] * fy + R[5] * fz, rz = R[6] * fx + R[7] * fy + R[8] * fz, deep = -(s[2] + rz);
        if (deep <= 0) continue;
        const wx = R[0] * s[10] + R[1] * s[11] + R[2] * s[12], wy = R[3] * s[10] + R[4] * s[11] + R[5] * s[12], wz = R[6] * s[10] + R[7] * s[11] + R[8] * s[12];
        const vx = s[3] + wy * rz - wz * ry, vy = s[4] + wz * rx - wx * rz, vz = s[5] + wx * ry - wy * rx;
        const N = Math.max(0, Math.min(40, deep * 900 - vz * 14)), v = Math.hypot(vx, vy) + .02, f = Math.min(.45 * N / v, 12);
        const Fx = -vx * f, Fy = -vy * f;
        F[0] += Fx; F[1] += Fy; F[2] += N; F[3] += ry * N - rz * Fy; F[4] += rz * Fx - rx * N; F[5] += rx * Fy - ry * Fx; feet++;
      }
      // Ground effect after Cheeseman and Bennett: close to the floor the same rotor speed carries more.
      const e = ROTOR / (4 * Math.max(.06, s[2])), ge = 1 / (1 - e * e);
      let f = 0, tx = 0, ty = 0, tz = 0;
      for (let i = 0; i < 4; i++) { const a = A * ge * s[13 + i] * s[13 + i]; f += a; tx += TX[i] * a; ty += TY[i] * a; tz += TZ[i] * a; }
      s[3] += dt * (R[2] * f + F[0] - DRAG * (s[3] - this.wind[0])); s[4] += dt * (R[5] * f + F[1] - DRAG * (s[4] - this.wind[1]));
      s[5] += dt * (R[8] * f + F[2] - G - DRAG * (s[5] - this.wind[2]));
      for (let j = 0; j < 3; j++) s[j] += dt * s[3 + j];
      const wx = s[10], wy = s[11], wz = s[12], T = j => R[j] * F[3] + R[j + 3] * F[4] + R[j + 6] * F[5];
      s[10] += dt * (tx + GYRO * wy * wz - SPINDRAG * wx + T(0) / K2); s[11] += dt * (ty - GYRO * wz * wx - SPINDRAG * wy + T(1) / K2);
      s[12] += dt * (tz - YAWDRAG * wz + T(2) / KZ2);
      turn(s, 6, s, 6, s[10], s[11], s[12], dt); rotation(s, 6, R);
      return feet;
    }
    // A finger pulls at one point of the frame like a rubber band.
    hold() {
      const s = this.s, R = this.R, h = this.hand, rx = R[0] * h.a + R[1] * h.b, ry = R[3] * h.a + R[4] * h.b, rz = R[6] * h.a + R[7] * h.b;
      let fx = (h.x - s[0] - rx) * 60 - (s[3] - h.vx) * 9, fy = (h.y - s[1] - ry) * 60 - (s[4] - h.vy) * 9;
      const k = Math.min(1, 22 / Math.hypot(fx, fy, 1e-6)); fx *= k; fy *= k;
      const F = this.force; F[0] += fx; F[1] += fy; F[2] += Math.max(0, Math.min(12, ((h.z || .2) - s[2]) * 60 - s[5] * 9)); F[3] += -rz * fy; F[4] += rz * fx; F[5] += (rx * fy - ry * fx) * .5;
    }
  }
  function turn(q, o, to, p, wx, wy, wz, dt = DT) {
    const w = q[o], x = q[o + 1], y = q[o + 2], z = q[o + 3], k = dt / 2;
    const a = w - k * (x * wx + y * wy + z * wz), b = x + k * (w * wx + y * wz - z * wy), c = y + k * (w * wy + z * wx - x * wz), d = z + k * (w * wz + x * wy - y * wx), n = Math.sqrt(a * a + b * b + c * c + d * d);
    to[p] = a / n; to[p + 1] = b / n; to[p + 2] = c / n; to[p + 3] = d / n; return n;
  }
  root.FLY = { DT, G, A, DRAG, SPINDRAG, YAWDRAG, GYRO, KM, TX, TY, TZ, HOVER, ARM, ROTOR, NI, NH, NO, NW, REACH, SP, SV, SW, SU, squash, rotation, see, think, turn, born, random, Drone };
})(typeof self !== "undefined" ? self : globalThis);
