// You: where you stand, which way round you are, and how the coat moves.
import { HX, HZ, WALL, DOOR, SIDE, wrap } from "./space.js";

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
export const angle = (a) => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
const R = 0.27;
// round obstacles: x, z, radius
const THINGS = [[1.4, -1.42, .5], [-1.5, -1.62, .42], [-1.68, 2.08, .4], [-1.38, 2.08, .4], [-1.1, 2.08, .4], [1.8, 1.85, .36]];
export const EYE = 1.615;

export class You {
  constructor() {
    this.p = [0, 0, .62]; this.s = 1; this.yaw = 0; this.pitch = 0; this.v = [0, 0];     // v in the walker's own frame
    this.body = 0; this.bodyRate = 0; this.phase = 0; this.amp = 0; this.bob = 0; this.time = 0; this.turned = 0;
    this.sway = [0, 0]; this.swayV = [0, 0]; this.tail = [0, 0]; this.tailV = [0, 0]; this.hat = [0, 0]; this.hatV = [0, 0];
    this.kick = 0; this.kickV = 0; this.arm = 0; this.hand = [.24, 1.35, -.46]; this.reach = [0, 0]; this.pull = 0; this.pocket = 0;
    this.armL = 0; this.gaze = [0, 0]; this.wave = 0; this.hop = -1; this.hatY = 0; this.tip = 0; this.brim = .3; this.steps = 0; this.side = 0; this.front = 0; this.narrow = false;
    this.el = [0, 0, 0]; this.er = [0, 0, 0]; this.hl = [0, 0, 0]; this.hr = [0, 0, 0]; this.fl = [0, 0, 0, 0]; this.fr = [0, 0, 0, 0]; this.kl = [0, 0, 0]; this.kr = [0, 0, 0];
  }
  // want: direction in the walker's own frame (x right of yaw 0, z towards the viewer), length = speed
  move(dt, wx, wz) {
    const k = 1 - Math.exp(-dt * 7); this.v[0] += (wx - this.v[0]) * k; this.v[1] += (wz - this.v[1]) * k;
    if (Math.hypot(wx, wz) < .01 && Math.hypot(this.v[0], this.v[1]) < .015) this.v[0] = this.v[1] = 0;
    const p = this.p, ox = p[0], oz = p[2]; let x = p[0] + this.v[0] * dt, z = p[2] + this.s * this.v[1] * dt;
    // doors pull you gently to their middle, so nobody gets caught on a frame
    const sp = Math.hypot(this.v[0], this.v[1]);
    if (sp > .2) {
      const rz = this.v[1] / sp, rx = this.v[0] / sp;
      if (Math.abs(rz) > .75 && HZ - Math.abs(z) < 1.7 && Math.abs(x) < 1.05 && Math.abs(x) > .2 && Math.sign(this.s * rz) === Math.sign(z)) x -= Math.sign(x) * Math.min(Math.abs(x) - .2, sp * dt * .55);
      if (Math.abs(rx) > .75 && HX - Math.abs(x) < 1.7 && Math.abs(z) < 1.0 && Math.abs(z) > .15 && Math.sign(rx) === Math.sign(x)) z -= Math.sign(z) * Math.min(Math.abs(z) - .15, sp * dt * .55);
    }
    for (const [cx, cz, r] of THINGS) { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz), m = r + R - .05; if (d < m && d > 1e-4) { x = cx + dx / d * m; z = cz + dz / d * m; } }
    const x0 = -HX + WALL + R, x1 = HX - R, z0 = -HZ + WALL + R, z1 = HZ - R, cs = SIDE.half - .2, cd = DOOR.half - .2;
    if (x < x0 || x > x1) { if (ox < x0 || ox > x1) z = clamp(z, -cs, cs); else if (Math.abs(z) > cs) x = clamp(x, x0, x1); }
    if (z < z0 || z > z1) { if (oz < z0 || oz > z1) x = clamp(x, -cd, cd); else if (Math.abs(x) > cd) z = clamp(z, z0, z1); }
    p[0] = x; p[2] = z;
    const real = Math.hypot(x - ox, z - oz) / Math.max(dt, 1e-4);
    const c = wrap(this); if (Math.abs(c) === 1) this.side++; if (Math.abs(c) === 3) this.front++;
    return real;
  }
  jolt() { this.kickV -= 2.1; this.hop = 0; this.swayV[1] -= .8; this.tailV[1] += 2.2; }
  // the hat jumps off, turns over once, lands on your eyes and is pushed back
  hatTrick(dt, calm) {
    if (this.hop < 0) return; const AIR = .78; const was = this.hop; this.hop += dt; const t = this.hop, u = t / AIR;
    if (u < 1) { this.hatY = (calm ? .16 : .54) * 4 * u * (1 - u); this.tip = calm ? 0 : 2 * Math.PI * (u * u * (3 - 2 * u)); }
    else { if (was < AIR) { this.hatV[0] += 5; this.hatV[1] += 1.6; this.landed = 1; } this.hatY = 0; this.tip = 0; }
    const down = !calm && t > AIR - .07 && t < 2.0; this.brim += ((down ? 0 : .3) - this.brim) * (1 - Math.exp(-dt * (down ? 26 : 7)));
    if (t > 3.2) { this.hop = -1; this.brim = .3; }
  }
  // everything that is springy, then the pose
  pose(dt, armUp, armUpL, calm) {
    this.time += dt; this.hatTrick(dt, calm); const T = this.time;
    const sp = Math.hypot(this.v[0], this.v[1]);
    let d = angle(this.yaw - this.body); const lim = sp > .15 ? .05 : .7; let rate = 0;
    if (sp > .15) rate = d * 6; else if (Math.abs(d) > lim) { this.turning = 1; } if (Math.abs(d) < .06) this.turning = 0;
    if (this.turning && sp <= .15) rate = clamp(d * 4.5, -4, 4);
    this.bodyRate = mix(this.bodyRate, rate, 1 - Math.exp(-dt * 12)); this.body += this.bodyRate * dt;
    d = angle(this.yaw - this.body); if (Math.abs(d) > 1.35) this.body = this.yaw - Math.sign(d) * 1.35;
    // velocity seen from the body: x right, z back
    const cb = Math.cos(this.body), sb = Math.sin(this.body), vx = cb * this.v[0] + sb * this.v[1], vz = -sb * this.v[0] + cb * this.v[1];
    const go = Math.min(1, sp / 1.1), turn = Math.min(1, Math.abs(this.bodyRate) / 2.5);
    this.amp += (Math.max(go, turn * .35) - this.amp) * (1 - Math.exp(-dt * 8));
    const was = this.phase; this.phase += dt * (sp / 1.28 + turn * (1 - go) * 1.5); if (Math.floor(was * 2) !== Math.floor(this.phase * 2) && this.amp > .12) this.steps++;
    const a = this.phase * 2 * Math.PI, A = this.amp;
    this.bob = (calm ? 0 : 1) * A * (Math.cos(2 * a) * -.013) + Math.sin(T * 1.7) * .0025; this.roll = (calm ? 0 : 1) * A * Math.sin(a) * .004;
    const spring = (o, v, i, to, k, c) => { v[i] += ((to - o[i]) * k - v[i] * c) * dt; o[i] += v[i] * dt; };
    const swx = clamp(-vx * .05 - this.bodyRate * .0 + A * Math.sin(a) * .012, -.12, .12), swz = clamp(-vz * .055, -.12, .12);
    spring(this.sway, this.swayV, 0, swx + Math.sin(T * .9) * .003, 60, 7); spring(this.sway, this.swayV, 1, swz, 60, 7);
    spring(this.tail, this.tailV, 0, swx * 1.6 + this.bodyRate * .02 + Math.sin(T * 1.1) * .008, 34, 3.6); spring(this.tail, this.tailV, 1, Math.max(-.01, -vz * .13 + A * .02 * Math.sin(2 * a)), 34, 3.6);
    spring(this.hat, this.hatV, 0, this.hop > .78 && this.hop < 1.9 ? .15 : 0, 90, 7); spring(this.hat, this.hatV, 1, 0, 70, 5);
    this.kickV += (-this.kick * 70 - this.kickV * 9) * dt; this.kick += this.kickV * dt;
    // feet
    const dir = sp > .15 ? [vx / sp, vz / sp] : [0, -1], step = .30 * Math.min(1, go + .15);
    const foot = (o, k, ph, sx) => {
      ph = ((ph % 1) + 1) % 1; let along, up = 0, tip = 0;
      if (ph < .55) along = mix(1, -1, ph / .55); else { const u = (ph - .55) / .45, e = u * u * (3 - 2 * u); along = mix(-1, 1, e); up = Math.sin(u * Math.PI); tip = -.75 * (1 - u) * Math.sin(Math.min(1, u * 2.2) * Math.PI) + .32 * Math.max(0, u - .55) * 2; }
      if (ph < .55 && ph > .38) tip = -(ph - .38) * 2.4;
      const m = A * step * along; o[0] = sx + dir[0] * m; o[2] = dir[1] * m + (sx > 0 ? .012 : -.02) * (1 - A); o[1] = A * (up * .085 + Math.max(0, -tip) * .06); o[3] = A * tip * go * (dir[1] <= .3 ? 1 : -.4);
      k[0] = (o[0] + sx * .85) / 2; k[1] = .47 + A * up * .05; k[2] = o[2] * .5 - .05 * A - A * up * .1;
    };
    foot(this.fr, this.kr, this.phase, .105); foot(this.fl, this.kl, this.phase + .5, -.105);
    // right hand: follows the finger or the mouse. armUp 0..1
    const ry = this.yaw - this.body, cy = Math.cos(ry), sy = Math.sin(ry), n = this.narrow ? 1 : 0;
    this.arm += (armUp - this.arm) * (1 - Math.exp(-dt * 9)); const u = this.arm, pk = this.pocket, pl = this.pull;
    const v = u * u; let hx = mix(mix(.235, .118, n), .43, v) + this.reach[0] * .10, hy = mix(mix(1.345, 1.335, n), 1.90, u), hz = -mix(.53, .10, v);
    hx += pl * .05; hy += pl * .06; hz += pl * .34; // wind up, or let go when negative
    hx = mix(hx, .27, pk); hy = mix(hy, .86, pk); hz = mix(hz, -.02, pk);
    const lo = clamp(-this.pitch - .45, 0, 1); hy -= lo * .3; hz += lo * .2; hx += lo * .06;
    hy += this.pitch * .16 * (1 - pk) + this.bob * 1.4 + Math.sin(T * 1.3) * .003; hx += A * go * Math.sin(a) * .012;
    const tx = cy * hx - sy * hz, tz = sy * hx + cy * hz; const h = this.hand, q = 1 - Math.exp(-dt * 16);
    h[0] += (tx - h[0]) * q; h[1] += (hy - h[1]) * q; h[2] += (tz - h[2]) * q;
    ik([.19, 1.335, .005], h, this.er, this.hr, 1);
    const L = A * go * Math.sin(a) * .22 * (dir[1] <= 0 ? -1 : 1);
    // left hand: hangs and swings, or goes up when the finger is on that side
    this.armL += (armUpL - this.armL) * (1 - Math.exp(-dt * 9)); const g = this.armL, w = this.wave * Math.sin(T * 10.5) * .15, side = -.265 - Math.sin(Math.min(1, g) * Math.PI) * .22;
    const lx = mix(-.265, -.44, g) + (side + .265) + w + Math.min(0, this.reach[0]) * .05, ly = mix(.815 + Math.abs(L) * .12, 1.86, g) - Math.abs(w) * .3, lz = mix(-L - .03, -.13, g), gy = ry * g, cg = Math.cos(gy), sg = Math.sin(gy);
    ik([-.19, 1.335, .005], [cg * lx - sg * lz, ly, sg * lx + cg * lz], this.el, this.hl, -1);
  }
}
function ik(s, h, e, out, side) {
  let dx = h[0] - s[0], dy = h[1] - s[1], dz = h[2] - s[2], d = Math.hypot(dx, dy, dz); const l = .285, m = 2 * l - .012;
  if (d > m) { const k = m / d; dx *= k; dy *= k; dz *= k; d = m; }
  out[0] = s[0] + dx; out[1] = s[1] + dy; out[2] = s[2] + dz;
  const nx = dx / d, ny = dy / d, nz = dz / d; let bx = .55 * side, by = -.75, bz = .45; const k = bx * nx + by * ny + bz * nz; bx -= k * nx; by -= k * ny; bz -= k * nz; const b = Math.hypot(bx, by, bz) || 1, r = Math.sqrt(Math.max(0, l * l - d * d / 4));
  e[0] = s[0] + dx / 2 + bx / b * r; e[1] = s[1] + dy / 2 + by / b * r; e[2] = s[2] + dz / 2 + bz / b * r;
}
