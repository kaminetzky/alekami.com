// Without WebGL2: the same airport as a still picture, drawn once with the ordinary canvas over the dusk of the style sheet.
import { project } from "./view.js";
import { C, K } from "./airport.js";

export function plain(canvas, compose) {
  const g = canvas.getContext("2d"), css = c => `rgb(${c.map(v => Math.round(255 * v ** .45))})`, p = [];
  function draw() {
    const W = innerWidth, H = innerHeight, r = Math.min(devicePixelRatio || 1, 2), s = compose(W, H), c = s.cam, k = r * s.s, P = s.F.peak, to = (x, y, z = 0) => project(c, x, y, z, p);
    canvas.width = W * r; canvas.height = H * r; g.setTransform(k, 0, 0, k, -s.x * k, -s.y * k);
    // A band on the ground along the points of l, so that it gets flatter and thinner with the distance.
    const band = (l, half, col) => {
      const a = [], b = []; l.forEach((q, i) => { const o = l[Math.max(0, i - 1)], n = l[Math.min(l.length - 1, i + 1)], x = n[0] - o[0], y = n[1] - o[1], d = Math.hypot(x, y) || 1; for (const [m, e] of [[1, a], [-1, b]]) { const Y = Math.max(200, q[1] + m * x / d * half); to(q[0] - m * y / d * half, Y); e.push([p[0], p[1]]); } });
      g.fillStyle = col; g.beginPath(); for (const q of [...a, ...b.reverse()]) g.lineTo(q[0], q[1]); g.fill();
    };
    g.fillStyle = "#6a5488"; g.beginPath(); for (let i = -60; i <= 60; i++) { const a = i / 60 * 3; g.lineTo((P[0] + a * P[2]) * s.F.W, s.F.hy + 2 - Math.max(0, Math.min(P[1] * (Math.exp(-Math.abs(a) * 1.5) - .05) * 1.05, P[1] * .945)) * s.F.H); } g.fill();
    band(s.river, 55 * s.F.h / 457, "#d98a8c"); for (const l of s.roads) band(l, 5, "#5a5796");
    for (const l of s.plan.taxi) band(l, s.F.taxi, "#4c4a86"); for (const q of s.plan.strokes) band([[q.x0, q.y0], [q.x1, q.y1]], q.w, "#74527f");
    // The terminal and the hangars on their apron: flat areas, x from the middle of the apron, y from its near edge.
    { const a = s.apron, u = a.k, e = a.y - a.d / 2, area = (x0, x1, y0, y1, z0, z1, col) => { g.fillStyle = col; g.beginPath(); for (const [x, y, z] of [[x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]]) { to(a.x + x * u, e + y * u, z * u); g.lineTo(p[0], p[1]); } g.fill(); }, far = a.d / u;
      area(-146, 118, 0, far, 0, 0, "#8a7090"); area(-146, -42, -56, 0, 0, 0, "#6f5f8b"); area(-40, 116, -32, 0, 0, 0, "#565490");
      const house = (x0, x1, y, d, h, door, n, z0, z1) => { area(x0, x1, y, y + d, h, h, "#454277"); area(x0, x1, y, y, 0, h, "#1d1c40"); for (let i = 0, l = (x1 - x0 - 8) / n; i < n; i++) area(x0 + 4 + l * (i + .07), x0 + 4 + l * (i + .93), y, y, z0, z1, door); };
      for (const x of [-103, -73]) house(x - 12, x + 12, -21, 26, 13, "#eda34a", 1, 0, 10.5); house(-40, 116, -18, 18, 9.5, "#f3b765", 16, 2.2, 6.6); }
    g.globalCompositeOperation = "lighter";
    for (const l of s.lamps) {
      if ([K.flasher, K.reil, K.star].includes(l.k)) continue; const col = l.ax * l.x + l.ay * l.y > 0 ? l.b : l.f; if (col === C.none) continue; to(l.x, l.y, l.z); const q = Math.min(1.15, s.ref / p[2]), i = Math.min(1, .2 + l.i * q ** .7), size = (l.k === K.edge ? 1.45 : 1.1) * l.g * (.42 + .58 * q); g.fillStyle = css(col);
      for (const [a, b] of [[i, 1], [i * .13, 3.4]]) { g.globalAlpha = a; g.beginPath(); g.arc(p[0], p[1], size * b, 0, 7); g.fill(); }
    }
  }
  addEventListener("resize", draw); draw(); document.documentElement.classList.add("on", "drawn", "lit");
}
