// The picture. One lamp under the drone, flat rings of equal light, and the exact shadow of every letter.
(function (root) {
  "use strict";
  const UNIT = .3;                                            // an X is 30 cm across, so on a laptop a pixel is about a millimetre
  const INK = ["#fff0da", "#ffdc8c", "#ffb052", "#fb7a3f", "#e4474c", "#a92b62", "#5b1b58", "#230d36", "#14061f"];
  const PLUM = "#1d0a2b", CREAM = "#fff0da", STEPS = 6, N = 144, HOVER = .12, SOFT = 3, STAND = .1113;     // STAND: height of the lamp when the drone is on its feet
  const COS = new Float64Array(N), SIN = new Float64Array(N), RIM = Array.from({ length: STEPS }, () => new Float32Array(2 * N));
  for (let i = 0; i < N; i++) { COS[i] = Math.cos(i / N * 2 * Math.PI); SIN[i] = Math.sin(i / N * 2 * Math.PI); }

  // Where everything stands in a window of W x H. e: safe area insets { t, r, b, l }. k: pixels of the canvas per pixel of the page.
  function layout(W, H, e, k = 1) {
    const tall = H / W, up = tall > 1, m = Math.round(Math.max(16, Math.min(W * .05, H * .085))), snap = q => Math.round(q * k) / k;
    const w = Math.max(.66, Math.min(1, 1.1 - (tall - .55) * .42));       // the narrower the window, the narrower the letters
    const L = Math.max(m, e.l), R = Math.max(m, e.r), top = up ? Math.max(e.t + 14, H * .11) : Math.max(m, e.t);
    const a = LETTERS.line("ALEX", w, up ? .09 : .1), n = LETTERS.line("KAMINETZKY", w, .2), gap = .12;
    let width = W - L - R; const block = 1 / a.width + 1 / n.width + gap / a.width, room = (H - e.b) * (up ? .5 : .62);
    if (block * width > room) width = room / block;
    const U = width / a.width, u = width / n.width, x0 = up ? (W - width) / 2 : L, y1 = top + U * (1 + gap), solid = [];
    const put = (l, x, y, s) => { for (const g of l.letters) if (g.c !== "X") for (const p of g.parts) solid.push(Float64Array.from(p, (v, i) => snap(i % 2 ? y + v * s : x + (g.x + v) * s))); };       // on whole pixels: edges like a cut stencil
    put(a, x0, top, U); const big = solid.length; put(n, x0, y1, u);
    const X = a.letters[3], home = [x0 + (X.x + .5) * U, top + U / 2], S = U / UNIT, x1 = x0 + width, y2 = y1 + u;

    // The links end flush with a letter of the name: with its last one on a phone, with an earlier one where there is more room.
    const phone = up && W < 560, words = ["LINKEDIN", "GITHUB"].map(t => LETTERS.line(t, up ? .72 : .86, .14)), last = n.letters[phone ? 9 : up ? 5 : 3];
    const both = words[0].width + words[1].width, space = phone ? 8 : Math.max(8, U * .04), full = (last.x + last.width) * u;
    const cap = snap(phone ? (full - space - 56) / both : (full - space) / (both + 3.6)), pad = (full - space - both * cap) / 4, h = cap + 2 * snap(Math.max((46 - cap) / 2, phone ? 16 : cap * .75) + .49 / k);
    const foot = snap(H - Math.max(m, e.b + (phone ? 10 : 8))), xs = [x0, x0 + words[0].width * cap + 2 * pad, 0, x0 + full].map(snap); xs[2] = snap(xs[1] + space);
    const links = [0, 2].map(i => ({ x: xs[i], y: foot - h, w: xs[i + 1] - xs[i], h }));

    // The lamp is as strong as this window needs for its light to reach the far corner. The letters are as thick as it takes for the feet
    // of their shadows to stay on the page: behind the links on a wide window, most of the way down to them on an upright one.
    const far = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(c => Math.hypot(c[0] - home[0], c[1] - home[1]))) / S;
    const r0 = .56 * UNIT, r1 = far * 1.15, rim = [];
    for (let i = 0; i < STEPS; i++) { const d = r0 * Math.pow(r1 / r0, i / (STEPS - 1)); rim.push(HOVER / Math.pow(HOVER * HOVER + d * d, 1.5) * Math.pow(.5 + .5 * HOVER / Math.hypot(HOVER, d), SOFT)); }
    const feet = y2 + (up ? (foot - h - y2) * .84 : Math.max(foot - y2 + .07 * U, .62 * U)), thick = Math.min(STAND * .85, STAND * (1 - (y2 - home[1]) / (feet - home[1])));

    // On a wide window the letters of ALEX are thicker, just enough for the shadow of the E to reach the top of the page before the L does:
    // otherwise a wedge of light would hang from the edge between the two.
    const [hx, hy] = home, need = (hx - x0 - (a.letters[1].x + .24) * U) * hy / ((hy - top) * (hx - x0 - a.letters[2].x * U)) * 1.03;
    const thick1 = up ? thick : Math.min(STAND * .85, Math.max(thick, (HOVER + .0065) * (1 - 1 / need)));

    // How far the drone rises and sinks in calm air, in metres: as much as moves those feet by some 16 pixels.
    const breath = Math.min(.005, (HOVER - thick) ** 2 / (thick * (y2 - home[1])) * (up ? 24 : 16) * Math.min(1.5, U / (up ? 107 : 300)));

    // The lap: down over the end of the name, back below it, up around the A and home along the top. A rounded box with home on its right side.
    // The links lie above the drone in the page, so its lower side keeps clear of them by a whole frame with its rotors.
    const edge = U * .25, top1 = Math.max(.34 * U, Math.min(top * .8, home[1] - .7 * U)), low = up ? Math.min(H - edge, y2 + Math.max(.35 * U, Math.min((H - y2) * .34, foot - h - .42 * U - y2))) : Math.min(foot - h, y2 + 1.34 * U) - .68 * U, left = Math.max(edge, x0 + (up ? .22 : .12) * U);
    const line = box(home, left, top1, low).map(q => [(q[0] - home[0]) / S, (home[1] - q[1]) / S]), lap = { x: Float64Array.from(line, q => q[0]), y: Float64Array.from(line, q => q[1]) };
    return { lap, breath, W, H, U, u, S, home, solid, big, rim, thick, thick1, block: [x0, top, x1, y2], up, m, L, R, links, words, cap, pad };
  }
  // Clockwise from home and back: straight sides, round corners, evenly spaced points, and the change from straight to round made gentle.
  function box(home, left, top, low) {
    const [x, y] = home, pts = [], tall = low - top, r = Math.min(tall / 2, (x - left) / 2), q = Math.min(r, low - y), g = y - top, add = (a, b) => pts.push([a, b]);
    const arc = (cx, cy, rx, ry, from) => { for (let i = 1; i <= 60; i++) { const a = (from + i / 60) * Math.PI / 2; add(cx + rx * Math.cos(a), cy + ry * Math.sin(a)); } };
    add(x, y); add(x, low - q); arc(x - q, low - q, q, q, 0); add(left + r, low); arc(left + r, low - r, r, r, 1); add(left, top + r); arc(left + r, top + r, r, r, 2); const e = Math.min(2 * g, x - left - r); add(x - e, top); arc(x - e, y, e, g, 3);
    const N = 400, len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    let out = []; for (let i = 0, j = 1; i <= N; i++) { const s = len[len.length - 1] * i / N; while (j < len.length - 1 && len[j] < s) j++; const k = (s - len[j - 1]) / (len[j] - len[j - 1] || 1); out.push([0, 1].map(c => pts[j - 1][c] + (pts[j][c] - pts[j - 1][c]) * k)); }
    for (let pass = 0; pass < 2; pass++) out = out.map((p, i) => { const w = Math.min(14, i, N - i); let a = 0, b = 0; for (let j = i - w; j <= i + w; j++) { a += out[j][0]; b += out[j][1]; } return [a / (2 * w + 1), b / (2 * w + 1)]; });
    return out;
  }

  // Outline of every ring around the lamp. The lamp is fixed to the airframe, so its rings slide when the airframe leans. Half a step at a
  // time: with whole steps the radius swings to and fro at a hard lean, and the disc gets a bite.
  function rings(v, z, nx, ny, nz) {
    for (let k = 0; k < STEPS; k++) {
      const p = RIM[k], power = Math.cbrt(z / v.rim[k]); let d = k ? Math.hypot(RIM[k - 1][0], RIM[k - 1][1]) * 1.4 : .1;
      for (let i = 0; i < N; i++) {
        for (let n = i ? 6 : 24; n--;) {
          const r = Math.sqrt(z * z + d * d), c = Math.max(.02, .5 + .5 * (nx * COS[i] * d + ny * SIN[i] * d - nz * z) / r);
          const q = power * c; d = (d + Math.sqrt(Math.max(1e-6, q * q - z * z))) / 2;
        }
        p[2 * i] = d * COS[i]; p[2 * i + 1] = d * SIN[i];
      }
    }
  }
  // Each ring is one band, from its rim to a hair inside the next one, so no pixel is painted many times over.
  const BAND = [];
  function bands(v, x, y) {
    const loop = (path, p, inside) => { for (let i = 0; i < N; i++) { const a = p[2 * i], b = p[2 * i + 1], q = inside ? Math.max(0, 1 - inside / (Math.hypot(a, b) * v.S + 1e-6)) : 1; path[i ? "lineTo" : "moveTo"](x + a * q * v.S, y - b * q * v.S); } path.closePath(); };
    for (let k = 0; k <= STEPS; k++) { const path = BAND[k] = new Path2D(); if (k < STEPS) loop(path, RIM[k], 0); else path.rect(-1, -1, v.W + 2, v.H + 2); if (k) loop(path, RIM[k - 1], 1.5); }
  }
  // All rings, moved some steps along the ink, never darker than last.
  function paint(c, dark, last = INK.length - 1) { for (let k = STEPS; k >= 0; k--) { c.fillStyle = INK[Math.max(0, Math.min(last, k + 1 + dark))]; c.fill(BAND[k], "evenodd"); } }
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
    c.save(); c.beginPath(); for (const p of all) hull(c, p, x, y, f); c.clip(); paint(c, 2); c.restore();
    c.save(); c.beginPath(); for (const p of all) trace(c, p); c.clip(); paint(c, -3, 3); c.restore();
  }
  // The place of the X, printed on the page two steps lighter than the light around it and never darker than crimson, so the name stays
  // whole while it is away. It widens from thin lines while the drone moves off, so nothing of it peeps out under an X that only sways.
  function pad(c, v, dark, k) {
    if (k <= 0) return; k *= LETTERS.K;
    c.save(); c.beginPath(); for (const p of [[0, 0, k, 0, 1, 1 - k, 1, 1, 1 - k, 1, 0, k], [1, 0, 1, k, k, 1, 0, 1, 0, 1 - k, 1 - k, 0]]) trace(c, p.map((q, i) => v.home[i % 2] + (q - .5) * v.U)); c.clip(); paint(c, dark, 5); c.restore();
  }
  const trace = (c, p) => { for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]); c.closePath(); };

  // d: { x, y, z (metres from home, z above the page), R (rotation, row by row), spin: [4 angles], speed: [4 of 0..1] }
  const lamp = (v, d) => [v.home[0] + (d.x - d.R[2] * .02) * v.S, v.home[1] - (d.y - d.R[5] * .02) * v.S, Math.max(v.thick1 * 1.12, d.z)];
  function draw(c, v, d) {
    const R = d.R, [x, y, z] = lamp(v, d), f = z / (z - v.thick), f1 = z / (z - v.thick1), away = Math.min(1, (Math.hypot(d.x, d.y) - .02) / .09);
    rings(v, z, -R[2], -R[5], -R[8]); bands(v, x, y); paint(c, 0); pad(c, v, -2, away);
    c.save(); c.beginPath(); v.solid.forEach((p, i) => hull(c, p, x, y, i < v.big ? f1 : f)); c.clip(); paint(c, 2); pad(c, v, -1, away); c.restore();
    c.save(); c.beginPath(); for (const p of v.solid) trace(c, p); c.clip(); paint(c, -3); c.restore();
    drone(c, v, d);
    if (v.links) plates(c, v, x, y, z);
  }
  // How many pixels the picture changes between two poses, at most: the drone, the feet of the shadows, the outer rings.
  function change(v, a, b) {
    const [x, y, z] = lamp(v, a), [X, Y, Z] = lamp(v, b), f = z / (z - v.thick), F = Z / (Z - v.thick), D = Math.max(v.W, v.H);
    return Math.max(Math.hypot(b.x - a.x, b.y - a.y) * v.S, Math.hypot(X - x, Y - y) * (F - 1) + D * .6 * Math.abs(F - f), D * .5 * Math.hypot(b.R[2] - a.R[2], b.R[5] - a.R[5]), D * .3 * Math.abs(Z - z) / z);
  }
  function drone(c, v, d) {
    const R = d.R, X = v.home[0] + d.x * v.S, Y = v.home[1] - d.y * v.S, eye = 1.6;       // the eye is 1.6 m above the page
    const at = (a, b, h) => { const k = eye / (eye + HOVER - d.z - (R[6] * a + R[7] * b + R[8] * h)) * v.S; return [X + (R[0] * a + R[1] * b + R[2] * h) * k, Y - (R[3] * a + R[4] * b + R[5] * h) * k]; };
    c.fillStyle = PLUM; c.beginPath();
    for (const p of LETTERS.X) { for (let i = 0; i < p.length; i += 2) { const q = at((p[i] - .5) * UNIT, (.5 - p[i + 1]) * UNIT, 0); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath(); }
    c.fill();
    const line = Math.max(1, Math.min(3, v.U / 140)); c.lineWidth = line; c.strokeStyle = PLUM; c.lineCap = "butt";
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
  root.LIGHT = { layout, draw, change, INK, UNIT, HOVER, PLUM, CREAM };
})(typeof self !== "undefined" ? self : globalThis);
