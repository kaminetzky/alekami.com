// A paper plane. It lives in the same box as you and is carried round by the same gluing.
import { HX, HZ, WALL, CEIL, DOOR, SIDE, NEAR, act, wrap } from "./space.js";
import { EYE } from "./you.js";
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const BLOCKS = [[1.4, -1.42, .42, .95], [-1.5, -1.62, .34, 1.5], [-1.66, 2.06, .3, .8], [-1.14, 2.06, .3, .8], [1.8, 1.85, .22, 1.6]];

export class Plane {
  constructor() { this.on = false; this.p = [0, 0, 0]; this.v = [0, 0, 0]; this.s = 1; this.yaw = 0; this.pitch = 0; this.roll = 0; this.spin = [0, 0]; this.mode = "rest"; this.t = 0; this.far = 0; this.laps = 0; this.size = 1; this.pass = 0; this.good = false; }
  // fwd in the thrower's own frame
  launch(p, s, yaw, pitch, you) {
    this.on = true; this.mode = "fly"; this.p = p.slice(); this.s = s; this.t = 0; this.far = 0; this.laps = 0; this.size = .86; this.roll = 0;
    const cp = Math.cos(pitch), f = [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp * s];
    // thrown roughly at a repeat of you: a good throw. Anything else goes where it goes.
    // It takes one lap just past your ear, so that you see it come from behind, and the next one hits.
    this.pass = 1; const T = this.aim(you, f, .80, true); this.good = !!T; let d = f;
    if (T) { d = [T[0] - p[0], T[1] - p[1], T[2] - p[2]]; const l = Math.hypot(...d); d = d.map((x) => x / l); }
    const V = 2.6; this.v = [d[0] * V, d[1] * V + (T ? .50 : .35), d[2] * V]; this.face(1);
  }
  // the nearest repeat of the walker's head ahead of the plane, if a door is open on the way to it
  aim(you, f, min, first) {
    let best = null, bd = 9; const h = [you.p[0], 0, you.p[2]], P = this.p;
    if (this.pass) { // past the right ear, or the left one when that is nearer the middle of the door
      const alongZ = Math.abs(f[2]) > Math.abs(f[0]), i = alongZ ? 0 : 2; const right = alongZ ? -Math.sign(f[2]) * this.s : Math.sign(f[0]) * this.s; let o = right * (you.narrow ? .27 : .36); if (Math.abs(h[i] + o) > .44) o = -o; h[i] += o;
    }
    const test = (q, g) => {
      const dx = q[0] - P[0], dz = q[2] - P[2], l = Math.hypot(dx, dz), fl = Math.hypot(f[0], f[2]) || 1; if (l < .12 || l > 5.6 || l > bd) return;
      if ((dx * f[0] + dz * f[2]) / l / fl < min) return;
      if (g) { if (Math.abs(g.t[0]) > 1) { const k = (Math.sign(g.t[0]) * HX - P[0]) / dx; if (k > 1 || k < 0 || Math.abs(P[2] + dz * k) > SIDE.half - .08) return; }
        else { const k = (Math.sign(g.t[2]) * HZ - P[2]) / dz; if (k > 1 || k < 0 || Math.abs(P[0] + dx * k) > DOOR.half - .08) return; } }
      bd = l; best = q;
    };
    if (!first && this.far > 1) test(h, null);
    for (let i = 0; i < 4; i++) test(act(NEAR[i], h), NEAR[i]);
    if (best) best = [best[0], EYE + (this.pass ? .07 : .045), best[2]];
    return best;
  }
  face(k) {
    const v = this.v, cx = v[0], cz = v[2] * this.s, y = Math.atan2(cx, -cz); let d = y - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * k; const pi = Math.atan2(v[1], Math.hypot(cx, cz)); this.pitch += (pi * .8 + .05 - this.pitch) * k; this.roll += (clamp(-d * 9, -.8, .8) - this.roll) * Math.min(1, k * .35);
  }
  drop(nx, nz) {
    this.mode = "fall"; const v = this.v; v[0] = v[0] * .12 + nx * .55; v[2] = v[2] * .12 + nz * .55; v[1] = .5; this.spin = [2.4 + Math.random() * 2, (Math.random() - .5) * 7]; this.t = 0;
  }
  // returns "hit" when it reaches the back of your head, "bump" on a wall, "land" on the floor
  step(dt, you) {
    if (!this.on || this.mode === "rest") return 0; const p = this.p, v = this.v; this.t += dt; let ev = 0;
    if (this.mode === "fly") {
      const sp = Math.hypot(...v), T = this.far < 14 ? this.aim(you, v, .86, false) : null;
      let ax = 0, ay = 0, az = 0;
      if (T) { const dx = T[0] - p[0], dy = T[1] - p[1], dz = T[2] - p[2], tau = Math.max(.12, Math.hypot(dx, dz) / Math.max(sp, .5)); const g = 2 / (tau * tau); ax = clamp((dx - v[0] * tau) * g, -3, 3); ay = clamp((dy - v[1] * tau) * g, -.75, 1.6); az = clamp((dz - v[2] * tau) * g, -3, 3); }
      else { const sink = this.far < 14 ? -.22 : -.6; ay = (sink - v[1]) * 1.6; }
      ay += Math.sin(this.t * 5.2) * .35;
      this.size += (1.3 - this.size) * dt * 3; const want = 2.1 - Math.max(0, this.far - 14) * .1, dr = (Math.max(1.2, want) - sp) * .9; ax += v[0] / sp * dr; az += v[2] / sp * dr;
      v[0] += ax * dt; v[1] += ay * dt; v[2] += az * dt; this.face(1 - Math.exp(-dt * 10));
    } else {
      v[1] -= 9.8 * dt; const k = Math.exp(-dt * 5.5); v[1] *= k; v[0] *= Math.exp(-dt * 1.2); v[2] *= Math.exp(-dt * 1.2);
      this.yaw += this.spin[0] * dt; this.roll += this.spin[1] * dt; this.pitch += (-.35 - this.pitch) * dt * 3;
    }
    const nx = p[0] + v[0] * dt, ny = p[1] + v[1] * dt, nz = p[2] + v[2] * dt; this.far += Math.hypot(v[0], v[2]) * dt;
    const m = this.mode === "fly" ? .05 : .16; let hx = 0, hz = 0;
    const inX = Math.abs(nz) < SIDE.half - .03 && ny < SIDE.h, inZ = Math.abs(nx) < DOOR.half - .03 && ny < DOOR.h;
    if (!inX) { if (nx > HX - m) hx = -1; if (nx < -HX + WALL + m) hx = 1; }
    if (!inZ) { if (nz > HZ - m) hz = -1; if (nz < -HZ + WALL + m) hz = 1; }
    for (const [cx, cz, r, h] of BLOCKS) { const dx = nx - cx, dz = nz - cz, d = Math.hypot(dx, dz); if (ny < h && d < r) { hx = dx / d; hz = dz / d; } }
    if (hx || hz) { if (this.mode === "fly") { this.drop(hx, hz); ev = "bump"; } else { if (hx) v[0] = Math.abs(v[0]) * hx * .5; if (hz) v[2] = Math.abs(v[2]) * hz * .5; } }
    else { p[0] = nx; p[2] = nz; }
    p[1] = Math.min(ny, CEIL - .06); if (ny > CEIL - .06) v[1] = -Math.abs(v[1]) * .3;
    if (p[1] < .055) { p[1] = .055; this.mode = "slide"; }
    if (this.mode === "slide") {
      const k = Math.exp(-dt * 5); v[0] *= k; v[2] *= k; v[1] = 0; p[1] = .055; const e = 1 - Math.exp(-dt * 9); this.spin[0] *= k; this.roll = Math.atan2(Math.sin(this.roll), Math.cos(this.roll)); this.roll += ((this.roll > 0 ? .5 : -.5) - this.roll) * e; this.pitch += (.0 - this.pitch) * e;
      if (Math.hypot(v[0], v[2]) < .01 && Math.abs(this.spin[0]) < .02) { this.mode = "rest"; ev = "land"; }
    }
    wrap(this);
    if (this.mode === "fly" && this.far > .9) {
      const dx = p[0] - you.p[0], dy = p[1] - EYE - .04, dz = p[2] - you.p[2], d = Math.hypot(dx, dz);
      if (this.pass && d < .62 && dx * v[0] + dz * v[2] > 0) { this.pass = 0; ev = "pass"; }
      else if (!this.pass && d < .27 && Math.abs(dy) < .22 && dx * v[0] + dz * v[2] < 0) { this.drop(dx / d * 1.1, dz / d * 1.1); ev = "hit"; }
    }
    return ev;
  }
  // columns: right, up, back, in room coordinates. s turns the whole thing into its mirror image.
  axes(out, o) {
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), cr = Math.cos(this.roll), sr = Math.sin(this.roll), s = this.s;
    const f = [sy * cp, sp, -cy * cp], r = [cy, 0, sy], u = [-sy * sp, cp, cy * sp];
    for (let i = 0; i < 3; i++) { const k = i === 2 ? s : 1; out[o + i] = (r[i] * cr + u[i] * sr) * k; out[o + 4 + i] = (u[i] * cr - r[i] * sr) * k; out[o + 8 + i] = -f[i] * k; }
  }
}
