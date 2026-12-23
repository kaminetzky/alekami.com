// The airplane, the air and the balance organs. No drawing in here, so the tests in
// lab/tools/level can run exactly the code the page runs.
//
// Axes: body x forward, y right wing, z down. World x north, y east, z down. SI units, radians.

export const G = 9.80665;
export const DT = 1 / 120;

// A generic four seat light single: textbook sized numbers, no particular type.
// Dihedral (Clb) is small, so the spiral mode is slightly unstable: a bank left alone doubles in about 12 s.
const A = {
  m: 1090, S: 16.2, b: 10.9, c: 1.49, rho: 1.08,
  Ix: 1290, Iy: 1830, Iz: 2670,
  CL0: 0.29, CLa: 5.1, CLq: 3.9, CLde: 0.43, aStall: 0.262,
  CD0: 0.031, K: 0.056,
  Cm0: 0.0, Cma: -0.9, Cmq: -14, Cmde: -1.25,
  CYb: -0.33, CYp: -0.037, CYr: 0.21, CYdr: 0.187,
  Clb: -0.012, Clp: -0.47, Clr: 0.165, Clda: 0.178, Cldr: 0.0147,
  Cnb: 0.09, Cnp: -0.03, Cnr: -0.099, Cnda: -0.02, Cndr: -0.0657,
  // Fixed pitch propeller and an engine that gives nearly constant torque.
  D: 1.9, Jp: 1.6, CT0: 0.115, JT: 1.2, CQ0: 0.0092, JQ: 1.27,
};

const V_CRUISE = 55; // 107 knots
export const START = 480, BASE = 150, FLOOR = 42; // metres above ground: flight level, cloud base, stillness
export const V_FAST = 69; // 134 knots, a little above normal fast cruise

// What the hand can ask for at full deflection.
const DA_MAX = 0.115, DE_MAX = 0.045;

// Light turbulence, Dryden form, medium altitude. L and sigma in metres and metres a second.
const TURB = { L: 533, sigma: 1.5 };

// Balance organs.
const VEST = {
  tauRoll: 6, tauPitch: 6, tauYaw: 15, // canals forget a steady rotation with these time constants
  threshold: 2 * Math.PI / 180, // slower than this goes unnoticed
  tauOto: 3, // how fast the felt "down" follows gravity plus acceleration
  tauEye: 0.5, // how fast a clear view of the horizon overrules everything else
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r) {
  let u = 0;
  while (u === 0) u = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r());
}

function lift(alpha) {
  // Straight line up to the stall, then a blend into a flat plate.
  const lin = A.CL0 + A.CLa * alpha;
  const plate = 2 * Math.sin(alpha) * Math.cos(alpha) * 0.9;
  const s = 1 / (1 + Math.exp(-(Math.abs(alpha) - A.aStall) * 60));
  return lin * (1 - s) + plate * s;
}

export class Flight {
  // opts: seed, turbulence (1 = light), bank (start already turning), h (height above ground), eye (1 = clear view)
  constructor(opts = {}) {
    const o = { seed: 1, turbulence: 1, bank: 0, h: START, ...opts };
    this.rand = rng(o.seed * 7919 + 17);
    this.turbulence = o.turbulence;
    this.eye = o.eye ?? 1;
    this.t = 0;
    this.stickX = 0; this.stickY = 0; // hand, -1..1. x right, y pulled back
    this.sx = 0; this.sy = 0; // smoothed
    const trim = trimState(o.bank);
    this.deTrim = trimState(0).de;
    this.de0 = trim.de - this.deTrim;
    this.Qe = trimState(0).Qe;
    this.u = trim.V * Math.cos(trim.alpha); this.v = 0; this.w = trim.V * Math.sin(trim.alpha);
    this.p = trim.p; this.q = trim.q; this.r = trim.r;
    this.n = trim.n;
    this.setEuler(o.bank, trim.theta, 0);
    this.x = 0; this.y = 0; this.z = -o.h;
    this.gu = 0; this.gv = [0, 0]; this.gw = [0, 0]; this.gp = 0;
    this.fx = 0; this.fy = 0; this.fz = -G;
    this.load = 1 / Math.cos(o.bank);
    this.alpha = trim.alpha; this.beta = 0; this.V = trim.V;
    this.ax = 0;
    this.thetaTrim = trimState(0).theta;
    // A body that has been turning for a while has forgotten the turn.
    this.cp = this.p; this.cq = this.q; this.cr = this.r;
    const s0 = Math.sin(trim.theta), c0 = Math.cos(trim.theta);
    this.gx = -s0; this.gy = 0; this.gz = c0; // felt down, in body axes
    this.feltP = this.feltQ = this.feltR = 0;
    this.feltHeading = 0;
    this.stallTime = 0;
  }

  setEuler(phi, theta, psi) {
    const c1 = Math.cos(phi / 2), s1 = Math.sin(phi / 2);
    const c2 = Math.cos(theta / 2), s2 = Math.sin(theta / 2);
    const c3 = Math.cos(psi / 2), s3 = Math.sin(psi / 2);
    this.q0 = c1 * c2 * c3 + s1 * s2 * s3;
    this.q1 = s1 * c2 * c3 - c1 * s2 * s3;
    this.q2 = c1 * s2 * c3 + s1 * c2 * s3;
    this.q3 = c1 * c2 * s3 - s1 * s2 * c3;
  }
  get bank() { return Math.atan2(2 * (this.q0 * this.q1 + this.q2 * this.q3), 1 - 2 * (this.q1 * this.q1 + this.q2 * this.q2)); }
  get pitch() { return Math.asin(Math.max(-1, Math.min(1, 2 * (this.q0 * this.q2 - this.q3 * this.q1)))); }
  get heading() { return Math.atan2(2 * (this.q0 * this.q3 + this.q1 * this.q2), 1 - 2 * (this.q2 * this.q2 + this.q3 * this.q3)); }
  get height() { return -this.z; }
  get feltBank() { return Math.atan2(this.gy, this.gz); }
  get feltPitch() { return Math.asin(Math.max(-1, Math.min(1, -this.gx))); }
  get rpm() { return this.n * 60; }
  // World down in body axes.
  down(out) {
    const { q0, q1, q2, q3 } = this;
    out[0] = 2 * (q1 * q3 - q0 * q2);
    out[1] = 2 * (q2 * q3 + q0 * q1);
    out[2] = 1 - 2 * (q1 * q1 + q2 * q2);
    return out;
  }

  step(dt = DT) {
    const sm = 1 - Math.exp(-dt / 0.09);
    this.sx += (this.stickX - this.sx) * sm;
    this.sy += (this.stickY - this.sy) * sm;
    this.gusts(dt);
    this.air(dt);
    this.balance(dt);
    this.t += dt;
  }

  gusts(dt) {
    const V = this.V, { L, sigma } = TURB, s = sigma * this.turbulence;
    if (s === 0) { this.gust = [0, 0, 0, 0]; return; }
    const root = Math.sqrt(dt);
    // Longitudinal: first order. Side and vertical: second order. Roll: first order.
    const a = V / L;
    this.gu += -a * this.gu * dt + s * Math.sqrt(2 * a) * root * gauss(this.rand);
    const second = (st) => {
      const wn = gauss(this.rand) / root;
      const y = st[1];
      st[1] += (-2 * a * st[1] - a * a * st[0] + wn) * dt;
      st[0] += y * dt;
      return s * Math.sqrt(a) * (a * st[0] + Math.sqrt(3) * st[1]);
    };
    const v = second(this.gv), w = second(this.gw);
    const ap = Math.PI * V / (4 * A.b);
    const kp = s * Math.sqrt(0.8 / V) * Math.pow(Math.PI / (4 * A.b), 1 / 6) / Math.pow(L, 1 / 3);
    this.gp += ap * (-this.gp * dt + kp * root * gauss(this.rand));
    this.gust = [this.gu, v, w, this.gp];
  }

  air(dt) {
    const g = this.gust;
    const ua = this.u - g[0], va = this.v - g[1], wa = this.w - g[2], pa = this.p - g[3];
    const V = Math.max(12, Math.hypot(ua, va, wa));
    const alpha = Math.atan2(wa, ua), beta = Math.asin(Math.max(-1, Math.min(1, va / V)));
    const qS = 0.5 * A.rho * V * V * A.S;
    const hb = A.b / (2 * V), hc = A.c / (2 * V);
    const de = this.deTrim + this.de0 - DE_MAX * this.sy;
    const da = DA_MAX * this.sx;
    // Feet that keep the ball in the middle: cancel adverse yaw, ease any slip.
    const dr = -(A.Cnda / A.Cndr) * da - 0.25 * beta - 0.35 * hb * pa;
    const stalled = Math.abs(alpha) > A.aStall;
    if (stalled) this.stallTime += dt; else this.stallTime = Math.max(0, this.stallTime - dt);

    const CL = lift(alpha) + A.CLq * this.q * hc + A.CLde * de;
    const CD = A.CD0 + A.K * CL * CL + (stalled ? 0.9 * (Math.abs(alpha) - A.aStall) : 0);
    const CY = A.CYb * beta + (A.CYp * pa + A.CYr * this.r) * hb + A.CYdr * dr;
    const damp = stalled ? 0.35 : 1;
    const Cl = A.Clb * beta + (A.Clp * damp * pa + A.Clr * (CL / 0.39) * this.r) * hb + A.Clda * da + A.Cldr * dr;
    const Cm = A.Cm0 + A.Cma * alpha + A.Cmq * this.q * hc + A.Cmde * de;
    const Cn = A.Cnb * beta + (A.Cnp * pa + A.Cnr * this.r) * hb + A.Cnda * da + A.Cndr * dr;

    const J = ua / (this.n * A.D), rn2 = A.rho * this.n * this.n;
    const T = rn2 * A.D ** 4 * A.CT0 * (1 - J / A.JT);
    const Qp = rn2 * A.D ** 5 * A.CQ0 * (1 - (J / A.JQ) ** 2);
    this.n = Math.max(8, this.n + ((this.Qe * (1 - 0.25 * (this.n / this.nTrim() - 1)) - Qp) / (2 * Math.PI * A.Jp)) * dt);

    const ca = Math.cos(alpha), sa = Math.sin(alpha);
    const X = qS * (CL * sa - CD * ca) + T, Y = qS * CY, Z = qS * (-CL * ca - CD * sa);
    this.fx = X / A.m; this.fy = Y / A.m; this.fz = Z / A.m;
    const d = this.down(this._d || (this._d = [0, 0, 0]));
    const { u, v, w, p, q, r } = this;
    this.u += (r * v - q * w + this.fx + G * d[0]) * dt;
    this.v += (p * w - r * u + this.fy + G * d[1]) * dt;
    this.w += (q * u - p * v + this.fz + G * d[2]) * dt;
    this.p += ((qS * A.b * Cl + (A.Iy - A.Iz) * q * r) / A.Ix) * dt;
    this.q += ((qS * A.c * Cm + (A.Iz - A.Ix) * p * r) / A.Iy) * dt;
    this.r += ((qS * A.b * Cn + (A.Ix - A.Iy) * p * q) / A.Iz) * dt;

    const P = this.p, Q = this.q, R = this.r;
    const h = dt / 2, { q0, q1, q2, q3 } = this;
    let a = q0 + h * (-P * q1 - Q * q2 - R * q3);
    let b = q1 + h * (P * q0 + R * q2 - Q * q3);
    let c = q2 + h * (Q * q0 - R * q1 + P * q3);
    let e = q3 + h * (R * q0 + Q * q1 - P * q2);
    const k = 1 / Math.hypot(a, b, c, e);
    a *= k; b *= k; c *= k; e *= k;
    this.q0 = a; this.q1 = b; this.q2 = c; this.q3 = e;
    // Body velocity to world.
    this.x += ((1 - 2 * (c * c + e * e)) * this.u + 2 * (b * c - a * e) * this.v + 2 * (b * e + a * c) * this.w) * dt;
    this.y += (2 * (b * c + a * e) * this.u + (1 - 2 * (b * b + e * e)) * this.v + 2 * (c * e - a * b) * this.w) * dt;
    this.z += (2 * (b * e - a * c) * this.u + 2 * (c * e + a * b) * this.v + (1 - 2 * (b * b + c * c)) * this.w) * dt;
    this.V = V; this.alpha = alpha; this.beta = beta;
    this.load = -this.fz / G;
  }

  nTrim() { return TRIM.n; }

  balance(dt) {
    // Canals: overdamped torsion pendulums. Over the band that matters here they pass
    // changes of rotation and forget a steady one.
    this.cp += ((this.p - this.cp) / VEST.tauRoll) * dt;
    this.cq += ((this.q - this.cq) / VEST.tauPitch) * dt;
    this.cr += ((this.r - this.cr) / VEST.tauYaw) * dt;
    const P = this.feltP = noticed(this.p - this.cp);
    const Q = this.feltQ = noticed(this.q - this.cq);
    const R = this.feltR = noticed(this.r - this.cr);
    // Otoliths: only the sum of gravity and acceleration.
    const fm = Math.hypot(this.fx, this.fy, this.fz) || 1;
    const ox = -this.fx / fm, oy = -this.fy / fm, oz = -this.fz / fm;
    let { gx, gy, gz } = this;
    const k = 1 / VEST.tauOto;
    let dx = -(Q * gz - R * gy) + (ox - gx) * k;
    let dy = -(R * gx - P * gz) + (oy - gy) * k;
    let dz = -(P * gy - Q * gx) + (oz - gz) * k;
    if (this.eye > 0) {
      const d = this._d, e = this.eye / VEST.tauEye;
      dx += (d[0] - gx) * e; dy += (d[1] - gy) * e; dz += (d[2] - gz) * e;
      // The eye also sees the rotation itself, so the line does not lag the horizon.
      const s = this.eye;
      dx += s * (-((this.q - Q) * gz - (this.r - R) * gy));
      dy += s * (-((this.r - R) * gx - (this.p - P) * gz));
      dz += s * (-((this.p - P) * gy - (this.q - Q) * gx));
    }
    gx += dx * dt; gy += dy * dt; gz += dz * dt;
    const n = 1 / (Math.hypot(gx, gy, gz) || 1);
    this.gx = gx * n; this.gy = gy * n; this.gz = gz * n;
    // The turn that would go with the felt bank.
    this.feltHeading += (G * Math.tan(Math.max(-1.2, Math.min(1.2, this.feltBank))) / V_CRUISE) * dt;
  }
}

// Rotation slower than the threshold is not noticed. The gate is a little soft, as measured thresholds are.
export function noticed(w) {
  const x = w / VEST.threshold;
  return w * (1 - Math.exp(-(x * x * x * x)));
}

// The analytic step response used by the test: what is left of a steady rotation after t seconds.
export const canalStep = (w, t, tau = VEST.tauRoll) => w * Math.exp(-t / tau);
export { VEST, A as AIRFRAME, V_CRUISE };

// Steady level flight, straight or in a coordinated turn at a given bank, solved by iteration.
function trimState(bank) {
  const V = V_CRUISE, qS = 0.5 * A.rho * V * V * A.S, W = A.m * G;
  const om = (G * Math.tan(bank)) / V;
  let alpha = 0.03, de = 0, T = 1000, theta = alpha;
  let p = 0, q = 0, r = 0;
  for (let i = 0; i < 60; i++) {
    theta = Math.atan(Math.tan(alpha) * Math.cos(bank));
    p = -om * Math.sin(theta); q = om * Math.sin(bank) * Math.cos(theta); r = om * Math.cos(bank) * Math.cos(theta);
    const hc = A.c / (2 * V);
    de = -(A.Cm0 + A.Cma * alpha + A.Cmq * q * hc) / A.Cmde;
    const need = (W / Math.cos(bank) - T * Math.sin(alpha)) / qS;
    alpha += (need - (lift(alpha) + A.CLq * q * hc + A.CLde * de)) / A.CLa * 0.8;
    T = (qS * (A.CD0 + A.K * need * need)) / Math.cos(alpha);
  }
  // Propeller speed that gives this thrust.
  let lo = 15, hi = 60;
  for (let i = 0; i < 60; i++) {
    const n = (lo + hi) / 2, J = (V * Math.cos(alpha)) / (n * A.D);
    if (A.rho * n * n * A.D ** 4 * A.CT0 * (1 - J / A.JT) < T) lo = n; else hi = n;
  }
  const n = (lo + hi) / 2, J = (V * Math.cos(alpha)) / (n * A.D);
  const Qe = A.rho * n * n * A.D ** 5 * A.CQ0 * (1 - (J / A.JQ) ** 2);
  return { V, alpha, theta, de, n, Qe, p, q, r, T };
}
const TRIM = trimState(0);
// Air at the edge of a cloud is rougher than the air on either side: how much rougher, t seconds after the first touch.
export function edge(t) {
  const s = (a, b) => { const x = Math.max(0, Math.min(1, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
  return 1 + 1.8 * s(6, 7.2) * (1 - s(8.2, 9.6));
}
export { TRIM, trimState };

// The study called it over at a stall, a bank past 45 degrees, a speed above normal fast cruise,
// or an obvious, prolonged loss of altitude. The same four, with numbers.
export function lostControl(f, entryHeight) {
  if (Math.abs(f.bank) > Math.PI / 4) return "bank";
  if (f.V > V_FAST) return "speed";
  if (f.stallTime > 0.7) return "stall";
  if (entryHeight - f.height > 305) return "height";
  return null;
}

// A hand that does nothing except keep a line level. With "felt" it uses the pencil line,
// with "true" the attitude indicator. 0.25 s behind, like a person.
export class Hand {
  constructor(source, seed = 1) { this.source = source; this.buf = []; this.rand = rng(seed * 31 + 5); this.i = 0; }
  // Bank and pitch to hold, if not level.
  steer(f, bank = 0, pitch = 0) {
    const b = this.source === "felt" ? f.feltBank : f.bank;
    const p = (this.source === "felt" ? f.feltPitch : f.pitch) - f.thetaTrim;
    this.buf.push([b, p]);
    if (this.buf.length < 30) return;
    const [bb, pp] = this.buf.shift();
    const clamp = (x) => Math.max(-1, Math.min(1, x));
    f.stickX = clamp((bank - bb) * 2.6);
    f.stickY = clamp((pitch - pp) * 4.5 + Math.abs(bank) * 0.5);
  }
}
