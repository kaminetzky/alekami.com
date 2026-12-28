// The head-up display, only there while somebody flies: horizon, pitch ladder, flight path marker, and on large screens two numbers.
// Everything on it is conformal: the line lies on the edge of the sea of cloud at every bank angle, five degrees on the ladder are
// five degrees outside, and the little aircraft shows where we are really going, not where the nose points.
const RAD = Math.PI / 180, EARTH = 7323000, NEAR = 7.5;    // metres, with the bending of light in it as in the shaders; degrees of ladder round the nose

export function createHud(canvas) {
  const g = canvas.getContext("2d"); let shown = false; const clear = [1, 1];
  // F: the aircraft, L: the stage, P: canvas pixels for one of the page, R: the frame of the name
  return function draw(F, L, P, R) {
    const a = Math.min(1, F.hands * 1.15); if (a < .02) { if (shown) { g.clearRect(0, 0, canvas.width, canvas.height); shown = false; } return; }
    const w = Math.round(L.W * P), h = Math.round(L.H * P); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    shown = true; g.setTransform(P, 0, 0, P, 0, 0); g.clearRect(0, 0, L.W, L.H); g.globalAlpha = a;
    const small = L.tall || L.low, u = small ? .8 : Math.min(1.5, Math.max(1, L.H / 900)), size = Math.round(13 * u), cx = L.W / 2, cy = L.H * (1 - L.hor), nose = F.theta / RAD, at = e => -L.focal * Math.tan((e - nose) * RAD);
    const name = d => R.corners(d).map(([x, y]) => [cx + x, cy - y]);
    g.lineCap = "butt"; g.lineJoin = "round"; g.font = `${size}px B612, Verdana, sans-serif`; g.textBaseline = "middle";
    // a breath of shadow under the lines keeps them readable over bright cloud
    const ink = (path, wide = 1.4 * u) => { g.strokeStyle = "rgba(44,34,84,.2)"; g.lineWidth = wide + 2; path(); g.stroke(); g.strokeStyle = "#fff3e4"; g.lineWidth = wide; path(); g.stroke(); };
    const word = (t, x, y, side) => { g.textAlign = side; g.fillStyle = "rgba(44,34,84,.35)"; g.fillText(t, x, y + 1); g.fillStyle = "#fff3e4"; g.fillText(t, x, y); };

    // horizon and ladder, leaving out the name. The cloud ends a little under the true horizon, because the Earth is round.
    g.save(); g.beginPath(); g.rect(0, 0, L.W, L.H); name(small ? 10 : 22).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.clip("evenodd");
    g.translate(cx, cy); g.rotate(-F.phi);
    const gap = 58 * u, arm = 62 * u, long = Math.hypot(L.W, L.H), y0 = at(-Math.sqrt(2 * Math.max(0, F.z) / EARTH) / RAD);
    ink(() => { g.beginPath(); g.moveTo(-long, y0); g.lineTo(-gap, y0); g.moveTo(gap, y0); g.lineTo(long, y0); });
    for (let e = -25; e <= 25; e += 5) {
      if (!e || Math.abs(e - nose) > NEAR) continue;
      const y = at(e), t = (e > 0 ? 6 : -6) * u; g.globalAlpha = a * Math.min(1, (NEAR - Math.abs(e - nose)) / 2);
      if (e < 0) g.setLineDash([8 * u, 5 * u]);
      ink(() => { g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * gap, y); g.lineTo(s * (gap + arm), y); } });
      g.setLineDash([]); ink(() => { g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * (gap + arm), y); g.lineTo(s * (gap + arm), y + t); } });
      for (const s of [-1, 1]) word(String(Math.abs(e)), s * (gap + arm + 9 * u), y, s < 0 ? "right" : "left");
    }
    g.restore();

    // where we are going
    g.globalAlpha = a;
    const fy = cy - L.focal * Math.tan(F.gamma - F.theta) * Math.cos(F.phi), fx = cx - L.focal * Math.tan(F.gamma - F.theta) * Math.sin(F.phi), r = 7 * u;
    ink(() => { g.beginPath(); g.arc(fx, fy, r, 0, 7); g.moveTo(fx - r, fy); g.lineTo(fx - 2.6 * r, fy); g.moveTo(fx + r, fy); g.lineTo(fx + 2.6 * r, fy); g.moveTo(fx, fy - r); g.lineTo(fx, fy - 1.9 * r); }, 1.6 * u);

    // speed and height, on large screens, under the edges of the name; a number is gone before a letter comes near it
    if (!small && L.W >= 1000) {
      g.font = `${Math.round(21 * u)}px B612, Verdana, sans-serif`;
      const box = name(84 * u), x0 = L.W * .095, x1 = L.W * .905, inside = x => box.reduce((c, [ax, ay], i) => { const [bx, by] = box[(i + 1) % 4]; return (ay > cy) !== (by > cy) && x < ax + (cy - ay) / (by - ay) * (bx - ax) ? !c : c; }, false);
      [x0, x1].forEach((x, i) => { clear[i] += ((inside(x) || inside(x + (i ? -70 : 70) * u) ? 0 : 1) - clear[i]) * .15; });
      g.globalAlpha = a * clear[0]; word(String(Math.round(F.v / 66 * 118)), x0, cy, "left"); g.globalAlpha = a * clear[1]; word((Math.round((6000 + (F.z - F.home) * 3.281) / 10) * 10).toLocaleString("en-US"), x1, cy, "right");
    }
    // nothing of it touches the words at the foot: it fades out before
    const y1 = L.H * (1 - L.foot[1]) - (small ? 30 : 0), fade = g.createLinearGradient(0, y1 - 60, 0, y1); fade.addColorStop(0, "rgba(0,0,0,0)"); fade.addColorStop(1, "#000");
    g.globalAlpha = 1; g.globalCompositeOperation = "destination-out"; g.fillStyle = fade; g.fillRect(0, y1 - 60, L.W, L.H); g.globalCompositeOperation = "source-over";
  };
}
