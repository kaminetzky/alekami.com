// The eye: where the hole is, how taps become an outline, how far away the face is.
// Plain script, used by the page and by the tests in lab/tools/the-hole.
(function (root) {
  "use strict";
  const RAD = Math.PI / 180;
  // Average centre of the blind spot from the centre of sight, in degrees.
  // Textbooks say about 15.5 to the temple side and 1.5 below. Twelve people measured in
  // PLoS ONE 2021 (PMC8568268) gave 16.0 (SD 0.5) and 2.05 below (SD 1.2), 6.3 wide, 7.0 high.
  const SIDE = 15.7, BELOW = 1.9, WIDE = 6.2, HIGH = 7.1, SPREAD = 0.9;
  const T = Math.tan(SIDE * RAD);

  // Everything on the page is a fixed fraction of the distance from the cross, so the dot
  // has the right size and height when it meets the hole, however far away the eye is.
  const SLOPE = Math.tan(BELOW * RAD) / Math.sin(SIDE * RAD) * 1.0; // down per pixel sideways, close to 0.12
  const UNIT = RAD * Math.sqrt((1 + T * T) * Math.sqrt(1 + T * T)) / T; // pixels per degree at the hole, per pixel from the cross

  const distance = (x) => x / T;                       // in pixels, from the hole's centre
  const place = (d, deg = SIDE) => d * Math.tan(deg * RAD);

  // Position of a point on a flat screen, eye straight in front of the cross.
  function toDegrees(x, y, d) {
    return [Math.atan2(x, d) / RAD, Math.atan2(y, Math.hypot(d, x)) / RAD];
  }
  function toPixels(ax, ay, d) {
    const x = d * Math.tan(ax * RAD);
    return [x, Math.hypot(d, x) * Math.tan(ay * RAD)];
  }

  function solve(A, b) {
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j;
      [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
      for (let j = i + 1; j < n; j++) {
        const f = A[j][i] / A[i][i];
        for (let k = i; k < n; k++) A[j][k] -= f * A[i][k];
        b[j] -= f * b[i];
      }
    }
    for (let i = n - 1; i >= 0; i--) {
      for (let k = i + 1; k < n; k++) b[i] -= A[i][k] * b[k];
      b[i] /= A[i][i];
    }
    return b;
  }
  const basis = (a) => [1, Math.cos(a), Math.sin(a), Math.cos(2 * a), Math.sin(2 * a), Math.cos(3 * a), Math.sin(3 * a)];
  const RIDGE = [0, 0, 0, 0.6, 0.6, 5, 5];

  const median = (v) => { const s = [...v].sort((p, q) => p - q), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

  // points: {a: direction, r: distance from (cx, cy), going: 1 vanished, -1 came back}, taken at the tap.
  // v: speed in pixels per second. react: seconds, measured when the dot really was switched off.
  // The delay makes the hole look too small going in and too large coming out, so the two cancel.
  function outline(points, { cx, cy, v, react = 0.4, probe = 0, side = 1 }) {
    const pts = points.map((p) => ({ a: p.a, r: p.r + p.going * v * react + probe, w: 1 }));
    let c;
    for (let it = 0; it < 8; it++) {
      const n = 7, A = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? RIDGE[i] : 0))), b = new Array(n).fill(0);
      for (const p of pts) {
        const f = basis(p.a);
        for (let i = 0; i < n; i++) { b[i] += p.w * f[i] * p.r; for (let j = 0; j < n; j++) A[i][j] += p.w * f[i] * f[j]; }
      }
      c = solve(A, b);
      const e = pts.map((p) => p.r - basis(p.a).reduce((s, f, i) => s + f * c[i], 0));
      const s = Math.max(1e-6, 1.48 * median(e.map(Math.abs)));
      pts.forEach((p, i) => { const q = e[i] / (4.7 * s); p.w = Math.abs(q) < 1 ? (1 - q * q) ** 2 : 0; p.e = e[i]; });
    }
    const N = 96, edge = [];
    for (let i = 0; i < N; i++) {
      const a = (i / N) * 2 * Math.PI, r = Math.max(1, basis(a).reduce((s, f, k) => s + f * c[k], 0));
      edge.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    let S = 0, X = 0, Y = 0;
    edge.forEach((p, i) => { const q = edge[(i + 1) % N], k = p[0] * q[1] - q[0] * p[1]; S += k; X += (p[0] + q[0]) * k; Y += (p[1] + q[1]) * k; });
    X /= 3 * S; Y /= 3 * S;
    const good = pts.filter((p) => p.w > 0), sd = Math.sqrt(good.reduce((s, p) => s + p.e * p.e, 0) / Math.max(1, good.length - 5));
    const d = distance(Math.abs(X));
    const deg = edge.map((p) => toDegrees(Math.abs(p[0]) , p[1], d));
    const wx = deg.map((p) => p[0]), wy = deg.map((p) => p[1]);
    return {
      edge, x: X, y: Y, d, side, sd,
      // the outline in degrees about its own centre, sideways positive to the right of the screen
      shape: deg.map((p) => [(p[0] - SIDE) * side, p[1] - toDegrees(Math.abs(X), Y, d)[1]]),
      wide: Math.max(...wx) - Math.min(...wx),
      high: Math.max(...wy) - Math.min(...wy),
      below: toDegrees(Math.abs(X), Y, d)[1],
      points: pts.map((p) => ({ x: cx + p.r * Math.cos(p.a), y: cy + p.r * Math.sin(p.a), ok: p.w > 0.05 })),
    };
  }

  // Distance in millimetres as an honest range: eyes differ, and so does the guess of the screen's scale.
  function range(dPixels, perMm, k = 0.01) {
    const mm = dPixels / perMm, x = mm * T;
    const lo = x / Math.tan((SIDE + SPREAD) * RAD) * (1 - k), hi = x / Math.tan((SIDE - SPREAD) * RAD) * (1 + k);
    return { mm, lo, hi };
  }

  // CSS pixels per millimetre, guessed from what the browser says about the screen.
  function scale(sw, sh, dpr, touch, ua) {
    const s = Math.min(sw, sh), l = Math.max(sw, sh);
    if (/iPhone/.test(ua)) return dpr >= 2.5 ? 6.04 : 6.42;
    if (/iPad/.test(ua) || (/Macintosh/.test(ua) && touch)) return s < 760 ? 6.42 : 5.2;
    if (touch && s < 600) return 6.2;
    if (/Macintosh/.test(ua) && l < 1850) return 5.05;
    if (l < 1700) return 4.6;
    if (l < 2200) return 3.7;
    return 4.25;
  }

  // How far off that guess can be: little on Apple's own screens, a lot elsewhere.
  const doubt = (sw, sh, ua) => (/iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && Math.max(sw, sh) < 1850) ? 0.03 : 0.15);

  root.Eye = { doubt, SIDE, BELOW, WIDE, HIGH, SPREAD, T, SLOPE, UNIT, RAD, distance, place, toDegrees, toPixels, outline, range, scale, median };
})(typeof window !== "undefined" ? window : globalThis);
