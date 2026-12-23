/* The room, printed flat: wall, floor, the things on them, the cushion and the
 * two hands. All in canvas 2D, all from a handful of inks. */
(function (root) {
  'use strict';
  const EARTH = { wall: '#8fd3cd', wall2: '#a5ded7', floor: '#efb883', floor2: '#e3a56c', skirt: '#fbeed6', red: '#c63d22', red2: '#9c2a17', red3: '#e0694a', cream: '#fbeed6', ink: '#221d2e', skin: '#f7c3a4', skin2: '#e9a483', sleeve: '#f7c948', sleeve2: '#e0a92c', night: '#2b2f55', wood: '#b5642f' };
  const MOON = { wall: '#4f618c', wall2: '#5d709c', floor: '#c9c6cf', floor2: '#b3b0bd', skirt: '#ece6da', red: '#bd3a24', red2: '#932818', red3: '#da6548', cream: '#fbeed6', ink: '#1b1830', skin: '#f3c1a8', skin2: '#dc9f86', sleeve: '#f7c948', sleeve2: '#dba52c', night: '#1d2145', wood: '#8a5a45' };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  function mixInk(a, b, t) { const o = {}; for (const k in a) { const p = rgb(a[k]), q = rgb(b[k]); o[k] = '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join(''); } return o; }

  // a hand that is steady, but not a ruler
  let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function wob(c, pts, amp, close) {
    const q = pts.map(([x, y]) => [x + (rnd() - 0.5) * amp, y + (rnd() - 0.5) * amp]);
    c.beginPath(); c.moveTo(q[0][0], q[0][1]);
    for (let i = 1; i <= q.length - (close ? 0 : 1); i++) { const a = q[i - 1], b = q[i % q.length], n = Math.hypot(b[0] - a[0], b[1] - a[1]), j = Math.min(amp, n * 0.02); c.quadraticCurveTo((a[0] + b[0]) / 2 + (rnd() - 0.5) * j * 2, (a[1] + b[1]) / 2 + (rnd() - 0.5) * j * 2, b[0], b[1]); }
    if (close) c.closePath();
  }
  const box = (c, x, y, w, h, a) => wob(c, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], a, true);

  let grainTile = null;
  function grain(c, w, h, dpr) {
    if (!grainTile) {
      const g = grainTile = document.createElement('canvas'); g.width = g.height = 320; const x = g.getContext('2d'), d = x.createImageData(320, 320);
      const n = new Float32Array(320 * 320); for (let i = 0; i < n.length; i++) n[i] = Math.random();
      for (let y = 0; y < 320; y++) for (let i = 0; i < 320; i++) {
        const s = (a, b) => n[((y + b + 320) % 320) * 320 + (i + a + 320) % 320], v = (s(0, 0) + s(1, 0) + s(0, 1) + s(1, 1)) / 4, o = (y * 320 + i) * 4;
        const lite = v > 0.72, dark = v < 0.3; d.data[o] = d.data[o + 1] = d.data[o + 2] = lite ? 255 : 30; d.data[o + 3] = lite ? 22 : dark ? 13 : 0;
      }
      x.putImageData(d, 0, 0);
    }
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = c.createPattern(grainTile, 'repeat'); c.fillRect(0, 0, w * dpr, h * dpr); c.restore();
  }

  function moonDisc(c, x, y, r, I, glow) {
    c.fillStyle = glow ? '#fff6df' : '#f3e3bf'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    c.save(); c.clip(); c.fillStyle = glow ? '#ecd7a6' : '#d9c193';
    for (const [a, b, s] of [[-0.35, -0.3, 0.26], [0.3, -0.05, 0.2], [-0.12, 0.4, 0.3], [0.42, 0.45, 0.14], [0.2, -0.58, 0.13], [-0.62, 0.18, 0.12]]) { c.beginPath(); c.ellipse(x + a * r, y + b * r, s * r, s * r * 0.86, 0.3, 0, 7); c.fill(); }
    c.restore();
  }

  function room(c, V, I, st) {
    seed = 77; const { W, H, u, k } = V; c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
    c.fillStyle = I.wall; c.fillRect(0, 0, W, H);
    // window light, tone on tone
    c.save(); c.fillStyle = I.wall2; const lx = V.light.x, ly = V.light.y, lw = V.light.w, lh = V.light.h, sk = lh * 0.34;
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = lx + i * lw * 0.53 + j * sk * 0.52, y = ly + j * lh * 0.52 + i * lw * 0.05; wob(c, [[x, y], [x + lw * 0.47, y + lw * 0.045], [x + lw * 0.47 + sk * 0.47, y + lh * 0.47 + lw * 0.045], [x + sk * 0.47, y + lh * 0.47]], 3 * u, true); c.fill(); }
    c.restore();
    // floor and skirting
    const fy = V.floor;
    c.fillStyle = I.floor; wob(c, [[-20, fy], [W * 0.5, fy + 2 * u], [W + 20, fy], [W + 20, H + 20], [-20, H + 20]], 2 * u, true); c.fill();
    c.fillStyle = I.floor2; const n = V.tall ? 4 : 5; for (let i = 0; i < n; i++) { const y = fy + (H - fy) * Math.pow((i + 0.75) / n, 1.5); c.beginPath(); c.moveTo(-5, y); c.quadraticCurveTo(W * 0.5, y + 3 * u, W + 5, y - 1 * u); c.lineTo(W + 5, y + 1.6 * u); c.quadraticCurveTo(W * 0.5, y + 6 * u, -5, y + 2.2 * u); c.fill(); }
    c.fillStyle = I.skirt; box(c, -20, fy - 26 * u, W + 40, 26 * u, 2 * u); c.fill();
    c.fillStyle = I.ink; c.globalAlpha = 0.14; c.fillRect(-5, fy - 5 * u, W + 10, 5 * u); c.globalAlpha = 1;
    // shadow of the cushion on the floor
    c.fillStyle = I.floor2; c.beginPath(); c.ellipse(V.cx + 16 * u, V.cy + V.ch * 0.97, V.cw * 0.53, 20 * u, 0, 0, 7); c.fill();
    // the Moon, framed
    const m = V.moon, r = m.s / 2; c.fillStyle = I.ink; c.globalAlpha = 0.13; box(c, m.x - r + 7 * u, m.y - r * 1.12 + 8 * u, m.s, m.s * 1.12, 2 * u); c.fill(); c.globalAlpha = 1;
    c.strokeStyle = I.ink; c.lineWidth = 1.6 * u; c.beginPath(); c.moveTo(m.x - r * 0.6, m.y - r * 1.12); c.lineTo(m.x, m.y - r * 1.62); c.lineTo(m.x + r * 0.6, m.y - r * 1.12); c.stroke(); c.fillStyle = I.ink; c.beginPath(); c.arc(m.x, m.y - r * 1.62, 3 * u, 0, 7); c.fill();
    c.fillStyle = st.moon ? I.sleeve : I.wood; box(c, m.x - r, m.y - r * 1.12, m.s, m.s * 1.12, 2.5 * u); c.fill();
    c.fillStyle = I.night; box(c, m.x - r * 0.83, m.y - r * 0.95, r * 1.66, r * 1.9, 2 * u); c.fill();
    c.fillStyle = '#fbeed6'; for (const [a, b, s] of [[-0.6, -0.7, 1.4], [0.58, -0.6, 1.8], [-0.62, 0.66, 1.7], [0.6, 0.7, 1.2], [0.1, -0.82, 1.1], [0.66, 0.05, 1.1]]) { c.beginPath(); c.arc(m.x + a * r, m.y + b * r, s * u * m.s / 120, 0, 7); c.fill(); }
    moonDisc(c, m.x, m.y, r * 0.54, I, st.moon);
    // the string for the pictures
    if (V.string) { const s = V.string; c.strokeStyle = I.ink; c.lineWidth = 1.8 * u; c.beginPath(); c.moveTo(s.x0, s.y0); c.quadraticCurveTo((s.x0 + s.x1) / 2, s.y0 + s.sag * 2, s.x1, s.y1); c.stroke(); c.fillStyle = I.ink; c.beginPath(); c.arc(s.x0, s.y0, 3.4 * u, 0, 7); c.arc(s.x1, s.y1, 3.4 * u, 0, 7); c.fill(); }
    bowl(c, V.bowl, I, st.fat); wool(c, V.wool, I, st.tied);
    grain(c, W, H, V.dpr);
  }

  function bowl(c, b, I, empty) {
    const s = b.s / 100; c.save(); c.translate(b.x, b.y); c.scale(s, s);
    c.fillStyle = I.floor2; c.beginPath(); c.ellipse(6, 21, 56, 10, 0, 0, 7); c.fill();
    if (!empty) { c.fillStyle = I.wood; c.beginPath(); c.moveTo(-38, -18); c.quadraticCurveTo(-26, -38, -13, -36); c.quadraticCurveTo(-4, -50, 9, -41); c.quadraticCurveTo(24, -44, 28, -30); c.quadraticCurveTo(38, -30, 39, -16); c.closePath(); c.fill(); c.fillStyle = I.ink; c.globalAlpha = 0.28; for (const [x, y] of [[-20, -26], [-4, -34], [12, -28], [25, -22], [2, -22]]) { c.beginPath(); c.ellipse(x, y, 5, 3, 0.4, 0, 7); c.fill(); } c.globalAlpha = 1; }
    else { c.fillStyle = I.red2; c.beginPath(); c.ellipse(0, -17, 41, 7, 0, 0, 7); c.fill(); }
    c.fillStyle = I.cream; c.beginPath(); c.moveTo(-44, -18); c.quadraticCurveTo(0, -9, 44, -18); c.lineTo(53, 16); c.quadraticCurveTo(54, 24, 44, 24); c.quadraticCurveTo(0, 30, -44, 24); c.quadraticCurveTo(-54, 24, -53, 16); c.closePath(); c.fill();
    // a fish, for clarity
    c.fillStyle = I.red; c.beginPath(); c.ellipse(-4, 7, 17, 8, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(9, 7); c.lineTo(24, -1); c.lineTo(21, 7); c.lineTo(24, 15); c.closePath(); c.fill(); c.fillStyle = I.cream; c.beginPath(); c.arc(-12, 5, 2, 0, 7); c.fill();
    c.restore();
  }
  function wool(c, b, I, gone) {
    const s = b.s / 100; c.save(); c.translate(b.x, b.y); c.scale(s, s); c.lineCap = 'round';
    if (gone) { c.strokeStyle = I.red; c.lineWidth = 4.5; c.beginPath(); c.moveTo(-46, 16); c.bezierCurveTo(-20, -2, -14, 28, 4, 16); c.bezierCurveTo(22, 2, 12, 26, 30, 20); c.bezierCurveTo(40, 16, 44, 10, 50, 17); c.stroke(); c.restore(); return; }
    c.fillStyle = I.floor2; c.beginPath(); c.ellipse(6, 23, 40, 8, 0, 0, 7); c.fill();
    c.strokeStyle = I.red; c.lineWidth = 4.5; c.beginPath(); c.moveTo(20, 20); c.bezierCurveTo(44, 26, 48, 6, 66, 18); c.stroke();
    c.fillStyle = I.red; c.beginPath(); c.arc(0, -10, 34, 0, 7); c.fill(); c.save(); c.clip(); c.strokeStyle = I.red2; c.lineWidth = 2.6;
    for (let i = -3; i < 4; i++) { c.beginPath(); c.ellipse(-26 + i * 3, -22, 26 + i * 8, 40 + i * 5, 0.7, -1.2, 1.5); c.stroke(); }
    c.strokeStyle = I.red3; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(24, 6, 14 + i * 8, 30 + i * 6, -0.9, 2, 4.4); c.stroke(); }
    c.restore(); c.restore();
  }

  // ---- the cushion. dent {x, d, w} in metres
  function topLine(V, dent, x) { const e = (x - dent.x) / dent.w, g = Math.exp(-e * e), e2 = Math.abs(e) - 1.55, puff = Math.exp(-e2 * e2 * 3.2); return dent.d * (g - 0.2 * puff); }
  function cushionPath(c, V, dent, lift, inset) {
    const { cx, cy, k, cw, ch } = V, hw = cw / 2 - inset, r = ch * 0.5, y0 = cy - lift + inset; c.beginPath();
    const n = 40; const top = (px) => { const t = px / hw, sag = ch * 0.27 * Math.pow(Math.abs(t), 2.6); return y0 + sag + topLine(V, dent, px / k) * k * Math.min(1, (1 - Math.abs(t)) * 5); };
    c.moveTo(cx - hw - 9 * V.u, y0 + ch * 0.23);
    for (let i = 0; i <= n; i++) { const px = -hw + (2 * hw * i) / n; c.lineTo(cx + px, top(px)); }
    c.lineTo(cx + hw + 9 * V.u, y0 + ch * 0.23);
    const b = cy + ch - inset; const sq = dent.d * k * 0.16;
    c.quadraticCurveTo(cx + hw - 11 * V.u + sq, y0 + ch * 0.6, cx + hw + 12 * V.u, b - ch * 0.07);
    c.quadraticCurveTo(cx + hw * 0.6, b + ch * 0.035, cx, b + ch * 0.03);
    c.quadraticCurveTo(cx - hw * 0.6, b + ch * 0.035, cx - hw - 12 * V.u, b - ch * 0.07);
    c.quadraticCurveTo(cx - hw + 11 * V.u - sq, y0 + ch * 0.6, cx - hw - 9 * V.u, y0 + ch * 0.23);
    c.closePath();
  }
  function cushionBack(c, V, I, dent) { const f = { x: dent.x, d: dent.d * 0.35, w: dent.w * 1.15 }; cushionPath(c, V, f, 13 * V.u, 0); c.fillStyle = I.red2; c.fill(); }
  function cushionFront(c, V, I, dent, r) {
    const { cx, cy, ch, cw, u, k } = V;
    cushionPath(c, V, dent, 0, 0); c.fillStyle = I.red; c.fill(); c.save(); c.clip();
    c.fillStyle = I.red2; c.beginPath(); c.moveTo(cx - cw, cy + ch * 2); c.lineTo(cx - cw * 0.55, cy + ch * 0.86); c.quadraticCurveTo(cx, cy + ch * 0.99, cx + cw * 0.40, cy + ch * 0.84); c.quadraticCurveTo(cx + cw * 0.47, cy + ch * 0.6, cx + cw * 0.482, cy); c.lineTo(cx + cw, cy); c.lineTo(cx + cw, cy + ch * 2); c.fill();
    c.restore();
    cushionPath(c, V, dent, 0, 6.5 * u); c.strokeStyle = I.red3; c.lineWidth = 2.2 * u; c.stroke();
    // tassels
    for (const sx of [-1, 1]) for (const [yy, a] of [[cy + ch * 0.23, -0.5], [cy + ch * 0.94, 0.35]]) { c.save(); c.translate(cx + sx * (cw / 2 + 5 * u), yy); c.scale(sx * u, u); c.rotate(a); c.fillStyle = I.sleeve; c.beginPath(); c.arc(4, 0, 5.5, 0, 7); c.fill(); c.beginPath(); c.moveTo(7, -3.5); c.lineTo(25, -8); c.lineTo(22, -2.5); c.lineTo(27, 0.5); c.lineTo(22, 3); c.lineTo(25, 8.5); c.lineTo(7, 3.5); c.fill(); c.restore(); }
    // the only number
    const y = cy + ch * 0.47 + topLine(V, dent, 0) * k * 0.32, sq = 1 - Math.min(0.22, Math.max(-0.1, dent.d * 0.9)); c.save(); c.translate(cx, y); c.scale(1 + (1 - sq) * 0.5, sq);
    c.globalAlpha = 0.88 + 0.12 * r.live; c.fillStyle = I.cream; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const fs = V.num, face = '"Darumadrop One", "Arial Rounded MT Bold", sans-serif'; c.font = `400 ${fs}px ${face}`; c.fillText(r.text, 0, fs * 0.3); c.font = `400 ${fs * 0.34}px ${face}`; c.fillText('total spin', 0, fs * 0.76);
    c.restore();
  }
  // pride: a sunburst on the wall behind the cat, like the clocks of the time
  function burst(c, V, I, b) {
    const { cx, cy, k, u } = V, y0 = cy - 0.2 * k, n = 26; c.save(); c.beginPath(); c.rect(-V.W, -V.H, V.W * 3, V.H + V.floor - 26 * u); const m = V.moon, r = m.s / 2; c.rect(m.x - r - 1, m.y - r * 1.13, m.s + 2 + 7 * u, m.s * 1.13 + 8 * u + V.lab * 1.3); c.clip('evenodd'); c.translate(cx, y0);
    c.globalAlpha = Math.min(1, b.r) * 0.9; c.fillStyle = I.wall2; c.beginPath(); c.arc(0, 0, 0.42 * k * b.r, 0, 7); c.fill(); c.globalAlpha = 1; c.rotate(b.t * 0.035);
    for (let i = 0; i < n; i++) {
      const long = i % 2 === 0, late = 1 - 0.12 * ((i * 7) % 5) / 5, g = Math.max(0, Math.min(1.3, b.r * late)), r0 = 0.34 * k, r1 = r0 + (long ? 0.34 : 0.18) * k * g, w = (long ? 0.02 : 0.011) * k * Math.min(1, b.r); if (g < 0.02) continue;
      c.save(); c.rotate(i / n * 2 * Math.PI + 0.06); c.fillStyle = long ? I.cream : I.sleeve; c.beginPath();
      if (long) { c.moveTo(r0, -w * 0.25); c.lineTo(r1, -w); c.quadraticCurveTo(r1 + w * 0.7, 0, r1, w); c.lineTo(r0, w * 0.25); } else { c.moveTo(r0, -w * 0.4); c.lineTo(r1, -w * 0.25); c.lineTo(r1, w * 0.25); c.lineTo(r0, w * 0.4); c.closePath(); c.fill(); c.beginPath(); c.arc(r1, 0, w * 1.5, 0, 7); }
      c.closePath(); c.fill(); c.restore();
    }
    c.restore();
  }

  // ---- a hand from above. (x, y) is where it holds, open 0..1, side -1 or 1
  function hand(c, V, I, x, y, open, side, from) {
    const u = V.k / 523, S = u * 0.92; c.save();
    const dx = (from - x), dy = -(y + 60 * u), L = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx) + Math.PI / 2;
    c.translate(x, y); c.rotate(a); c.scale(S * side, S); const far = -L / S - 80;
    const ink = (fill, w) => { c.lineJoin = 'round'; c.strokeStyle = I.ink; c.lineWidth = w || 3.4; c.stroke(); c.fillStyle = fill; c.fill(); };
    // sleeve and cuff
    c.beginPath(); c.moveTo(-34, -88); c.lineTo(-54, far); c.lineTo(58, far); c.lineTo(35, -88); c.closePath(); ink(I.sleeve);
    c.fillStyle = I.sleeve2; c.beginPath(); c.moveTo(14, -88); c.lineTo(28, far); c.lineTo(57, far); c.lineTo(34, -88); c.fill();
    c.beginPath(); c.moveTo(-39, -96); c.quadraticCurveTo(0, -88, 39, -97); c.lineTo(36, -72); c.quadraticCurveTo(0, -63, -36, -71); c.closePath(); ink(I.cream);
    // palm
    c.beginPath(); c.moveTo(-24, -70); c.quadraticCurveTo(-36, -44, -35, -20); c.quadraticCurveTo(-34, 6, -6, 8); c.quadraticCurveTo(28, 8, 33, -18); c.quadraticCurveTo(35, -46, 24, -70); c.quadraticCurveTo(0, -63, -24, -70); c.closePath(); ink(I.skin);
    // fingers, curling round or let go
    for (let i = 3; i >= 0; i--) { const px = -25 + i * 16.5, sp = (i - 1.5) * 0.24 * open, len = 25 + 13 * open + (i === 1 || i === 2 ? 5 : 0); c.save(); c.translate(px, -7 + 3 * open); c.rotate(-sp); c.beginPath(); const w = 9; c.moveTo(-w, -6); c.lineTo(-w, len - w); c.arc(0, len - w, w, Math.PI, 0, true); c.lineTo(w, -6); ink(I.skin, 3); if (open < 0.5) { c.strokeStyle = I.skin2; c.lineWidth = 2.2; c.beginPath(); c.moveTo(-5, len * 0.42); c.lineTo(5, len * 0.42); c.stroke(); } c.restore(); }
    c.save(); c.translate(-26, -34); c.rotate(0.35 + open * 0.75 - 0.1); c.beginPath(); c.moveTo(-9, -12); c.lineTo(-10, 24); c.arc(0, 24, 10, Math.PI, 0, true); c.lineTo(10, -8); ink(I.skin, 3); c.restore();
    c.fillStyle = I.skin; c.beginPath(); c.ellipse(-12, -36, 15, 18, 0, 0, 7); c.fill();
    c.restore();
  }

  root.Room = { EARTH, MOON, mixInk, room, cushionBack, cushionFront, burst, hand, topLine };
})(self);
