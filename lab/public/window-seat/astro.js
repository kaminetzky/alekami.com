// Where the Sun, the Moon and the stars are, and how an airplane moves between them.
// Pure functions, angles in radians unless the name says otherwise. Tested by lab/tools/window-seat/test-astro.mjs.

export const D2R = Math.PI / 180;
export const R2D = 180 / Math.PI;
export const EARTH_KM = 6371;
const TAU = Math.PI * 2;
const mod = (a, n) => ((a % n) + n) % n;
const sind = (d) => Math.sin(d * D2R);
const cosd = (d) => Math.cos(d * D2R);

// TT minus UT, near enough for this century
const DELTA_T = 70;

export const julianDay = (ms) => ms / 86400000 + 2440587.5;
const centuriesTT = (ms) => (julianDay(ms) + DELTA_T / 86400 - 2451545) / 36525;

function obliquity(T) {
  const om = 125.04 - 1934.136 * T;
  return 23.4392911 - 0.0130042 * T + 0.00256 * cosd(om);
}

function eclToEq(lon, lat, eps) {
  const sl = sind(lon), cl = cosd(lon), sb = sind(lat), cb = cosd(lat), se = sind(eps), ce = cosd(eps);
  return {
    ra: mod(Math.atan2(sl * ce - (sb / cb) * se, cl), TAU),
    dec: Math.asin(sb * ce + cb * se * sl),
  };
}

// Meeus, Astronomical Algorithms, chapter 25, low accuracy (0.01 degree)
export function sunPosition(ms) {
  const T = centuriesTT(ms);
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const e = 0.016708634 - 0.000042037 * T;
  const C = (1.914602 - 0.004817 * T) * sind(M) + (0.019993 - 0.000101 * T) * sind(2 * M) + 0.000289 * sind(3 * M);
  const nu = M + C;
  const dist = (1.000001018 * (1 - e * e)) / (1 + e * cosd(nu));
  const om = 125.04 - 1934.136 * T;
  const lon = L0 + C - 0.00569 - 0.00478 * sind(om);
  return { ...eclToEq(lon, 0, obliquity(T)), lon: mod(lon, 360), distAU: dist };
}

// Meeus chapter 47, the larger terms. Good to about 0.03 degree.
const MOON_LR = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
];
const MOON_B = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324], [2, 0, 1, 1, 4200],
];
export function moonPosition(ms) {
  const T = centuriesTT(ms);
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T * T;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T * T;
  const M = 357.5291092 + 35999.0502909 * T;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T * T;
  const F = 93.272095 + 483202.0175233 * T - 0.0036539 * T * T;
  const E = 1 - 0.002516 * T;
  let l = 0, r = 0, b = 0;
  for (const [d, m, mp, f, cl, cr] of MOON_LR) {
    const a = d * D + m * M + mp * Mp + f * F, k = m ? E : 1;
    l += cl * k * sind(a);
    r += cr * k * cosd(a);
  }
  for (const [d, m, mp, f, cb] of MOON_B) b += cb * (m ? E : 1) * sind(d * D + m * M + mp * Mp + f * F);
  const A1 = 119.75 + 131.849 * T, A3 = 313.45 + 481266.484 * T;
  l += 3958 * sind(A1) + 1962 * sind(Lp - F);
  b += -2235 * sind(Lp) + 382 * sind(A3);
  const om = 125.04 - 1934.136 * T;
  const lon = Lp + l / 1e6 - 0.00478 * sind(om), lat = b / 1e6;
  return { ...eclToEq(lon, lat, obliquity(T)), lon: mod(lon, 360), lat, distKm: 385000.56 + r / 1000 };
}

// Planets from mean elements at J2000 and their change per century (Standish, JPL, valid 1800 to 2050). A few arc minutes.
// a, e, I, mean longitude, longitude of perihelion, longitude of node
const PLANETS = {
  Venus: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418], -4.4],
  Earth: [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0], 0],
  Mars: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343], -1.52],
  Jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106], -9.4],
  Saturn: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794], -8.9],
};
function helio(el, T) {
  const [a, e, I, L, w, O] = el[0].map((x, i) => x + el[1][i] * T);
  const M = mod(L - w + 180, 360) - 180;
  let E = M + e * R2D * sind(M);
  for (let i = 0; i < 6; i++) E += (M - (E - e * R2D * sind(E))) / (1 - e * cosd(E));
  const x = a * (cosd(E) - e), y = a * Math.sqrt(1 - e * e) * sind(E), p = w - O;
  const cp = cosd(p), sp = sind(p), cO = cosd(O), sO = sind(O), cI = cosd(I), sI = sind(I);
  return [(cp * cO - sp * sO * cI) * x + (-sp * cO - cp * sO * cI) * y, (cp * sO + sp * cO * cI) * x + (-sp * sO + cp * cO * cI) * y, sp * sI * x + cp * sI * y];
}
export function planets(ms) {
  const T = centuriesTT(ms), E = helio(PLANETS.Earth, T), pre = 1.396971 * T; // precession, to the equinox of date
  return ["Venus", "Mars", "Jupiter", "Saturn"].map((name) => {
    const p = helio(PLANETS[name], T), g = p.map((x, i) => x - E[i]), r = Math.hypot(...p), d = Math.hypot(...g);
    const lon = Math.atan2(g[1], g[0]) * R2D + pre, lat = Math.asin(g[2] / d) * R2D;
    return { name, ...eclToEq(lon, lat, obliquity(T)), mag: PLANETS[name][2] + 5 * Math.log10(r * d), distAU: d };
  });
}

// Greenwich mean sidereal time
export function gmst(ms) {
  const d = julianDay(ms) - 2451545, T = d / 36525;
  return mod(280.46061837 + 360.98564736629 * d + 0.000387933 * T * T, 360) * D2R;
}

// Azimuth from north through east, and altitude with no refraction. lat and lon in radians, east positive.
export function horizontal(ra, dec, lat, lon, theta) {
  const H = theta + lon - ra;
  const sinAlt = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const az = Math.atan2(-Math.cos(dec) * Math.sin(H), Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H));
  return { az: mod(az, TAU), alt: Math.asin(Math.max(-1, Math.min(1, sinAlt))) };
}

// The Moon is close enough for parallax to matter (up to a degree)
export const moonParallax = (alt, distKm) => alt - Math.asin((EARTH_KM / distKm) * Math.cos(alt));

// Refraction seen from 11 km up, traced through the standard atmosphere by lab/tools/window-seat/refraction.mjs.
// Pairs of true altitude and lift, in degrees. The last pair is the ray that grazes the sea.
export const REFRACTION_11KM = [
  [90, 0], [19.987, 0.0129], [9.974, 0.026], [4.951, 0.0488], [2.928, 0.0725], [1.906, 0.0938], [0.871, 0.1291],
  [0.344, 0.1563], [-0.194, 0.1941], [-0.729, 0.2295], [-1.284, 0.2837], [-1.863, 0.363], [-2.479, 0.4786],
  [-3.01, 0.6097], [-3.44, 0.7404], [-3.748, 0.8482], [-3.91, 0.9097], [-4.196, 1.0275],
];
export function refraction(altDeg) {
  const t = REFRACTION_11KM;
  if (altDeg >= t[0][0]) return 0;
  for (let i = 1; i < t.length; i++) {
    if (altDeg >= t[i][0]) {
      const [a1, r1] = t[i - 1], [a0, r0] = t[i], k = (altDeg - a0) / (a1 - a0);
      return r0 + (r1 - r0) * k;
    }
  }
  return t[t.length - 1][1];
}

// ---- great circles

export function toVec(lat, lon) {
  return [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
}
export function distanceKm(a, b) {
  const s = Math.sin((b.lat - a.lat) / 2) ** 2 + Math.cos(a.lat) * Math.cos(b.lat) * Math.sin((b.lon - a.lon) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(s)));
}
// Point at fraction f of the way from a to b, with the true track there
export function alongGreatCircle(a, b, f) {
  const A = toVec(a.lat, a.lon), B = toVec(b.lat, b.lon);
  const d = distanceKm(a, b) / EARTH_KM, s = Math.sin(d);
  const p = Math.sin((1 - f) * d) / s, q = Math.sin(f * d) / s;
  const v = [0, 1, 2].map((i) => p * A[i] + q * B[i]);
  const lat = Math.asin(v[2]), lon = Math.atan2(v[1], v[0]);
  return { lat, lon, track: bearing({ lat, lon }, b, a, f) };
}
export function bearing(p, b, a, f) {
  if (f !== undefined && f > 0.999) return mod(bearing(p, a) + Math.PI, TAU);
  const dl = b.lon - p.lon;
  return mod(Math.atan2(Math.sin(dl) * Math.cos(b.lat), Math.cos(p.lat) * Math.sin(b.lat) - Math.sin(p.lat) * Math.cos(b.lat) * Math.cos(dl)), TAU);
}
export function destination(p, brg, km) {
  const d = km / EARTH_KM;
  const lat = Math.asin(Math.sin(p.lat) * Math.cos(d) + Math.cos(p.lat) * Math.sin(d) * Math.cos(brg));
  const lon = p.lon + Math.atan2(Math.sin(brg) * Math.sin(d) * Math.cos(p.lat), Math.cos(d) - Math.sin(p.lat) * Math.sin(lat));
  return { lat, lon: mod(lon + Math.PI, TAU) - Math.PI };
}

// Local directions at a point, in Earth fixed coordinates
export function localFrame(lat, lon, track) {
  const up = toVec(lat, lon);
  const east = [-Math.sin(lon), Math.cos(lon), 0];
  const north = [-Math.sin(lat) * Math.cos(lon), -Math.sin(lat) * Math.sin(lon), Math.cos(lat)];
  const s = Math.sin(track), c = Math.cos(track);
  const fwd = [0, 1, 2].map((i) => north[i] * c + east[i] * s);
  const left = [0, 1, 2].map((i) => north[i] * s - east[i] * c);
  return { fwd, left, up };
}

// Everything in the sky for one place and moment. Directions are in the frame of the airplane's track: x forward, y left, z up.
export function skyAt(ms, lat, lon, track) {
  const th = gmst(ms);
  const dir = (az, alt) => {
    const rel = az - track;
    return [Math.cos(alt) * Math.cos(rel), -Math.cos(alt) * Math.sin(rel), Math.sin(alt)];
  };
  const s = sunPosition(ms), sh = horizontal(s.ra, s.dec, lat, lon, th);
  const sunAlt = sh.alt + refraction(sh.alt * R2D) * D2R;
  const m = moonPosition(ms), mh = horizontal(m.ra, m.dec, lat, lon, th);
  let moonAlt = moonParallax(mh.alt, m.distKm);
  moonAlt += refraction(moonAlt * R2D) * D2R;
  const cosElong = Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra);
  // phase angle at the Moon, lit fraction
  const elong = Math.acos(cosElong);
  const R = s.distAU * 149597870.7;
  const phase = Math.atan2(R * Math.sin(elong), m.distKm - R * Math.cos(elong));
  return {
    sun: { az: sh.az, alt: sunAlt, trueAlt: sh.alt, dir: dir(sh.az, sunAlt) },
    moon: { az: mh.az, alt: moonAlt, dir: dir(mh.az, moonAlt), lit: (1 + Math.cos(phase)) / 2, phase },
    lst: th + lon,
  };
}

// Rows of the matrix that takes equatorial unit vectors to the track frame
export function starMatrix(lst, lat, track) {
  const { fwd, left, up } = localFrame(lat, lst, track);
  return [fwd, left, up];
}

export const apparentDipDeg = (hKm, k = 0.13) => Math.acos(1 / (1 + hKm / (EARTH_KM / (1 - k)))) * R2D;
