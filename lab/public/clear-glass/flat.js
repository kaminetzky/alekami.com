// The picture without the glass: the same rays, landed by the processor and seen from straight above.
import { SUN, makeTracer } from "./optics.js";
export function flat({ canvas, S, get, order, onSurface }) {
  const old = canvas, c = document.createElement("canvas"); c.id = "c"; c.className = "on"; c.setAttribute("role", "img"); c.setAttribute("aria-label", "The light that a block of glass throws on a white table"); old.replaceWith(c); document.getElementById("home").style.color = "inherit";
  const paint = () => {
    const { surface: h, N: n } = get(); if (!h) return; const a = S.area, r = S.rect, t = makeTracer(S.l), M = 300, img = new Float32Array(M * M), o = [0, 0, 0, 0], du = (a.u1 - a.u0) / n, dv = (a.v1 - a.v0) / n, blurR = Math.tan(SUN / 2) * 24 / r.w * M * .7;
    let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const J = Math.min(n - 2, Math.max(1, j)), I = Math.min(n - 2, Math.max(1, i)), q = J * n + I, hu = (h[q + 1] - h[q - 1]) / 2 / du, hv = (h[q + n] - h[q - n]) / 2 / dv, uu = (h[q + 1] + h[q - 1] - 2 * h[q]) / du, vv = (h[q + n] + h[q - n] - 2 * h[q]) / dv, uv = (h[q + n + 1] + h[q - n - 1] - h[q + n - 1] - h[q - n + 1]) / 4;
      for (let k = 0; k < 10; k++) { const x = rnd() - .5 + i - I, y = rnd() - .5 + j - J; t(a.u0 + (I + .5 + x) * du, a.v0 + (J + .5 + y) * dv, h[q], hu + uu * x + uv / du * y, hv + vv * y + uv / dv * x, o); const g = Math.sqrt(rnd()) * blurR, f = rnd() * 6.2832, X = Math.round(((o[0] - r.cx) / r.w * .92 + .5) * M + g * Math.cos(f)), Y = Math.round((.5 - (o[1] - r.cy) / r.d * .92) * M + g * Math.sin(f)); if (X >= 0 && Y >= 0 && X < M && Y < M) img[Y * M + X] += o[2]; } }
    const mean = 10 * n * n / M / M / .85, b = document.createElement("canvas"); b.width = b.height = M; const g = b.getContext("2d"), d = g.createImageData(M, M);
    for (let i = 0; i < M * M; i++) { const v = img[i] / mean; for (let k = 0; k < 3; k++) d.data[4 * i + k] = 255 * Math.pow(1 - Math.exp(-1.05 * ([.16, .185, .21][k] + v * [1.02, .99, .91][k])), 1 / 2.2); d.data[4 * i + 3] = 255; } g.putImageData(d, 0, 0);
    const W = c.width = innerWidth, H = c.height = innerHeight, s = Math.min(W * .86, H * .62), x = c.getContext("2d"), w = s * Math.min(1, S.aspect), e = w / S.aspect; x.fillStyle = "#c3c2bd"; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = "high"; x.drawImage(b, W > H ? W - w - W * .1 : (W - w) / 2, W > H ? (H - e) / 2 : H * .08, w, e);
  };
  onSurface(paint); addEventListener("resize", () => setTimeout(paint, 50)); order();
}
