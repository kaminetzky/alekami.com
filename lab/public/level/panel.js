// The instrument panel, painted once per size, and the one instrument that gets uncovered.
import { rng } from "./sim.js";

// Where things go, in CSS pixels, for a screen of W by H. inset: safe areas.
export function layout(W, H, inset) {
  const wide = H < 480;
  const cols = wide ? 5 : 3, rows = wide ? 1 : 2;
  const foot = (wide ? 34 : 46) + inset.b;
  let d = wide ? Math.min(92, H * 0.215) : Math.min(200, (W - 48) / 3 - 16, H * 0.135);
  const gapX = wide ? d * 0.26 : Math.max(14, d * 0.2), gapY = d * 0.13;
  const face = rows * d + (rows - 1) * gapY + (wide ? 14 : 22);
  const shield = wide ? 20 : Math.max(26, H * 0.04);
  const h = face + shield + foot;
  const bw = cols * d + (cols - 1) * gapX;
  const cx = W / 2;
  const dials = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) dials.push({ x: cx - bw / 2 + d / 2 + c * (d + gapX), y: shield + (wide ? 8 : 14) + d / 2 + r * (d + gapY), d });
  return { h, shield, face, foot, dials, ai: dials[wide ? 2 : 1], aiIndex: wide ? 2 : 1, top: H - h, wide, bw, cx };
}

function grain(ctx, W, H, seed, n, a, tilt) {
  const r = rng(seed);
  ctx.save();
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = r() * H, l = 30 + r() * 160;
    ctx.globalAlpha = a * (0.3 + r() * 0.7);
    ctx.strokeStyle = r() > 0.5 ? "#fff" : "#1f2a30";
    ctx.lineWidth = 5 + r() * 22; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + l, y + (r() - 0.5) * tilt); ctx.stroke();
  }
  ctx.restore();
}

// Fine tooth for painted metal, one small tile laid over a shape.
let toothTile;
function toothy(c, x, y, w, h, a) {
  if (!toothTile) {
    const n = 192, t = (toothTile = document.createElement("canvas")); t.width = t.height = n;
    const q = t.getContext("2d"), im = q.createImageData(n, n), r = rng(77), v = Float32Array.from({ length: n * n }, () => r());
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const at = (p, s) => v[((j + s + n) % n) * n + ((i + p + n) % n)];
      // A blurred field, lit from the upper left, gives the small dimples of hammered paint.
      const f = (p, s) => (at(p, s) * 2 + at(p + 1, s) + at(p - 1, s) + at(p, s + 1) + at(p, s - 1)) / 6;
      const e = f(-1, -1) - f(1, 1), k = (j * n + i) * 4, o = e > 0 ? 255 : 12;
      im.data[k] = im.data[k + 1] = im.data[k + 2] = o; im.data[k + 3] = Math.min(255, Math.abs(e) * 520);
    }
    q.putImageData(im, 0, 0);
  }
  c.save(); c.globalAlpha = a; c.fillStyle = c.createPattern(toothTile, "repeat"); c.translate(x, y); c.scale(0.5, 0.5); c.fillRect(0, 0, w * 2, h * 2); c.restore();
}
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

export function paintPanel(cv, W, L, dpr) {
  const over = Math.round(L.wide ? 34 : Math.min(Math.max(92, W * 0.05), L.h * 0.3, W * 0.17)); // the nose of the airplane rises above the panel
  const H = L.h + over;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  cv.style.height = H + "px";
  const c = cv.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, W, H);

  // Nose: a white cowling seen from behind, lit from the left.
  const nw = Math.min(W * 0.36, L.wide ? 210 : Math.max(330, W * 0.2)), ny = over + L.shield;
  const cowl = () => {
    c.beginPath();
    c.moveTo(W / 2 - nw * 1.12, ny + 10);
    c.bezierCurveTo(W / 2 - nw * 0.96, over * 0.42, W / 2 - nw * 0.62, 5, W / 2, 4);
    c.bezierCurveTo(W / 2 + nw * 0.62, 5, W / 2 + nw * 0.96, over * 0.42, W / 2 + nw * 1.12, ny + 10);
    c.closePath();
  };
  cowl();
  let g = c.createLinearGradient(W / 2 - nw, 0, W / 2 + nw, 0);
  g.addColorStop(0, "#c9d1d3"); g.addColorStop(0.22, "#f3f1e8"); g.addColorStop(0.5, "#e6e7e1"); g.addColorStop(0.8, "#bdc7cb"); g.addColorStop(1, "#a3b0b6");
  c.fillStyle = g; c.fill();
  c.save(); cowl(); c.clip();
  g = c.createLinearGradient(0, 0, 0, ny);
  g.addColorStop(0, "rgba(255,255,255,0.35)"); g.addColorStop(0.35, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(60,76,86,0.34)");
  c.fillStyle = g; c.fillRect(0, 0, W, ny + 12);
  // The far edge turns away and picks up the sky; the flanks pick up the fields.
  g = c.createRadialGradient(W / 2 - nw * 0.42, over * 0.5, 0, W / 2 - nw * 0.42, over * 0.5, nw * 0.5);
  g.addColorStop(0, "rgba(255,252,240,0.75)"); g.addColorStop(1, "rgba(255,252,240,0)"); c.fillStyle = g; c.fillRect(0, 0, W, ny + 12);
  for (const s of [-1, 1]) { g = c.createLinearGradient(W / 2 + s * nw * 1.08, 0, W / 2 + s * nw * 0.72, 0); g.addColorStop(0, "rgba(116,126,96,0.62)"); g.addColorStop(1, "rgba(116,126,96,0)"); c.fillStyle = g; c.fillRect(0, 0, W, ny + 12); }
  // Matt paint in front of the pilot, so that the nose does not dazzle.
  const mat = () => { c.beginPath(); c.moveTo(W / 2 - nw * 0.47, ny + 12); c.quadraticCurveTo(W / 2 - nw * 0.42, over * 0.5, W / 2 - nw * 0.29, -2); c.lineTo(W / 2 + nw * 0.29, -2); c.quadraticCurveTo(W / 2 + nw * 0.42, over * 0.5, W / 2 + nw * 0.47, ny + 12); c.closePath(); };
  mat(); g = c.createLinearGradient(0, 0, 0, ny); g.addColorStop(0, "#8b9aa1"); g.addColorStop(0.16, "#6f7f88"); g.addColorStop(1, "#4b5a64"); c.fillStyle = g; c.fill();
  c.save(); mat(); c.clip(); g = c.createLinearGradient(W / 2 - nw * 0.4, 0, W / 2 + nw * 0.4, 0); g.addColorStop(0, "rgba(255,246,224,0.20)"); g.addColorStop(0.5, "rgba(255,246,224,0.04)"); g.addColorStop(1, "rgba(20,30,38,0.18)"); c.fillStyle = g; c.fillRect(0, 0, W, ny + 12); toothy(c, 0, 0, W, ny + 12, 0.07); c.restore();
  mat(); c.strokeStyle = "#2c5a7d"; c.lineWidth = Math.max(2, nw * 0.011); c.stroke();
  // Door over the oil filler.
  if (!L.wide) { const w = nw * 0.17, h = (ny - over * 0.62) * 0.5, x = W / 2 + nw * 0.62, y = over * 0.72; c.save(); c.transform(1, 0.10, 0.16, 1, 0, -x * 0.10); c.translate(-y * 0.16, 0); roundRect(c, x, y, w, h, 3); c.strokeStyle = "rgba(60,76,86,0.55)"; c.lineWidth = 1; c.stroke(); roundRect(c, x + 1, y + 1, w, h, 3); c.strokeStyle = "rgba(255,255,255,0.4)"; c.stroke(); c.fillStyle = "rgba(60,76,86,0.6)"; c.beginPath(); c.arc(x + w * 0.5, y + h * 0.78, 1.8, 0, 7); c.fill(); c.restore(); }
  grain(c, W, ny, 4, 50, 0.025, 30);
  // The light that runs along the far edge.
  cowl(); c.strokeStyle = "rgba(255,253,244,0.75)"; c.lineWidth = 2.5; c.stroke();
  // Centre seam, two hinge lines, fasteners.
  c.strokeStyle = "rgba(70,86,96,0.45)"; c.lineWidth = 1;
  c.beginPath(); c.moveTo(W / 2, 4); c.lineTo(W / 2, ny); c.stroke();
  c.strokeStyle = "rgba(70,86,96,0.28)";
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(W / 2 + s * nw * 0.5, 14); c.quadraticCurveTo(W / 2 + s * nw * 0.62, over * 0.6, W / 2 + s * nw * 0.7, ny); c.stroke();
    c.fillStyle = "rgba(70,86,96,0.5)";
    for (let i = 0; i < 4; i++) { const t = 0.2 + i * 0.22; const fx = W / 2 + s * nw * (0.545 + t * 0.12), fy = 14 + t * (ny - 14); c.fillStyle = "rgba(70,86,96,0.55)"; c.beginPath(); c.arc(fx, fy, 1.9, 0, 7); c.fill(); c.fillStyle = "rgba(255,255,255,0.7)"; c.beginPath(); c.arc(fx - 0.4, fy - 0.5, 1, 0, 7); c.fill(); }
  }
  c.restore();

  // Glareshield.
  const arch = L.wide ? 8 : 16;
  const shieldTop = () => { c.beginPath(); c.moveTo(-2, H + 2); c.lineTo(-2, over + arch); c.quadraticCurveTo(W / 2, over - arch, W + 2, over + arch); c.lineTo(W + 2, H + 2); c.closePath(); };
  c.save(); shieldTop(); c.clip();
  g = c.createLinearGradient(0, over - arch, 0, over + L.shield + 12);
  g.addColorStop(0, "#66757e"); g.addColorStop(0.16, "#4e5d67"); g.addColorStop(1, "#38454e");
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  grain(c, W, over + L.shield, 9, 130, 0.02, 14);
  toothy(c, 0, 0, W, over + L.shield + 14, 0.15);
  // A stitched seam, as on any padded cover.
  const sy = L.wide ? 6 : 9;
  c.lineCap = "round"; c.setLineDash([5, 4.5]);
  for (const [o, col] of [[1, "rgba(16,24,30,0.5)"], [0, "rgba(206,216,219,0.5)"]]) { c.strokeStyle = col; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-2, over + arch + sy + o); c.quadraticCurveTo(W / 2, over - arch + sy + o, W + 2, over + arch + sy + o); c.stroke(); }
  c.setLineDash([]);
  c.restore();
  c.save(); shieldTop(); c.strokeStyle = "rgba(226,234,236,0.55)"; c.lineWidth = 1.5; c.stroke(); c.restore();

  // Face.
  const fy = over + L.shield;
  c.save();
  c.beginPath(); c.moveTo(0, H); c.lineTo(0, fy + arch * 0.6); c.quadraticCurveTo(W / 2, fy - arch * 0.6, W, fy + arch * 0.6); c.lineTo(W, H); c.closePath(); c.clip();
  g = c.createLinearGradient(0, fy, 0, H);
  g.addColorStop(0, "#74848c"); g.addColorStop(0.12, "#93a1a6"); g.addColorStop(0.7, "#879699"); g.addColorStop(1, "#738288");
  c.fillStyle = g; c.fillRect(0, fy - 20, W, H);
  grain(c, W, H, 21, Math.round(W * 0.35), 0.016, 60);
  toothy(c, 0, fy - 10, W, H, 0.095);
  // Daylight from the left window falls across it.
  g = c.createLinearGradient(0, fy, W * 0.62, H + L.h * 0.4);
  g.addColorStop(0, "rgba(255,244,216,0.20)"); g.addColorStop(0.45, "rgba(255,244,216,0.06)"); g.addColorStop(0.75, "rgba(255,244,216,0)"); c.fillStyle = g; c.fillRect(0, fy - 20, W, H);
  g = c.createLinearGradient(W * 0.6, 0, W, 0); g.addColorStop(0, "rgba(24,36,44,0)"); g.addColorStop(1, "rgba(24,36,44,0.20)"); c.fillStyle = g; c.fillRect(0, fy - 20, W, H);
  // Shadow that the shield throws.
  g = c.createLinearGradient(0, fy - 6, 0, fy + 26);
  g.addColorStop(0, "rgba(28,38,44,0.62)"); g.addColorStop(1, "rgba(28,38,44,0)");
  c.fillStyle = g; c.fillRect(0, fy - 20, W, 60);
  // Panel joints and screws on the wide screens.
  const edge = L.bw / 2 + Math.max(24, L.dials[0].d * 0.28);
  const y0 = fy + 8, y1 = over + L.h - L.foot + 6;
  for (const s of [-1, 1]) {
    const x = Math.round(L.cx + s * edge) + 0.5;
    if (x > 14 && x < W - 14) {
      c.fillStyle = "rgba(34,45,52,0.42)"; c.fillRect(x, fy, 1, H); c.fillStyle = "rgba(255,255,255,0.22)"; c.fillRect(x + 1, fy, 1, H);
      for (const y of [y0 + 22, y1 - 8]) screw(c, x + s * 14, y, 4, y * x);
    }
  }
  c.restore();
  if (!L.wide) sides(c, W, L, over, edge);

  // Holes and what covers them.
  L.dials.forEach((q, i) => {
    const y = q.y + over, r = q.d / 2;
    bezel(c, q.x, y, r);
    c.beginPath(); c.arc(q.x, y, r * 0.86, 0, 7); c.fillStyle = "#1d2529"; c.fill();
    if (i !== L.aiIndex) cover(c, q.x, y, r, i);
  });
  return over;
}

// Left of the flight instruments: two engine gauges, covered too, since the tachometer would give
// the speed away. Right: a compass card, throttle and mixture.
function sides(c, W, L, over, edge) {
  const d = L.dials[0].d, room = W / 2 - edge;
  if (room < d * 1.25) return;
  const y0 = L.dials[0].y + over, y1 = L.dials[3].y + over, x = L.cx - edge - d * 0.68, r = d * 0.34;
  [y0 + d * 0.02, y1 - d * 0.1].forEach((y, i) => { bezel(c, x, y, r); c.beginPath(); c.arc(x, y, r * 0.86, 0, 7); c.fillStyle = "#1d2529"; c.fill(); cover(c, x, y, r, 11 + i); });
  const X = L.cx + edge + d * 0.95;
  const F = (s) => (c.font = s + "px B612, Verdana, sans-serif");
  // Compass card
  const w = d * 1.18, h = d * 0.66, cx = X - w / 2, cy = y0 - h / 2;
  c.fillStyle = "rgba(20,28,33,0.25)"; c.fillRect(cx + 1, cy + 2, w, h);
  c.fillStyle = "#dfe2dc"; c.fillRect(cx, cy, w, h);
  c.fillStyle = "#3a454c"; c.textAlign = "center"; c.textBaseline = "middle"; F(Math.max(8, d * 0.085));
  const rows = [["for", "N", "E", "S", "W"], ["steer", "001", "088", "181", "272"]];
  rows.forEach((q, j) => q.forEach((t, i) => c.fillText(t, cx + w * (0.14 + i * 0.185), cy + h * (0.34 + j * 0.36))));
  c.fillStyle = "rgba(58,69,76,0.35)"; c.fillRect(cx + w * 0.05, cy + h * 0.51, w * 0.9, 1);
  outer(c, W, L, over, x - r - d * 0.3, cx + w + d * 0.3, y0, y1, d);
  // Push and pull knobs
  [["#2b3338", "#4a565d", "throttle"], ["#8e3a31", "#b8594c", "mixture"]].forEach(([a, b, t], i) => {
    const kx = X + (i ? 1 : -1) * d * 0.33, ky = y1 - d * 0.14, k = d * (i ? 0.13 : 0.155);
    c.beginPath(); c.arc(kx, ky, k * 1.45, 0, 7); c.fillStyle = "#64737a"; c.fill(); c.beginPath(); c.arc(kx, ky - 0.7, k * 1.36, 0, 7); c.fillStyle = "#a4b0b4"; c.fill();
    c.save(); c.shadowColor = "rgba(15,22,27,0.6)"; c.shadowBlur = d * 0.12; c.shadowOffsetY = d * 0.08; c.beginPath(); c.arc(kx, ky, k, 0, 7); c.fillStyle = a; c.fill(); c.restore();
    c.beginPath(); c.arc(kx - k * 0.12, ky - k * 0.18, k * 0.72, 0, 7); c.fillStyle = b; c.fill();
    c.beginPath(); c.arc(kx, ky, k * 0.62, 0, 7); c.fillStyle = a; c.fill();
    c.fillStyle = "#26323a"; F(Math.max(9, d * 0.09)); c.fillText(t, kx, ky + d * 0.36);
  });
}

// The outer parts, where there is room: key and switches on the left, a door for maps on the right.
function outer(c, W, L, over, xl, xr, y0, y1, d) {
  const m = Math.max(24, W * 0.034), F = (s) => (c.font = s + "px B612, Verdana, sans-serif"), ink = "#26323a", small = Math.max(9, d * 0.082);
  c.textAlign = "center"; c.textBaseline = "middle";
  let w = Math.min(xl - m, d * 2.3);
  if (w > d * 1.5) {
    const x0 = Math.min(xl - w, (m + xl - w) / 2 + d * 0.1), kx = x0 + d * 0.5, ky = y0 + d * 0.04, k = d * 0.2;
    // Ignition: off, right, left, both, start, clockwise.
    c.beginPath(); c.arc(kx, ky + 1, k * 1.2, 0, 7); c.fillStyle = "rgba(20,28,33,0.4)"; c.fill();
    let g = c.createLinearGradient(kx - k, ky - k, kx + k, ky + k); g.addColorStop(0, "#d5dcdd"); g.addColorStop(1, "#7f8d93");
    c.beginPath(); c.arc(kx, ky, k * 1.14, 0, 7); c.fillStyle = g; c.fill(); c.beginPath(); c.arc(kx, ky, k * 0.82, 0, 7); c.fillStyle = "#97a4a9"; c.fill();
    c.fillStyle = ink; F(small);
    ["off", "R", "L", "both", "start"].forEach((t, i) => { const a = (-60 + i * 40) / 57.3; c.fillText(t, kx + Math.sin(a) * k * (1.75 + (t.length > 2 ? 0.25 : 0)), ky - Math.cos(a) * k * 1.62); });
    c.save(); c.translate(kx, ky); c.rotate(60 / 57.3); c.shadowColor = "rgba(15,22,27,0.55)"; c.shadowBlur = d * 0.05; c.shadowOffsetY = d * 0.05;
    roundRect(c, -k * 0.17, -k * 0.95, k * 0.34, k * 1.6, k * 0.12); g = c.createLinearGradient(-k * 0.17, 0, k * 0.17, 0); g.addColorStop(0, "#e9e6da"); g.addColorStop(1, "#a59f8b"); c.fillStyle = g; c.fill(); c.restore();
    // Master switch
    toggle(c, x0 + w - d * 0.55, ky, d * 0.13, "#8e3a31", true); c.fillStyle = ink; F(small); c.fillText("master", x0 + w - d * 0.55, ky + d * 0.36);
    // Lights and heat
    ["beacon", "nav", "landing", "pitot heat"].forEach((t, i) => { const X = x0 + w * (0.115 + i * 0.257); toggle(c, X, y1 - d * 0.12, d * 0.1, "#2b3338", i < 2); c.fillStyle = ink; F(small); c.fillText(t, X, y1 + d * 0.18); });
  }
  w = Math.min(W - m - xr, d * 2.5);
  if (w > d * 1.2) {
    const x = xr + (W - m - xr - w) / 2, y = y0 - d * 0.42, h = y1 + d * 0.42 - y;
    roundRect(c, x, y, w, h, 7); c.strokeStyle = "rgba(24,34,41,0.6)"; c.lineWidth = 2; c.stroke();
    roundRect(c, x + 1.5, y + 1.5, w - 1, h - 1, 6); c.strokeStyle = "rgba(255,255,255,0.25)"; c.lineWidth = 1; c.stroke();
    let g = c.createLinearGradient(x, y, x, y + h); g.addColorStop(0, "rgba(255,255,255,0.10)"); g.addColorStop(1, "rgba(18,28,35,0.10)"); roundRect(c, x + 2, y + 2, w - 4, h - 4, 6); c.fillStyle = g; c.fill();
    // Hinge along the bottom, latch at the top.
    c.fillStyle = "rgba(28,40,48,0.35)"; for (let i = 0; i < 9; i++) c.fillRect(x + w * (0.08 + i * 0.0945), y + h - 5, w * 0.08, 3);
    const lx = x + w / 2, ly = y + d * 0.24, r = d * 0.085;
    c.beginPath(); c.arc(lx, ly + 1.5, r * 1.25, 0, 7); c.fillStyle = "rgba(20,28,33,0.4)"; c.fill(); g = c.createLinearGradient(lx - r, ly - r, lx + r, ly + r); g.addColorStop(0, "#dfe4e4"); g.addColorStop(1, "#7c8a90");
    c.beginPath(); c.arc(lx, ly, r * 1.2, 0, 7); c.fillStyle = g; c.fill(); c.fillStyle = "#3a464d"; c.fillRect(lx - r * 0.12, ly - r * 0.6, r * 0.24, r * 1.2);
    // The placard every such airplane carries in some form.
    const pw = Math.min(w * 0.84, d * 1.5), ph = d * 0.36, py = y + h * 0.66;
    c.fillStyle = "rgba(255,255,255,0.22)"; c.fillRect(lx - pw / 2, py + 1, pw, ph); c.fillStyle = "#2f3b43"; c.fillRect(lx - pw / 2, py, pw, ph);
    c.fillStyle = "#e4e9e9"; F(Math.min(small, pw / 13.5)); c.fillText("For flight by day and night", lx, py + ph * 0.33); c.fillText("in visual conditions only", lx, py + ph * 0.7);
  }
}
function toggle(c, x, y, r, col, up) {
  c.beginPath(); c.arc(x, y + 1, r * 1.12, 0, 7); c.fillStyle = "rgba(20,28,33,0.45)"; c.fill();
  let g = c.createLinearGradient(x - r, y - r, x + r, y + r); g.addColorStop(0, "#d3dada"); g.addColorStop(1, "#74828a");
  c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + Math.cos(i * 1.0472) * r * 1.05, y + Math.sin(i * 1.0472) * r * 1.05); c.closePath(); c.fillStyle = g; c.fill();
  const e = y + (up ? -1.5 : 1.5) * r; c.save(); c.lineCap = "round"; c.shadowColor = "rgba(15,22,27,0.5)"; c.shadowBlur = r * 0.6; c.shadowOffsetY = r * 0.5;
  c.strokeStyle = col; c.lineWidth = r * 0.78; c.beginPath(); c.moveTo(x, y); c.lineTo(x, e); c.stroke(); c.restore();
  c.beginPath(); c.arc(x - r * 0.1, e - r * 0.12, r * 0.18, 0, 7); c.fillStyle = "rgba(255,255,255,0.45)"; c.fill();
}

function screw(c, x, y, r, s) {
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = "#6b797f"; c.fill();
  c.beginPath(); c.arc(x - 0.4, y - 0.6, r * 0.8, 0, 7); c.fillStyle = "#a9b5b8"; c.fill();
  c.save(); c.translate(x, y); c.rotate(s % 3); c.fillStyle = "#56646b"; c.fillRect(-r * 0.75, -0.6, r * 1.5, 1.2); c.restore();
}

function bezel(c, x, y, r) {
  c.save();
  c.shadowColor = "rgba(20,28,33,0.45)"; c.shadowBlur = r * 0.14; c.shadowOffsetY = r * 0.05 * (c.getTransform().a || 1);
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = "#3a474f"; c.fill();
  c.restore();
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, "#5d6b74"); g.addColorStop(0.5, "#3b4850"); g.addColorStop(1, "#2b363d");
  c.beginPath(); c.arc(x, y, r * 0.985, 0, 7); c.fillStyle = g; c.fill();
  for (let k = 0; k < 4; k++) screw(c, x + Math.cos(0.785 + k * 1.571) * r * 0.925, y + Math.sin(0.785 + k * 1.571) * r * 0.925, Math.max(1.5, r * 0.042), k + x);
}

// A disc of paper, cut by hand and taped over the glass.
export function cover(c, x, y, r, i) {
  const q = rng(i * 97 + 13);
  c.save(); c.translate(x + (q() - 0.5) * r * 0.05, y + (q() - 0.5) * r * 0.05); c.rotate((q() - 0.5) * 0.5);
  const path = () => {
    c.beginPath();
    for (let k = 0; k <= 40; k++) {
      const a = (k / 40) * 6.28318, rr = r * (0.865 + 0.012 * Math.sin(a * 3 + i * 2) + 0.008 * Math.sin(a * 8 + i) + (k % 40 ? 0 : 0));
      c[k ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr);
    }
    c.closePath();
  };
  c.save(); c.shadowColor = "rgba(15,22,27,0.55)"; c.shadowBlur = r * 0.12; c.shadowOffsetY = r * 0.07;
  path(); c.fillStyle = "#d3d8d6"; c.fill(); c.restore();
  const g = c.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, "#e6e9e5"); g.addColorStop(0.55, "#d3d9d7"); g.addColorStop(1, "#bcc6c6");
  path(); c.fillStyle = g; c.fill();
  c.save(); path(); c.clip();
  // One soft crease.
  c.rotate(q() * 3); c.fillStyle = "rgba(255,255,255,0.22)"; c.fillRect(-r, r * 0.1, 2 * r, r); c.fillStyle = "rgba(80,96,104,0.14)"; c.fillRect(-r, r * 0.1, 2 * r, 1.2);
  c.restore();
  // Tape.
  for (const s of [-1, 1]) {
    c.save(); c.rotate((q() - 0.5) * 0.25); c.translate(0, s * r * 0.84);
    const w = r * (0.42 + q() * 0.1), h = r * 0.24;
    c.fillStyle = "rgba(20,28,33,0.18)"; c.fillRect(-w / 2 + 0.5, -h / 2 + 1.5, w, h);
    c.fillStyle = "#c2b893"; c.globalAlpha = 0.93; c.fillRect(-w / 2, -h / 2, w, h);
    c.globalAlpha = 0.35; c.fillStyle = "#e4ddc0"; c.fillRect(-w / 2, -h / 2, w, h * 0.42);
    c.restore();
  }
  c.restore();
}

// Attitude indicator. Blue over brown. The card and its pointer stay with the horizon, the
// bank scale and the small airplane stay with the airplane.
export function drawAttitude(cv, d, dpr, bank, pitch) {
  const S = Math.round(d * dpr);
  if (cv.width !== S) { cv.width = cv.height = S; cv.style.width = cv.style.height = d + "px"; }
  const c = cv.getContext("2d");
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.clearRect(0, 0, d, d);
  const R = d * 0.43, k = R / 26, deg = 180 / Math.PI; // 26 degrees of pitch from the centre to the rim
  c.save(); c.translate(d / 2, d / 2);
  c.beginPath(); c.arc(0, 0, R, 0, 7); c.clip();
  const p = Math.max(-38, Math.min(38, pitch * deg));
  // Outer ring of the card: sky and ground halves, bank only.
  c.save(); c.rotate(-bank);
  c.fillStyle = "#4f86b4"; c.fillRect(-R, -R, 2 * R, R); c.fillStyle = "#80603f"; c.fillRect(-R, 0, 2 * R, R);
  // Inner card: bank and pitch.
  c.save(); c.beginPath(); c.arc(0, 0, R * 0.76, 0, 7); c.clip();
  c.translate(0, p * k);
  c.fillStyle = "#6ba3cd"; c.fillRect(-2 * R, -4 * R, 4 * R, 4 * R); c.fillStyle = "#95714b"; c.fillRect(-2 * R, 0, 4 * R, 4 * R);
  c.fillStyle = "#fbfaf4"; c.fillRect(-2 * R, -0.9, 4 * R, 1.8);
  c.fillStyle = "rgba(251,250,244,0.92)"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `${Math.max(6.5, R * 0.13)}px B612, Verdana, sans-serif`;
  for (const a of [5, 10, 15, 20, 30]) for (const s of [-1, 1]) {
    const w = a % 10 ? R * 0.16 : R * 0.33, y = -s * a * k;
    c.fillRect(-w / 2, y - 0.5, w, 1);
    if (a === 10 || a === 20) { c.fillText(a, -w / 2 - R * 0.13, y + 0.5); c.fillText(a, w / 2 + R * 0.13, y + 0.5); }
  }
  c.restore();
  // Pointer, fixed to the card: it always points at the sky.
  c.fillStyle = "#fbfaf4"; c.beginPath(); c.moveTo(0, -R * 0.83); c.lineTo(-R * 0.075, -R * 0.67); c.lineTo(R * 0.075, -R * 0.67); c.closePath(); c.fill();
  c.restore();
  // Bank scale on the case: 10, 20, 30, 60, 90.
  c.strokeStyle = "#fbfaf4";
  for (const a of [10, 20, 30, 60, 90]) for (const s of [-1, 1]) {
    c.save(); c.rotate((s * a) / deg); c.lineWidth = a >= 30 ? 1.8 : 1.1;
    c.beginPath(); c.moveTo(0, -R * 0.985); c.lineTo(0, -R * (a >= 30 ? 0.83 : 0.88)); c.stroke(); c.restore();
  }
  c.fillStyle = "#fbfaf4"; c.beginPath(); c.moveTo(0, -R * 0.85); c.lineTo(-R * 0.07, -R); c.lineTo(R * 0.07, -R); c.closePath(); c.fill();
  // The small airplane.
  c.lineCap = "round"; c.lineJoin = "round";
  for (const [col, w] of [["rgba(30,30,26,0.75)", R * 0.115], ["#f2b63c", R * 0.07]]) {
    c.strokeStyle = col; c.lineWidth = w;
    c.beginPath(); c.moveTo(-R * 0.58, 0); c.lineTo(-R * 0.24, 0); c.lineTo(-R * 0.12, R * 0.11); c.moveTo(R * 0.58, 0); c.lineTo(R * 0.24, 0); c.lineTo(R * 0.12, R * 0.11); c.stroke();
    c.beginPath(); c.arc(0, 0, w * 0.55, 0, 7); c.fillStyle = col; c.fill();
  }
  // Glass and the shade of the rim.
  let g = c.createRadialGradient(0, R * 0.1, R * 0.72, 0, 0, R);
  g.addColorStop(0, "rgba(15,20,24,0)"); g.addColorStop(1, "rgba(15,20,24,0.45)"); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R);
  g = c.createLinearGradient(-R, -R, R * 0.4, R * 0.6); g.addColorStop(0, "rgba(255,255,255,0.20)"); g.addColorStop(0.42, "rgba(255,255,255,0.05)"); g.addColorStop(0.43, "rgba(255,255,255,0)");
  c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R);
  c.restore();
}
