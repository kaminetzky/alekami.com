// The picture. One lamp under the drone, flat rings of equal light, and the exact shadow of every letter.
(function (root) {
  "use strict";
  const UNIT = .3;                                            // an X is 30 cm across, so on a laptop a pixel is about a millimetre
  const INK = ["#fff0da", "#ffdc8c", "#ffb052", "#fb7a3f", "#e4474c", "#a92b62", "#5b1b58", "#230d36", "#14061f"];
  const PLUM = "#1d0a2b", CREAM = "#fff0da", STEPS = 6, N = 144, HOVER = .12, SOFT = 3;
  const COS = new Float64Array(N), SIN = new Float64Array(N), RIM = Array.from({ length: STEPS }, () => new Float32Array(2 * N));
  for (let i = 0; i < N; i++) { COS[i] = Math.cos(i / N * 2 * Math.PI); SIN[i] = Math.sin(i / N * 2 * Math.PI); }

  // Where everything stands in a window of W x H. e: safe area insets { t, r, b, l }.
  function layout(W, H, e) {
    const tall = H / W, up = tall > 1, m = Math.round(Math.max(16, Math.min(W * .05, H * .085)));
    const w = Math.max(.66, Math.min(1, 1.1 - (tall - .55) * .42));       // the narrower the window, the narrower the letters
    const L = Math.max(m, e.l), R = Math.max(m, e.r), top = up ? Math.max(e.t + 14, H * .11) : Math.max(m, e.t);
    const a = LETTERS.line("ALEX", w, up ? .09 : .1), k = LETTERS.line("KAMINETZKY", w, .2), gap = .12;
    let width = W - L - R; const block = 1 / a.width + 1 / k.width + gap / a.width, room = (H - e.b) * (up ? .5 : .62) - 0;
    if (block * width > room) width = room / block;
    const U = width / a.width, u = width / k.width, x0 = up ? (W - width) / 2 : L, y1 = top + U * (1 + gap), solid = [];
    const put = (l, x, y, s) => { for (const g of l.letters) if (g.c !== "X") for (const p of g.parts) solid.push(Float64Array.from(p, (v, i) => i % 2 ? y + v * s : x + (g.x + v) * s)); };
    put(a, x0, top, U); put(k, x0, y1, u);
    const X = a.letters[3], home = [x0 + (X.x + .5) * U, top + U / 2], S = U / UNIT;
    // The lamp is as strong, and the letters as thick, as this window needs for light and shadows to reach its far corner.
    const far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(c => Math.hypot(c[0] - home[0], c[1] - home[1]))) / S;
    const r0 = .56 * UNIT, r1 = far * 1.15, rim = [];
    for (let i = 0; i < STEPS; i++) { const d = r0 * Math.pow(r1 / r0, i / (STEPS - 1)); rim.push(HOVER / Math.pow(HOVER * HOVER + d * d, 1.5) * Math.pow(.5 + .5 * HOVER / Math.hypot(HOVER, d), SOFT)); }
    const low = (H - home[1]) / (y1 + u - home[1]), thick = HOVER * (1 - 1 / (1 + (low - 1) * (up ? .64 : 1.1)));
    // The lap in metres from home: down over the end of the name, back below it, up around the A and home along the top.
    const x1 = x0 + width, y2 = y1 + u, dn = Math.max(.35 * U, (H - y2) * .34), hi = Math.min(.55 * U, top * .5);
    const lap = [home, [x1 - .5 * U, y2 + dn * .6], [x1 - width * .36, y2 + dn], [x0 + width * .2, y2 + (up ? dn * .8 : .1 * U)], [x0 + .04 * U, y1 - .1 * U], [x0 + width * .15, top - hi * .3], [x0 + width * .45, top - hi]].map(q => [(q[0] - home[0]) / S, (home[1] - q[1]) / S]);
    return { lap, W, H, U, u, S, home, solid, rim, thick, block: [x0, top, x0 + width, y1 + u], up, m, L, R };
  }

  // Outline of every ring around the lamp. The lamp is fixed to the airframe, so its rings slide when the airframe leans.
  function rings(v, z, nx, ny, nz) {
    for (let k = 0; k < STEPS; k++) {
      const p = RIM[k]; let d = k ? Math.hypot(RIM[k - 1][0], RIM[k - 1][1]) * 1.4 : .1;
      for (let i = 0; i < N; i++) {
        for (let n = i ? 4 : 12; n--;) {
          const r = Math.hypot(z, d), c = Math.max(.02, .5 + .5 * (nx * COS[i] * d + ny * SIN[i] * d - nz * z) / r);
          const q = Math.cbrt(z / v.rim[k] * Math.pow(c, SOFT)); d = Math.sqrt(Math.max(1e-6, q * q - z * z));
        }
        p[2 * i] = d * COS[i]; p[2 * i + 1] = d * SIN[i];
      }
    }
  }
  function paint(c, v, x, y, dark, last = INK.length - 1) {                          // all rings, moved some steps along the ink
    const ink = i => INK[Math.max(0, Math.min(last, i))];
    c.fillStyle = ink(STEPS + 1 + dark); c.fillRect(0, 0, v.W, v.H);
    for (let k = STEPS - 1; k >= 0; k--) {
      if (k && ink(k + 1 + dark) === ink(k + 2 + dark)) continue;
      const p = RIM[k]; c.fillStyle = ink(k + 1 + dark); c.beginPath();
      for (let i = 0; i < N; i++) c.lineTo(x + p[2 * i] * v.S, y - p[2 * i + 1] * v.S);
      c.closePath(); c.fill();
    }
  }
  const pts = [];
  function hull(c, p, x, y, f) {                              // p and p thrown away from (x, y) by the factor f, as one convex outline
    const n = p.length / 2; pts.length = 0;
    for (let i = 0; i < n; i++) { pts.push([p[2 * i], p[2 * i + 1]], [x + (p[2 * i] - x) * f, y + (p[2 * i + 1] - y) * f]); }
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out = []; let base = 0;
    for (let pass = 0; pass < 2; pass++) {
      base = out.length;
      for (const q of pts) { while (out.length - base >= 2 && turn(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop(); out.push(q); }
      out.pop(); pts.reverse();
    }
    out.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath();
  }
  const turn = (a, b, q) => (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);

  // The two links stand on the page as low blocks, a lit step brighter than orange at least, so dark words on them can always be read.
  function plates(c, v, x, y, z) {
    const f = z / (z - v.thick * .4), all = v.links.map(b => [b.x, b.y, b.x + b.w, b.y, b.x + b.w, b.y + b.h, b.x, b.y + b.h]);
    c.save(); c.beginPath(); for (const p of all) hull(c, p, x, y, f); c.clip(); paint(c, v, x, y, 2); c.restore();
    c.save(); c.beginPath(); for (const p of all) trace(c, p); c.clip(); paint(c, v, x, y, -3, 3); c.restore();
  }
  // The place of the X, printed on the page a little lighter, in the shade too, so the name stays whole while it is away.
  // It widens from thin lines while the drone moves off, so nothing of it peeps out under an X that only sways.
  function pad(c, v, x, y, dark, k) {
    if (k <= 0) return; k *= LETTERS.K;
    c.save(); c.beginPath(); for (const p of [[0, 0, k, 0, 1, 1 - k, 1, 1, 1 - k, 1, 0, k], [1, 0, 1, k, k, 1, 0, 1, 0, 1 - k, 1 - k, 0]]) trace(c, p.map((q, i) => v.home[i % 2] + (q - .5) * v.U)); c.clip(); paint(c, v, x, y, dark); c.restore();
  }
  const trace = (c, p) => { for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]); c.closePath(); };

  // d: { x, y, z (metres from home, z above the page), R (rotation, row by row), spin: [4 angles], speed: [4 of 0..1] }
  function draw(c, v, d) {
    const R = d.R, x = v.home[0] + (d.x - R[2] * .02) * v.S, y = v.home[1] - (d.y - R[5] * .02) * v.S, z = Math.max(v.thick * 1.12, d.z);
    rings(v, z, -R[2], -R[5], -R[8]); paint(c, v, x, y, 0);
    const f = z / (z - v.thick);
    const away = Math.min(1, (Math.hypot(d.x, d.y) - .02) / .09); pad(c, v, x, y, -1, away);
    c.save(); c.beginPath(); for (const p of v.solid) hull(c, p, x, y, f); c.clip(); paint(c, v, x, y, 2); pad(c, v, x, y, 0, away); c.restore();
    c.save(); c.beginPath(); for (const p of v.solid) trace(c, p); c.clip(); paint(c, v, x, y, -3); c.restore();
    drone(c, v, d);
    if (v.links) plates(c, v, x, y, z);
  }
  function drone(c, v, d) {
    const R = d.R, X = v.home[0] + d.x * v.S, Y = v.home[1] - d.y * v.S, eye = 1.6;       // the eye is 1.6 m above the page
    const at = (a, b, h) => { const k = eye / (eye + HOVER - d.z - (R[6] * a + R[7] * b + R[8] * h)) * v.S; return [X + (R[0] * a + R[1] * b + R[2] * h) * k, Y - (R[3] * a + R[4] * b + R[5] * h) * k]; };
    c.fillStyle = PLUM; c.beginPath();
    for (const p of LETTERS.X) { for (let i = 0; i < p.length; i += 2) { const q = at((p[i] - .5) * UNIT, (.5 - p[i + 1]) * UNIT, 0); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath(); }
    c.fill();
    const line = Math.max(1, Math.min(2.5, v.U / 200)); c.lineWidth = line; c.strokeStyle = PLUM; c.lineCap = "butt";
    for (let m = 0; m < 4; m++) {
      const mx = m === 0 || m === 3 ? .11 : -.11, my = m < 2 ? .11 : -.11, r = .075, h = .02, s = d.speed ? d.speed[m] : 0;
      c.beginPath(); for (let i = 0; i < 48; i++) { const q = at(mx + r * Math.cos(i / 24 * Math.PI), my + r * Math.sin(i / 24 * Math.PI), h); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath();
      c.stroke();
      const a = d.spin ? d.spin[m] : .5 + m, still = Math.min(1, s * 6) * Math.max(0, 1 - s * 2.2), b = .009;
      if (still > 0) { // two blades, seen only while they are slow; at rest they lie along the arm
        const C = Math.cos(a), D = Math.sin(a), blade = [[-r, -b * .5], [0, -b], [r, -b * .5], [r, b * .5], [0, b], [-r, b * .5]];
        c.globalAlpha = still; c.beginPath(); blade.forEach((o, i) => { const q = at(mx + C * o[0] - D * o[1], my + D * o[0] + C * o[1], h); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); c.fill(); c.globalAlpha = 1;
      }
      const q = at(mx, my, h); c.fillStyle = CREAM; c.beginPath(); c.arc(q[0], q[1], line * 1.3, 0, 7); c.fill(); c.fillStyle = PLUM;
    }
  }
  root.LIGHT = { layout, draw, INK, UNIT, HOVER, PLUM, CREAM };
})(typeof self !== "undefined" ? self : globalThis);
