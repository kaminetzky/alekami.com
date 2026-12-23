// Traces light rays through the 1976 standard atmosphere, backwards from a window at 11 km,
// and prints how much each one is bent. Output goes by hand into REFRACTION_11KM in astro.js.
const R = 6371000;
function rho(h) {
  if (h < 11000) return 1.225 * Math.pow(1 - 2.25577e-5 * h, 4.2559);
  if (h < 20000) return 0.36391 * Math.exp(-(h - 11000) / 6341.6);
  return 0.08803 * Math.exp(-(h - 20000) / 6500);
}
const N0 = 2.77e-4; // visible light, 15 C, sea level
const n = (h) => 1 + (N0 * rho(h)) / 1.225;
const dn = (h) => (n(h + 1) - n(h - 1)) / 2;
export function trace(appDeg, h0 = 11000) {
  // state: position and unit direction in the plane, bent toward the gradient of n
  let x = 0, y = R + h0, a = (appDeg * Math.PI) / 180, minH = h0;
  let u = Math.cos(a), v = Math.sin(a);
  const ds = 50;
  for (let i = 0; i < 60000; i++) {
    const r = Math.hypot(x, y), h = r - R;
    if (h > 90000 && u * x + v * y > 0) break;
    if (h < minH) minH = h;
    if (h < 0) return null;
    const g = dn(h) / n(h), gx = (g * x) / r, gy = (g * y) / r, p = gx * u + gy * v;
    u += (gx - p * u) * ds; v += (gy - p * v) * ds;
    const l = Math.hypot(u, v); u /= l; v /= l;
    x += u * ds; y += v * ds;
  }
  const out = (Math.atan2(v, u) * 180) / Math.PI;
  return { app: appDeg, trueAlt: out, lift: appDeg - out, minH };
}
if (process.argv[1].endsWith("refraction.mjs")) {
  const sea = trace(0.0001, 0);
  console.log("sea level horizon, textbook 0.57 to 0.59 deg here (34 arcmin):", sea.lift.toFixed(3));
  let lo = -4, hi = -2;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (trace(m)) hi = m; else lo = m; }
  console.log("apparent dip from 11 km:", (-hi).toFixed(3), "geometric:", ((Math.acos(R / (R + 11000)) * 180) / Math.PI).toFixed(3), "nautical 0.97 sqrt(ft):", ((0.97 * Math.sqrt(11000 / 0.3048)) / 60).toFixed(3));
  const rows = [];
  for (const a of [20, 10, 5, 3, 2, 1, 0.5, 0, -0.5, -1, -1.5, -2, -2.4, -2.7, -2.9, -3, hi]) {
    const t = trace(a);
    rows.push([+t.trueAlt.toFixed(3), +t.lift.toFixed(4)]);
  }
  console.log(JSON.stringify([[90, 0], ...rows]));
}
