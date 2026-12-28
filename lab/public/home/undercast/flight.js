// The aircraft: a light single in cruise, 128 knots true, flown by an autopilot until somebody takes the yoke.
// Metres, seconds, radians; heading clockwise from north, bank positive to the right, pitch positive up.
const G = 9.81, RAD = Math.PI / 180;
export const CRUISE = 66;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

// The three directions of something that flies: its right, its up, straight ahead (east, north, up).
export function axes({ psi, theta, phi }, r, u, f) {
  const s = Math.sin(psi), c = Math.cos(psi), st = Math.sin(theta), ct = Math.cos(theta), sp = Math.sin(phi), cp = Math.cos(phi);
  f[0] = s * ct; f[1] = c * ct; f[2] = st;
  const u0 = -s * st, u1 = -c * st, u2 = ct;
  r[0] = c * cp - u0 * sp; r[1] = -s * cp - u1 * sp; r[2] = -u2 * sp;
  u[0] = u0 * cp + c * sp; u[1] = u1 * cp - s * sp; u[2] = u2 * cp;
}

export function createFlight(course, height, start = [0, 0]) {
  const F = {
    x: start[0], y: start[1], start, z: height, home: height, psi: course * RAD, theta: 0, phi: 0, p: 0, q: 0, v: CRUISE, n: 1, gamma: 0, rate: 0, t: 0,
    hands: 0,                       // 1 while somebody flies, easing back to 0
    right: [1, 0, 0], up: [0, 0, 1], fw: [0, 1, 0],
  };
  const pull = { on: false, x: 0, y: 0, phi: 0, theta: 0 }, keys = { x: 0, y: 0 };
  let idle = 99, bank = 0, pitch = 0, hold = 0;

  // x and y from -1 to 1 as far as the hand has moved the yoke; right and towards the pilot are positive.
  F.grab = () => { pull.on = true; pull.phi = F.phi; pull.theta = F.theta; pull.x = pull.y = 0; idle = 0; };
  F.move = (x, y) => { pull.x = clamp(x, -1, 1); pull.y = clamp(y, -1, 1); };
  F.release = () => { pull.on = false; };
  F.keys = (x, y) => { keys.x = x; keys.y = y; };
  // A window of another shape looks another way: everything turns at once, nobody has to fly there. Returns by how much.
  F.turn = to => { const d = (to - course) * RAD; course = to; F.psi += d; axes(F, F.right, F.up, F.fw); return d; };
  F.busy = () => pull.on || keys.x || keys.y || idle < 0.5;

  F.step = dt => {
    F.t += dt;
    const key = keys.x || keys.y, on = pull.on || key; idle = on ? 0 : idle + dt;
    if (on || idle < 0.35) {
      let b = bank, a = pitch;
      if (pull.on) { b = pull.phi * (1 - Math.abs(pull.x)) + pull.x * 52 * RAD; a = pull.theta * (1 - Math.abs(pull.y)) + pull.y * 20 * RAD; }
      else if (key) { b = clamp(bank + keys.x * 48 * RAD * dt, -45 * RAD, 45 * RAD); a = clamp(pitch + keys.y * 16 * RAD * dt, -14 * RAD, 16 * RAD); }
      const k = pull.on ? 1 - Math.exp(-dt * 9) : 1; bank += (b - bank) * k; pitch += (a - pitch) * k; hold = 6;
    } else {
      // Autopilot: wings level first, then back to the height, and after a while back to the course with a lazy S to it.
      hold = Math.max(0, hold - dt);
      const want = course * RAD + 0.028 * Math.sin(F.t * 0.071) + 0.014 * Math.sin(F.t * 0.113 + 1.3), lim = (Math.abs(wrap(want - F.psi)) > 0.3 ? 22 : 12) * RAD;
      const b = hold > 0 ? 0 : clamp(wrap(want - F.psi) * 1.0, -lim, lim), climb = clamp((height - F.z) * 0.10, -5, 6);
      const ease = 1 - Math.exp(-dt * 0.9); bank += (b - bank) * ease; pitch += (Math.asin(climb / F.v) - pitch) * ease;
    }
    // Never deep into the cloud, never out of sight of it.
    const lo = clamp((F.z + 105) / 60, -0.5, 1) * 20 * RAD, hi = clamp((1300 - F.z) / 250, -0.5, 1) * 20 * RAD, aim = clamp(pitch, -lo, hi);
    F.p = clamp(F.p + (7 * (bank - F.phi) - 4.9 * F.p) * dt, -42 * RAD, 42 * RAD);
    F.q = clamp(F.q + (6 * (aim - F.theta) - 4.6 * F.q) * dt, -13 * RAD, 13 * RAD);
    F.phi += F.p * dt; F.theta += F.q * dt;
    F.gamma += (F.theta - F.gamma) * (1 - Math.exp(-dt * 1.6));                       // the path follows the nose a little later
    F.v += (-G * Math.sin(F.gamma) * 0.35 - (F.v - CRUISE) * 0.12) * dt;
    F.rate = G * Math.tan(F.phi) / F.v; F.psi += F.rate * dt;
    const load = Math.cos(F.gamma) / Math.cos(F.phi) + F.v * F.q / G; F.n += (load - F.n) * (1 - Math.exp(-dt * 5));
    F.x += Math.sin(F.psi) * Math.cos(F.gamma) * F.v * dt; F.y += Math.cos(F.psi) * Math.cos(F.gamma) * F.v * dt; F.z += Math.sin(F.gamma) * F.v * dt;
    F.hands += ((idle < 2.2 ? 1 : 0) - F.hands) * (1 - Math.exp(-dt * (idle < 2.2 ? 5 : 1.6)));
    axes(F, F.right, F.up, F.fw);
  };
  axes(F, F.right, F.up, F.fw);
  return F;
}
