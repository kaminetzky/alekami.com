// Without WebGL2: the same airport as a still picture, drawn once with the ordinary canvas over the dusk of the style sheet.
import { project } from "./view.js";
import { C, K, WIDTH } from "./airport.js";

export function plain(canvas, compose) {
  const g = canvas.getContext("2d"), css = c => `rgb(${(c === C.lamp ? [1, .86, .66] : c).map(v => Math.round(255 * v ** .45))})`;
  function draw() {
    const W = innerWidth, H = innerHeight, r = Math.min(devicePixelRatio || 1, 2), scene = compose(W, H), c = scene.cam, p = {}, size = Math.max(.55, WIDTH * c.f / c.d * .11);
    canvas.width = W * r; canvas.height = H * r; g.scale(r, r); g.strokeStyle = "#1c2024"; g.lineWidth = WIDTH * c.f / c.d; g.beginPath();
    for (const s of scene.plan.strokes) { project(c, s.x0, s.y0, 0, p); g.moveTo(p.x, p.y); project(c, s.x1, s.y1, 0, p); g.lineTo(p.x, p.y); }
    g.stroke(); g.globalCompositeOperation = "lighter";
    for (const l of scene.lamps) {
      if (l.k >= K.flasher) continue; project(c, l.x, l.y, l.z, p); if (p.hidden) continue;
      const n = (l.ax * -l.x + l.ay * (c.y - l.y)) / Math.hypot(l.x, c.y - l.y), i = l.i * (l.o + (1 - l.o) * Math.abs(n)); if (i < .02) continue;
      g.fillStyle = css(n > 0 ? l.f : l.b);
      for (const [a, b] of [[Math.min(1, i * 1.6), 1], [Math.min(1, i) * .1, 3.4]]) { g.globalAlpha = a; g.beginPath(); g.arc(p.x, p.y, size * b, 0, 7); g.fill(); }
    }
  }
  addEventListener("resize", draw); draw(); document.documentElement.classList.add("drawn", "lit");
}
