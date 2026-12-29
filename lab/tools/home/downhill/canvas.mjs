// A very small stand-in for a 2D canvas, so that the page's own drawing code can be run and looked at without a browser.
// Knows: paths of straight lines, fill (nonzero, evenodd), stroke, linear gradients, solid colours, globalAlpha, setTransform.
import zlib from "node:zlib"; import fs from "node:fs";
const css = s => { if (s[0] === "#") return [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)).concat(1); const v = s.match(/[\d.]+/g).map(Number); return v.length < 4 ? [...v, 1] : v; };
class Gradient { constructor(...p) { this.p = p; this.s = []; } addColorStop(t, c) { this.s.push([t, css(c)]); }
  at(x, y) { const [x0, y0, x1, y1] = this.p, dx = x1 - x0, dy = y1 - y0, t = ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy), s = this.s; let i = 0; while (i < s.length - 2 && t > s[i + 1][0]) i++; const k = Math.max(0, Math.min(1, (t - s[i][0]) / (s[i + 1][0] - s[i][0]))); return s[i][1].map((v, c) => v + (s[i + 1][1][c] - v) * k); } }
export class Canvas {
  constructor(w, h) { this.width = w; this.height = h; this.px = new Float32Array(w * h * 3); this.path = []; this.globalAlpha = 1; this.fillStyle = "#000000"; this.strokeStyle = "#000000"; this.lineWidth = 1; this.m = [1, 0, 0, 1, 0, 0]; }
  getContext() { return this; } save() {} restore() {} setTransform(...m) { this.m = m.length > 1 ? m : [1, 0, 0, 1, 0, 0]; }
  createLinearGradient(...p) { return new Gradient(...p); }
  t(x, y) { const m = this.m; return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  beginPath() { this.path = []; } moveTo(x, y) { this.path.push([this.t(x, y)]); } lineTo(x, y) { this.path.at(-1).push(this.t(x, y)); } closePath() {}
  rect(x, y, w, h) { this.path.push([this.t(x, y), this.t(x + w, y), this.t(x + w, y + h), this.t(x, y + h)]); }
  arc(x, y, r) { const q = []; for (let i = 0; i < 24; i++) q.push(this.t(x + r * Math.cos(i * Math.PI / 12), y + r * Math.sin(i * Math.PI / 12))); this.path.push(q); }
  fillRect(x, y, w, h) { this.beginPath(); this.rect(x, y, w, h); this.fill(); }
  fill(rings = this.path, style = this.fillStyle) { const odd = rings === "evenodd"; if (typeof rings === "string") rings = this.path;
    const W = this.width, H = this.height, S = 5, cov = new Float32Array(W + 2), col = typeof style === "string" ? css(style) : null; let lo = H, hi = 0; for (const r of rings) for (const p of r) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    const im = this.m;
    for (let y = Math.max(0, Math.floor(lo)); y < Math.min(H, hi); y++) { cov.fill(0); let any = false;
      for (let s = 0; s < S; s++) { const Y = y + (s + .5) / S, xs = []; for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[j], b = r[i]; if ((a[1] > Y) !== (b[1] > Y)) xs.push([a[0] + (Y - a[1]) / (b[1] - a[1]) * (b[0] - a[0]), a[1] > Y ? 1 : -1]); }
        xs.sort((a, b) => a[0] - b[0]); let n = 0; for (let i = 0; i < xs.length - 1; i++) { n += odd ? 1 : xs[i][1]; if (!(odd ? n & 1 : n)) continue; const a = Math.max(0, xs[i][0]), b = Math.min(W, xs[i + 1][0]); if (b <= a) continue; any = true; for (let x = Math.floor(a); x < b; x++) cov[x] += (Math.min(b, x + 1) - Math.max(a, x)) / S; } }
      if (!any) continue; for (let x = 0; x < W; x++) if (cov[x] > 0) { const c = col || style.at((x + .5 - im[4]) / im[0], (y + .5 - im[5]) / im[3]), k = Math.min(1, cov[x]) * c[3] * this.globalAlpha, o = (y * W + x) * 3; for (let q = 0; q < 3; q++) this.px[o + q] += (c[q] - this.px[o + q]) * k; } }
  }
  stroke() { const w = this.lineWidth * Math.abs(this.m[0]) / 2; for (const r of this.path) for (let i = 1; i < r.length; i++) { const [a, b] = [r[i - 1], r[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (b[1] - a[1]) / l * w, y = -(b[0] - a[0]) / l * w; this.fill([[[a[0] + x, a[1] + y], [b[0] + x, b[1] + y], [b[0] - x, b[1] - y], [a[0] - x, a[1] - y]]], this.strokeStyle); } }
  put(rgba, y0) { const W = this.width, h = rgba.length / 4 / W; for (let y = 0; y < h; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, o = ((y + y0) * W + x) * 3, a = rgba[i + 3] / 255; for (let k = 0; k < 3; k++) this.px[o + k] += (rgba[i + k] - this.px[o + k]) * a; } }
  save_png(file) { const w = this.width, h = this.height, raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let i = 0; i < w * 3; i++) raw[y * (w * 3 + 1) + 1 + i] = Math.max(0, Math.min(255, this.px[y * w * 3 + i] + Math.random()));
    const chunk = (type, d) => { const t = Buffer.concat([Buffer.from(type), d]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(d.length); e.writeUInt32BE(zlib.crc32(t)); return Buffer.concat([l, t, e]); }, head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
    fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw, { level: 3 })), chunk("IEND", Buffer.alloc(0))])); }
}
