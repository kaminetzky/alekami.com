// Turns a word or a scribble into a brightness picture that light can be moved into: strokes thick and soft, never
// pure black around them, because light can be moved but not taken away.
import { blur } from "./solver.js";

const FONT = '600 100px Jost, Futura, "Century Gothic", "Avenir Next", sans-serif';
const board = n => { const c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = g.strokeStyle = "#fff"; g.lineCap = g.lineJoin = "round"; return g; };

function light(g, n) {
  const d = g.getImageData(0, 0, n, n).data, core = new Float64Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) core[(n - 1 - j) * n + i] = d[(j * n + i) * 4 + 3] / 255;
  return soften(core, n);
}
// core: 1 where there is ink, first row nearest to the viewer
export function soften(core, n) {
  const halo = Float64Array.from(core), out = new Float32Array(n * n); blur(n, core, n / 256 * 1.1); blur(n, halo, n / 256 * 15);
  let area = 0; for (const v of core) area += v / n / n;
  // The less there is to light up, the brighter it can be; a full page of strokes gets less each.
  const gain = Math.min(7.5, 1.05 / Math.max(.05, area));
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const q = j * n + i, x = (i + .5) / n * 2 - 1, y = (j + .5) / n * 2 - 1, r = Math.min(1, Math.hypot(x, y) / 1.42);
    out[q] = (.50 - .16 * r * r) + .5 * halo[q] + gain * .62 * core[q];
  }
  return out;
}
export const blank = n => new Float32Array(n * n).fill(1);

export function word(text, n, aspect) {
  const g = board(n); g.font = FONT; const words = text.trim().split(/\s+/), W = .86, Ht = .8; let best = null;
  // Try every way of breaking it into at most four lines and keep the one with the largest letters.
  const cut = (from, lines) => {
    if (from === words.length) { const w = Math.max(...lines.map(l => g.measureText(l).width)), s = Math.min(W * aspect / w, Ht / ((lines.length - .25) * 98), .0062); if (!best || s > best.s) best = { s, lines: [...lines] }; return; }
    if (lines.length === 4) return; for (let k = from + 1; k <= words.length; k++) cut(k, [...lines, words.slice(from, k).join(" ")]);
  };
  cut(0, []); const { s, lines } = best;
  g.setTransform(n * s / aspect, 0, 0, n * s, n / 2, n / 2); g.textAlign = "center"; g.textBaseline = "alphabetic";
  const fat = Math.max(0, .052 / s - 15) ; g.lineWidth = Math.min(16, fat);
  lines.forEach((l, i) => { const y = (i - (lines.length - 1) / 2) * 98 + 33; g.fillText(l, 0, y); if (fat > .5) g.strokeText(l, 0, y); });
  return light(g, n);
}
// strokes: lists of x, y from 0 to 1, y down
export function trace(g, strokes, map, width) {
  for (const s of strokes) {
    const p = []; for (let i = 0; i < s.length; i += 2) p.push(map(s[i], s[i + 1]));
    g.lineWidth = width(s[0], s[1]); g.beginPath(); g.moveTo(p[0][0], p[0][1]); if (p.length === 1) g.lineTo(p[0][0] + .01, p[0][1]);
    for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
    if (p.length > 1) g.lineTo(p[p.length - 1][0], p[p.length - 1][1]); g.stroke();
  }
}
export const PEN = .062;
export function drawing(strokes, n, aspect) {
  const g = board(n); g.scale(1 / aspect, 1); trace(g, strokes, (x, y) => [x * n * aspect, y * n], () => PEN * n); return light(g, n);
}

// ---- links ----
const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
export const MAX = 24;
export const clean = t => [...String(t).normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "")].slice(0, MAX).join("").trimStart();
function thin(s, e) {
  const keep = [0], n = s.length / 2;
  (function go(a, b) { let m = 0, k = -1; const ax = s[2 * a], ay = s[2 * a + 1], dx = s[2 * b] - ax, dy = s[2 * b + 1] - ay, l = Math.hypot(dx, dy) || 1e-9; for (let i = a + 1; i < b; i++) { const px = s[2 * i] - ax, py = s[2 * i + 1] - ay, t = Math.max(0, Math.min(1, (px * dx + py * dy) / l / l)), d = Math.hypot(px - t * dx, py - t * dy); if (d > m) { m = d; k = i; } } if (m > e) { go(a, k); keep.push(k); go(k, b); } })(0, n - 1);
  if (n > 1) keep.push(n - 1); return keep.flatMap(i => [s[2 * i], s[2 * i + 1]]);
}
export function pack(v) {
  if (v.word) return "w=" + encodeURIComponent(v.word);
  let e = .004, t; do { t = v.strokes.map(s => thin(s, e)); e *= 1.6; } while (t.reduce((a, s) => a + s.length, 0) > 1000);
  return "d=" + t.map(s => { let o = ""; for (let i = 0; i < s.length; i += 2) { const q = Math.round(s[i] * 511) << 9 | Math.round(s[i + 1] * 511); o += ABC[q >> 12] + ABC[q >> 6 & 63] + ABC[q & 63]; } return o; }).join(".");
}
export function unpack(hash) {
  const m = /^#(w|d)=([^#]{1,4000})$/.exec(hash || ""); if (!m) return null;
  if (m[1] === "w") { let t; try { t = clean(decodeURIComponent(m[2])).trim(); } catch { return null; } return t ? { word: t } : null; }
  if (!/^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/.test(m[2])) return null;
  const strokes = []; for (const s of m[2].split(".")) { if (s.length % 3) return null; const o = []; for (let i = 0; i < s.length; i += 3) { const q = ABC.indexOf(s[i]) << 12 | ABC.indexOf(s[i + 1]) << 6 | ABC.indexOf(s[i + 2]); o.push((q >> 9) / 511, (q & 511) / 511); } strokes.push(o); }
  return strokes.length <= 200 ? { strokes } : null;
}
