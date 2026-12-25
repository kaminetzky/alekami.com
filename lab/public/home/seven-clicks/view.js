// The camera. The land is flat as far as the airport reaches and then bends away like a small planet, so that one picture holds
// the airport seen steeply from above and the horizon at its proper place. Metres and CSS pixels. Pure, shared with the tests.

// W, H: the window. w: how wide the name gets. cy: height of its middle. hy: height of the horizon, all in pixels from the top.
// tilt: how steeply we look down on the name, turn: from how far round. f: focal length. ends: points of the name, to measure it.
export function camera({ W, H, w, cy, hy, tilt, turn, f, ends, u0 }) {
  const c = { W, H, cx: W / 2, cy, f, d: 1e4, u0, R: 2e4 }, want = tilt - Math.atan((cy - hy) / f), p = {};
  for (let k = 0; k < 6; k++) {
    aim(c, turn, tilt);
    // The radius of the bend puts the horizon where the picture wants it.
    let lo = 100, hi = 1e8;
    for (let i = 0; i < 50; i++) { c.R = Math.sqrt(lo * hi); if (dip(c) > want) lo = c.R; else hi = c.R; }
    let a = 1e9, b = -1e9; for (const [x, y] of ends) { project(c, x, y, 0, p); a = Math.min(a, p.x); b = Math.max(b, p.x); }
    c.d *= (b - a) / w; c.cx += (W - a - b) / 2;
  }
  return aim(c, turn, tilt);
}
// How far below level the edge of the land lies.
const dip = c => Math.atan2(c.z + c.R, c.u0 - c.y) - Math.asin(c.R / Math.hypot(c.z + c.R, c.u0 - c.y));

// Letters painted on a road for whoever comes along it: laid out so that this camera sees them as a very long lens would, the uprights
// upright from the first letter to the last, instead of leaning together. m: metres in a pixel, f: this lens, far: the long one.
export function painted({ m, f, far, tilt, turn }) {
  const s = Math.sin(tilt), k = Math.cos(tilt), ts = Math.sin(turn), tk = Math.cos(turn);
  return (x, y) => {
    const qx = tk * x + ts * y, qy = tk * y - ts * x, w = 1 + qy * k / (m * far), X = qx / w, Y = qy * s / w;
    const u = Y / (s - Y * k / (m * f)), v = X * (1 + u * k / (m * f)); return [tk * v - ts * u, tk * u + ts * v];
  };
}

// Looks at the middle of the name from another side: turned round it, and higher or lower.
export function aim(c, turn, tilt) {
  c.turn = turn; c.tilt = tilt; c.s = Math.sin(tilt); c.k = Math.cos(tilt); c.ts = Math.sin(turn); c.tk = Math.cos(turn);
  c.y = -c.d * c.k; c.z = c.d * c.s; c.horizon = c.cy - c.f * Math.tan(tilt - dip(c));
  return c;
}

// World to screen. Also returns the distance, and whether the bend of the land hides the point.
export function project(c, x, y, z = 0, out = {}) {
  const qx = c.tk * x + c.ts * y, qy = c.tk * y - c.ts * x, a = Math.max(0, qy - c.u0) / c.R, h = c.R + z;
  const Y = Math.min(qy, c.u0) + h * Math.sin(a), Z = h * Math.cos(a) - c.R, d = c.d + Y * c.k - Z * c.s;
  out.x = c.cx + c.f * qx / d; out.y = c.cy - c.f * (Y * c.s + Z * c.k) / d; out.d = d;
  out.hidden = a > 0 && (c.y - Y) * Math.sin(a) + (c.z - Z) * Math.cos(a) < 0;
  return out;
}

// Screen to world, on the ground. Above the horizon it gives the last land there is.
export function ground(c, sx, sy, out = {}) {
  const X = (sx - c.cx) / c.f, Y = (c.cy - sy) / c.f, dy = c.k + Y * c.s, dz = Y * c.k - c.s;
  let t = -c.z / dz, u = c.y + t * dy;
  if (dz >= 0 || u > c.u0) {
    const oy = c.y - c.u0, oz = c.z + c.R, a = dy * dy + dz * dz, b = oy * dy + oz * dz, q = b * b - a * (oy * oy + oz * oz - c.R * c.R);
    t = (-b - Math.sqrt(Math.max(0, q))) / a; u = c.u0 + c.R * Math.atan2(oy + t * dy, oz + t * dz);
  }
  out.x = c.tk * t * X - c.ts * u; out.y = c.tk * u + c.ts * t * X; out.u = u; out.t = t;
  return out;
}
