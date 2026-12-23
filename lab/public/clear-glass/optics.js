// The block of glass, the sun and the table. Lengths are centimetres; the table is z = 0, x is right, y is away from you.
// Everything here is used twice: by the solver that shapes the glass, and by the tests. The page draws with its own copy
// of the same laws in GLSL.

export const A = 10;           // half the side of the square block
export const H = 1.5;          // half its thickness
export const SUN = 0.533 * Math.PI / 180;   // angular width of the sun, radians

// Window glass: nd = 1.523, Abbe number 58.5. Cauchy fit through the C, d and F lines, read at 610, 545 and 465 nm.
export const cauchy = um => 1.5095 + 0.00466 / (um * um);
export const IOR = [cauchy(.61), cauchy(.545), cauchy(.465)];
// What the iron in it swallows, per centimetre.
export const ABSORB = [.029, .0045, .016];

const rad = Math.PI / 180;

// Two ways to set the table: beside each other for wide windows, one below the other for tall ones.
export const LAYOUTS = {
  wide: { sunElev: 39, sunAz: -9, lean: 11, height: 16.2, pic: [18.8, 19.2] },
  tall: { sunElev: 47, sunAz: -84, lean: 7, height: 14.5, pic: [18.4, 20.4] },
};

export function sunDir(l) {
  const e = l.sunElev * rad, a = l.sunAz * rad;
  return [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), -Math.sin(e)];
}

// Rotation matrix (columns are the glass axes u, v, n in the room). The glass leans by the vector (tx, ty): the direction
// its top face turns towards, in radians. After that it is spun about its own axis by yaw.
export function frame(tx, ty, yaw = 0) {
  const t = Math.hypot(tx, ty), s = Math.sin(t), c = Math.cos(t), kx = t ? -ty / t : 0, ky = t ? tx / t : 0;
  const m = [[c + kx * kx * (1 - c), kx * ky * (1 - c), ky * s], [kx * ky * (1 - c), c + ky * ky * (1 - c), -kx * s], [-ky * s, kx * s, c]];
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const u = [], v = [], n = [];
  for (let i = 0; i < 3; i++) { u[i] = m[i][0] * cy + m[i][1] * sy; v[i] = -m[i][0] * sy + m[i][1] * cy; n[i] = m[i][2]; }
  return { u, v, n };
}

// The pose in which the light becomes the picture.
export function lockPose(l) {
  const a = l.sunAz * rad;
  return { tx: -Math.cos(a) * l.lean * rad, ty: -Math.sin(a) * l.lean * rad, yaw: 0, z: l.height };
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The part of the top face whose light leaves through the bottom face. The rest meets a side wall and goes elsewhere.
export function activeArea(l) {
  const p = lockPose(l), f = frame(p.tx, p.ty), d = sunDir(l);
  const n = IOR[1], ax = dot(d, f.u) / n, ay = dot(d, f.v) / n, az = Math.sqrt(1 - ax * ax - ay * ay);
  const sx = 2 * H * ax / az, sy = 2 * H * ay / az, m = s => Math.max(.17, .2 + 1.35 * s);
  return { u0: -A + m(-sx), u1: A - m(sx), v0: -A + m(-sy), v1: A - m(sy) };
}

// Outside that part the surface curls up, so that the light nobody asked for is thrown wide and thin instead of piling up
// beside the picture. Slope it tends to, and how soon (cm).
export const CURL = [.42, .12];
export const curl = d => CURL[0] * (d - CURL[1] * Math.log(1 + d / CURL[1]));

// The underside: gentle swells that never change. The top face is shaped to cancel them, and that only works out from one
// direction, which is why the picture has one angle.
const waves = (() => {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const w = [];
  for (let i = 0; i < 16; i++) {
    const L = 3.7 + 3.6 * r(), a = Math.PI * 2 * (i * .381966 + .1 * r()), k = 2 * Math.PI / L;
    w.push([k * Math.cos(a), k * Math.sin(a), r() * 6.2832, .0185 / k]);
  }
  return w;
})();
export function under(u, v, out) {
  let h = 0, x = 0, y = 0;
  for (const [a, b, p, m] of waves) { const t = a * u + b * v + p, c = m * Math.cos(t); h += m * Math.sin(t); x += a * c; y += b * c; }
  out[0] = h; out[1] = x; out[2] = y; return out;
}

// The same from a table, for tracing many rays.
const Q = 640, R = 12; let tab = null;
function quick(u, v, out) {
  if (!tab) { tab = new Float64Array((Q + 1) * (Q + 1) * 3); const o = [0, 0, 0]; for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) { under((i / Q * 2 - 1) * R, (j / Q * 2 - 1) * R, o); tab.set(o, (j * (Q + 1) + i) * 3); } }
  let x = (u / R + 1) * Q / 2, y = (v / R + 1) * Q / 2; x = x > 0 ? x < Q - .001 ? x : Q - .001 : 0; y = y > 0 ? y < Q - .001 ? y : Q - .001 : 0;
  const i = x | 0, j = y | 0, p = x - i, q = y - j, a = (1 - p) * (1 - q), b = p * (1 - q), c = (1 - p) * q, d = p * q, o = (j * (Q + 1) + i) * 3, w = o + (Q + 1) * 3;
  for (let k = 0; k < 3; k++) out[k] = a * tab[o + k] + b * tab[o + 3 + k] + c * tab[w + k] + d * tab[w + 3 + k];
  return out;
}

// One ray of sunlight straight through: in at the top face at (u, v) where the surface stands h high with slopes (hu, hv),
// out at the bottom face, down to the table. Writes the landing point and the share of light that got through.
export function makeTracer(l, pose = lockPose(l), n = IOR[1]) {
  const f = frame(pose.tx, pose.ty, pose.yaw || 0), d = sunDir(l), C = [0, 0, pose.z], b = [0, 0, 0];
  const dx = dot(d, f.u), dy = dot(d, f.v), dz = dot(d, f.n);
  return function trace(u, v, h, hu, hv, out) {
    let L = 1 / Math.sqrt(1 + hu * hu + hv * hv), nx = -hu * L, ny = -hv * L, nz = L;
    let ci = -(dx * nx + dy * ny + dz * nz), e = 1 / n, k = 1 - e * e * (1 - ci * ci), ct = Math.sqrt(k), g = e * ci - ct;
    let x = e * dx + g * nx, y = e * dy + g * ny, z = e * dz + g * nz;
    let rs = (ci - n * ct) / (ci + n * ct), rp = (n * ci - ct) / (n * ci + ct), T = 1 - .5 * (rs * rs + rp * rp);
    let t = (H + h + H) / -z;
    for (let i = 0; i < 2; i++) { quick(u + x * t, v + y * t, b); t = (H + h + H - b[0]) / -z; }
    const pu = u + x * t, pv = v + y * t, pz = H + h + z * t;
    quick(pu, pv, b);
    L = 1 / Math.sqrt(1 + b[1] * b[1] + b[2] * b[2]); nx = -b[1] * L; ny = -b[2] * L; nz = L;
    ci = -(x * nx + y * ny + z * nz); k = 1 - n * n * (1 - ci * ci);
    if (k <= 0) { out[2] = 0; return out; }
    ct = Math.sqrt(k); g = n * ci - ct;
    const qx = n * x + g * nx, qy = n * y + g * ny, qz = n * z + g * nz;
    rs = (n * ci - ct) / (n * ci + ct); rp = (ci - n * ct) / (ci + n * ct); T *= 1 - .5 * (rs * rs + rp * rp);
    const wx = C[0] + f.u[0] * pu + f.v[0] * pv + f.n[0] * pz, wy = C[1] + f.u[1] * pu + f.v[1] * pv + f.n[1] * pz, wz = C[2] + f.u[2] * pu + f.v[2] * pv + f.n[2] * pz;
    const vx = f.u[0] * qx + f.v[0] * qy + f.n[0] * qz, vy = f.u[1] * qx + f.v[1] * qy + f.n[1] * qz, vz = f.u[2] * qx + f.v[2] * qy + f.n[2] * qz;
    const s = -wz / vz;
    out[0] = wx + vx * s; out[1] = wy + vy * s; out[2] = T; out[3] = s; return out;
  };
}

// Where the picture lies: around the point that the middle of the light would reach through a flat pane.
export function pictureRect(l) {
  const a = activeArea(l), t = makeTracer(l), o = [0, 0, 0, 0], q = [0, 0, 0, 0]; let x = 0, y = 0;
  const M = 16;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { t(a.u0 + (a.u1 - a.u0) * (i + .5) / M, a.v0 + (a.v1 - a.v0) * (j + .5) / M, 0, 0, 0, o); x += o[0]; y += o[1]; }
  return { cx: x / M / M, cy: y / M / M, w: l.pic[0], d: l.pic[1] };
}
