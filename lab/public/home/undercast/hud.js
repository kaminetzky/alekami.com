// The head-up display, only there while somebody flies. Everything on it is conformal: the horizon lies on the horizon, five
// degrees on the ladder are five degrees outside, and the little aircraft shows where we are really going, not where the nose points.
const RAD = Math.PI / 180;

export function createHud(canvas) {
  const g = canvas.getContext("2d"); let shown = false; const clear = [1, 1];
  // F: the aircraft, L: the stage, P: canvas pixels for one of the page, name: corners of the name on the screen (page pixels)
  return function draw(F, L, P, name) {
    const a = Math.min(1, F.hands * 1.15); if (a < .02) { if (shown) { g.clearRect(0, 0, canvas.width, canvas.height); shown = false; } return; }
    const w = Math.round(L.W * P), h = Math.round(L.H * P); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    shown = true; g.setTransform(P, 0, 0, P, 0, 0); g.clearRect(0, 0, L.W, L.H); g.globalAlpha = a;
    const u = L.tall || L.low ? .8 : Math.min(1.5, Math.max(1, L.H / 900)), size = Math.round(13 * u), cx = L.W / 2, cy = L.H * (1 - L.hor), at = e => -L.focal * Math.tan((e - F.theta / RAD) * RAD);
    g.lineCap = "butt"; g.lineJoin = "round"; g.font = `${size}px B612, Verdana, sans-serif`; g.textBaseline = "middle";
    // a breath of shadow under the lines keeps them readable over bright cloud
    const ink = (path, wide = 1.4 * u) => { g.strokeStyle = "rgba(44,34,84,.2)"; g.lineWidth = wide + 2; path(); g.stroke(); g.strokeStyle = "#fff3e4"; g.lineWidth = wide; path(); g.stroke(); };
    const word = (t, x, y, side) => { g.textAlign = side; g.fillStyle = "rgba(44,34,84,.35)"; g.fillText(t, x, y + 1); g.fillStyle = "#fff3e4"; g.fillText(t, x, y); };

    // horizon and ladder, leaving out the name and the words at the foot
    g.save(); g.beginPath(); g.rect(0, 0, L.W, L.H * (1 - L.foot[1])); name.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.clip("evenodd");
    g.translate(cx, cy); g.rotate(-F.phi);
    const gap = 58 * u, arm = 62 * u, long = Math.max(L.W, L.H), y0 = at(0);
    ink(() => { g.beginPath(); g.moveTo(-long, y0); g.lineTo(-gap, y0); g.moveTo(gap, y0); g.lineTo(long, y0); });
    for (let e = -25; e <= 25; e += 5) {
      if (!e || Math.abs(e - F.theta / RAD) > 10.5) continue;
      const y = at(e), t = (e > 0 ? 6 : -6) * u; g.globalAlpha = a * Math.min(1, (10.5 - Math.abs(e - F.theta / RAD)) / 2);
      if (e < 0) g.setLineDash([8 * u, 5 * u]);
      ink(() => { g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * gap, y); g.lineTo(s * (gap + arm), y); } });
      g.setLineDash([]); ink(() => { g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * (gap + arm), y); g.lineTo(s * (gap + arm), y + t); } });
      for (const s of [-1, 1]) word(String(Math.abs(e)), s * (gap + arm + 9 * u), y, s < 0 ? "right" : "left");
    }
    g.restore(); g.globalAlpha = a;

    // where we are going
    const fy = cy - L.focal * Math.tan(F.gamma - F.theta) * Math.cos(F.phi), fx = cx - L.focal * Math.tan(F.gamma - F.theta) * Math.sin(F.phi), r = 7 * u;
    ink(() => { g.beginPath(); g.arc(fx, fy, r, 0, 7); g.moveTo(fx - r, fy); g.lineTo(fx - 2.6 * r, fy); g.moveTo(fx + r, fy); g.lineTo(fx + 2.6 * r, fy); g.moveTo(fx, fy - r); g.lineTo(fx, fy - 1.9 * r); }, 1.6 * u);

    // bank: a short scale at the top, and a pointer that stays with the sky
    const R = (L.low ? 90 : 150) * u, top = (L.low ? 14 : L.tall ? 70 : 34) * u, ty = top + R;
    ink(() => { g.beginPath(); for (const b of [-45, -30, -20, -10, 0, 10, 20, 30, 45]) { const s = Math.sin(b * RAD), c = Math.cos(b * RAD), l = (b % 30 ? 5 : 9) * u; g.moveTo(cx + s * R, ty - c * R); g.lineTo(cx + s * (R + l), ty - c * (R + l)); } }, 1.2 * u);
    const b = Math.max(-50 * RAD, Math.min(50 * RAD, -F.phi)); g.save(); g.translate(cx, ty); g.rotate(b);
    ink(() => { g.beginPath(); g.moveTo(0, -R + 3 * u); g.lineTo(-4 * u, -R + 13 * u); g.lineTo(4 * u, -R + 13 * u); g.closePath(); }, 1.2 * u); g.restore();

    // speed and height, on large screens
    if (!L.tall && !L.low && L.W >= 1000) {
      g.font = `${Math.round(21 * u)}px B612, Verdana, sans-serif`;
      // a number goes away while the name passes over it
      const free = x => name.reduce((c, [x0, y0], i) => { const [x1, y1] = name[(i + 1) % name.length]; return (y0 > cy) !== (y1 > cy) && x < x0 + (cy - y0) / (y1 - y0) * (x1 - x0) ? !c : c; }, false) ? 0 : 1;
      [L.W * .068, L.W * .932].forEach((x, i) => { clear[i] += (Math.min(free(x), free(x + (i ? -60 : 60) * u)) - clear[i]) * .15; });
      g.globalAlpha = a * clear[0]; word(String(Math.round(F.v / 66 * 118)), L.W * .068, cy, "left"); g.globalAlpha = a * clear[1]; word((Math.round((6000 + (F.z - F.home) * 3.281) / 10) * 10).toLocaleString("en-US"), L.W * .932, cy, "right");
    }
  };
}
