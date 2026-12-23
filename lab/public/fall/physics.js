// Schwarzschild geometry for somebody in free fall from rest at infinity.
// Units: G = c = M = 1 unless a name ends in S (seconds) or SI.
// The frame is Painleve Gullstrand: space flows inward at beta = sqrt(2/r) and the faller rides it.
//
// Look directions are given by theta, the angle from straight up (away from the hole).
// Light is traced backward from the eye. With u = 1/r along the ray and phi the angle swept
// around the hole, every ray obeys u'' = 3u^2 - u, inside and outside the horizon alike.

export const MASS_SUNS = 4.3e6;
export const T_SUN = 4.925490947e-6;            // GM/c^3 for the Sun, in seconds
export const TG = MASS_SUNS * T_SUN;            // GM/c^3 for the hole, in seconds
export const FALL_S = 90;                       // the piece starts this long before the end

export const SQ27 = Math.sqrt(27);

// proper time left at radius r, and back
export const timeLeft = (r) => (2 / 3) * r * Math.sqrt(r / 2);
export const radiusAt = (left) => Math.pow(1.5 * left * Math.SQRT2, 2 / 3);
export const R0 = radiusAt(FALL_S / TG);
export const HORIZON_S = FALL_S - timeLeft(2) * TG;   // seconds after the start

// A clock hanging far away, straight above, as the faller sees it. It runs at 1/(1+beta).
// Integral of dtau/(1+beta) from r down to 0, with x = sqrt(r).
export function farClockLeft(r) {
  const x = Math.sqrt(r), a = Math.SQRT2;
  // sqrt(2) * integral of x^3/(x+a) dx
  return a * (x * x * x / 3 - a * x * x / 2 + a * a * x - a * a * a * Math.log(1 + x / a));
}
export const farClockS = (r) => (farClockLeft(R0) - farClockLeft(r)) * TG;

// The edge of the shadow: the look angle whose ray winds forever around r = 3.
export function edgeAngle(r) {
  const b = Math.sqrt(2 / r);
  return 2 * Math.atan((1 + b) / (r / SQ27 - (r - 3) * Math.sqrt((r + 6) / (27 * r))));
}

// Gas: circular orbits down to r = 6, then a free plunge that keeps the energy and angular
// momentum of the last stable orbit. Returns [gamma, u_r, L] in the falling frame.
export function gas(r) {
  const b = Math.sqrt(2 / r);
  let E, L, rd;
  if (r >= 6) {
    const k = 1 / Math.sqrt(1 - 3 / r);
    E = (1 - 2 / r) * k; L = Math.sqrt(r) * k; rd = 0;
  } else {
    E = Math.sqrt(8 / 9); L = Math.sqrt(12); rd = -Math.pow(6 / r - 1, 1.5) / 3;
  }
  const g = (1 + L * L / (r * r) + rd * rd) / (E - b * rd);
  return [g, rd + b * g, L];
}

// ---- the table of rays, rebuilt for every new radius ----

export const NX = 224, NY = 112, PHI_MAX = 11.5, POW = 3;

export function makeTable() {
  return {
    rays: new Float32Array(NX * 2 * NY * 4),    // u, du/dphi, time since emission, -
    ends: new Float32Array(NX * 2 * 4),         // total angle, d(angle)/dx, -, -
    phis: Float64Array.from({ length: NY }, (_, j) => PHI_MAX * (j / (NY - 1)) ** 2),
    theta: 0,
  };
}

export const thetaOf = (i, dark, edge) => {
  const x = i / (NX - 1), x3 = x ** POW;
  return dark ? edge + (Math.PI - edge) * x3 : edge * (1 - x3);
};

export function traceTable(tab, r0) {
  const edge = edgeAngle(r0);
  tab.theta = edge;
  for (let dark = 0; dark < 2; dark++)
    for (let i = 0; i < NX; i++) {
      let th = thetaOf(i, dark, edge);
      if (i === 0) th += (dark ? 1 : -1) * 1e-8;
      traceRay(tab, r0, th, dark, i + dark * NX);
    }
  // derivative of the total angle along the sky half, for magnification
  const e = tab.ends;
  for (let i = 0; i < NX; i++) {
    const a = Math.max(0, i - 1), b = Math.min(NX - 1, i + 1);
    e[i * 4 + 1] = (e[b * 4] - e[a * 4]) / ((b - a) / (NX - 1));
  }
  return tab;
}

const omega = (E, rd, Lu2, b) =>
  rd < 0 ? (Lu2 + rd * rd) / (E - b * rd) : (E + b * rd) / (1 - b * b);

export function traceRay(tab, r0, theta, dark, col) {
  const { rays, ends, phis } = tab, W = NX * 2;
  const th = Math.min(Math.PI - 0.004, Math.max(0.004, theta));
  const s = Math.sin(th), c = Math.cos(th);
  const u0 = 1 / r0, b0 = Math.sqrt(2 * u0);
  const E = 1 + b0 * c, L = r0 * s;
  const inside = u0 > 0.5, inv = (E / L) ** 2;
  let u = u0, v = -u0 * (b0 + c) / s, T = 0, phi = 0, done = false, end = PHI_MAX, climbing = inside;
  let fT = omega(E, v * L, L * L * u * u, b0) / (u * u * L);
  for (let j = 0; j < NY; j++) {
    const target = phis[j];
    while (!done && phi < target - 1e-12) {
      const left = target - phi;
      const n = Math.max(1, Math.ceil(left * ((4 + 2 * Math.min(12, Math.abs(u))) * Math.sqrt(Math.abs(u) + 0.2) + 0.4 * Math.min(60, Math.abs(v / (Math.abs(u) + 0.05))))));
      const h = left / n;
      const k1 = 3 * u * u - u;
      const u2 = u + h * 0.5 * v, v2 = v + h * 0.5 * k1, k2 = 3 * u2 * u2 - u2;
      const u3 = u + h * 0.5 * v2, v3 = v + h * 0.5 * k2, k3 = 3 * u3 * u3 - u3;
      const u4 = u + h * v3, v4 = v + h * k3, k4 = 3 * u4 * u4 - u4;
      const un = u + (h / 6) * (v + 2 * v2 + 2 * v3 + v4);
      let vn = v + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
      // Deep inside, hold the first integral exactly. Close to the horizon leave the ray alone:
      // it may turn there, and one that turns a hair too early has arrived at the horizon.
      let grazed = false;
      if (climbing) {
        if (un > 0.53) vn = -Math.sqrt(inv + un * un * (2 * un - 1));
        else if (vn > 0 || un < 0.5) { climbing = false; grazed = E <= 0; }
      }
      const out = un <= 0;
      const hole = grazed || (!climbing && un >= 0.5 && vn > 0);
      if (out || hole) {
        // where inside this step did it cross? Newton on the cubic through both ends
        const goal = out ? 0 : 0.5;
        let q = Math.min(1, Math.max(0, (goal - u) / (un - u || 1e-9)));
        for (let m = 0; m < 4; m++) {
          const q2 = q * q, q3 = q2 * q;
          const f = (2 * q3 - 3 * q2 + 1) * u + (q3 - 2 * q2 + q) * h * v + (3 * q2 - 2 * q3) * un + (q3 - q2) * h * vn - goal;
          const d = (6 * q2 - 6 * q) * (u - un) + (3 * q2 - 4 * q + 1) * h * v + (3 * q2 - 2 * q) * h * vn;
          q = Math.min(1, Math.max(0, q - f / (d || 1e-9)));
        }
        if (grazed && un > 0.5) q = 1;
        end = phi + q * h; done = true;
        u = goal; v = vn; phi = end;
      } else {
        u = un; v = vn; phi += h;
        const w = omega(E, v * L, L * L * u * u, Math.sqrt(2 * u)) / (u * u * L);
        T += 0.5 * h * (fT + w); fT = w;
        if (T > 400) T = 400;
      }
    }
    const k = (j * W + col) * 4;
    rays[k] = done ? u + v * (target - end) : u;
    rays[k + 1] = v;
    rays[k + 2] = T;
  }
  if (dark === 0 && theta < 0.004) end *= theta / 0.004;
  ends[col * 4] = end;
  return end;
}

// Frequency seen by the eye divided by frequency sent out by the gas, for a ray that has
// swept phi, straight from the conserved quantities. Lz is the ray's angular momentum along the gas axis.
export function gasShift(r0, theta, u, v, LzOverL) {
  const s = Math.sin(theta), c = Math.cos(theta), b0 = Math.sqrt(2 / r0);
  const E = 1 + b0 * c, L = r0 * s, b = Math.sqrt(2 * u);
  const rd = Math.sign(v) * Math.sqrt(Math.max(E * E - (1 - b * b) * (L * u) ** 2, 0));
  const w = omega(E, rd, L * L * u * u, b), pr = rd + b * w;
  const [g, ur, Lg] = gas(1 / u);
  return 1 / (g * w - ur * pr - Lg * u * u * L * LzOverL);
}
