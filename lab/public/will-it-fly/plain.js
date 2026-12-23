// Without a graphics chip there is no wind to measure. Shows the one flow that can be written down:
// smoke round a cylinder in ideal air, still and honest.

export function plain($) {
  const c = $("ink"), g = c.getContext("2d");
  const draw = () => {
    const W = innerWidth, H = innerHeight, d = Math.min(2, devicePixelRatio || 1), R = Math.min(W, H) * 0.17;
    c.width = W * d; c.height = H * d; g.setTransform(d, 0, 0, d, W * d / 2, H * d * 0.46);
    g.fillStyle = "#0b0b0a"; g.fillRect(-W, -H, 2 * W, 2 * H);
    g.strokeStyle = "rgba(233,230,220,.75)"; g.lineWidth = 1.3;
    for (let k = -14; k <= 14; k++) {
      const p = (k + 0.5) * H / 26;              // stream function far away
      g.beginPath();
      for (let x = -W / 2; x <= W / 2; x += 3) {
        // y (1 - R^2 / r^2) = p, solved by a few steps of Newton
        let y = Math.sign(p) * Math.max(Math.abs(p), Math.sqrt(Math.max(0, R * R - x * x)) + 0.5);
        for (let i = 0; i < 12; i++) {
          const r2 = x * x + y * y, f = y * (1 - R * R / r2) - p, q = 1 - R * R / r2 + 2 * y * y * R * R / (r2 * r2);
          y -= f / q;
        }
        if (x === -W / 2) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = "#ff4f00"; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fill();
  };
  draw();
  addEventListener("resize", draw);
  $("say").textContent = "This browser gives the page no graphics chip, so there is no wind to measure. It works in a current Chrome, Safari or Firefox.";
}
