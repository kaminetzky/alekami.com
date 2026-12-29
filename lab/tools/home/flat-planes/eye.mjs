// The page's own drawing code as a picture without a browser: the same solids, the same inks, shadow walls counted per sample as the stencil does.
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import zlib from "node:zlib"; import { fileURLToPath } from "node:url";
const PAGE = process.env.PAGE_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../public/home/flat-planes");
export const load = (...names) => names.forEach(n => { let text = fs.readFileSync(path.join(PAGE, n + ".js"), "utf8"); for (const s of (process.env.SWAP || "").split(";;").filter(Boolean)) { const [a, b] = s.split("=>"); text = text.replaceAll(a, b); } vm.runInThisContext(text, { filename: n + ".js" }); });      // SWAP="old=>new;;old=>new": try another value without touching the page
const NEAR = 20, clip = p => { const o = []; p.forEach((a, i) => { const b = p[(i + 1) % p.length], s = a[2] - NEAR, t = b[2] - NEAR; if (s >= 0) o.push(a); if (s >= 0 !== t >= 0) { const r = s / (s - t); o.push(a.map((v, k) => v + (b[k] - v) * r)); } }); return o; };
// solids and lamps as the page has them; plane: [{ p: corners, c: colour }]; ss: samples across a pixel; dpr: pixels per point; box: only this part of the window (x, y, w, h).
export function render(L, cam, solids, lamps, evening, { ss = 3, dpr = 1, plane = [], glow = [], box = [0, 0, L.W, L.H] } = {}) {
  const S = ss * dpr, [bx, by] = box, w = Math.round(box[2] * S), h = Math.round(box[3] * S), CX = L.W / 2 - bx, CY = L.H / 2 - by, depth = new Float32Array(w * h), id = new Uint16Array(w * h), st = new Int16Array(w * h), list = [null], f = cam.f;
  const fill = (corners, code, gain = 1) => {
    const v = clip(corners.map(cam.view)); if (v.length < 3) return; let n = [0, 0, 0];
    v.forEach((a, i) => { const b = v[(i + 1) % v.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); });
    const d = n[0] * v[0][0] + n[1] * v[0][1] + n[2] * v[0][2]; if (Math.abs(d) < 1e-9) return;
    const A = n[0] / d / f / S, B = -n[1] / d / f / S, C = n[2] / d + (-n[0] * CX + n[1] * CY) / d / f, p = v.map(q => [(CX + f * q[0] / q[2]) * S, (CY - f * q[1] / q[2]) * S]);
    let y0 = 1e9, y1 = -1e9, ar = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); ar += a[0] * b[1] - b[0] * a[1]; });
    const turn = ar < 0 ? 1 : -1; if (code && ar > 0) return;       // seen from behind
    for (let y = Math.max(0, Math.ceil(y0 - .5)), to = Math.min(h - 1, Math.floor(y1 - .5)); y <= to; y++) { const Y = y + .5; let a = 1e9, b = -1e9;
      for (let i = 0; i < p.length; i++) { const P = p[i], Q = p[(i + 1) % p.length]; if (P[1] <= Y !== Q[1] <= Y) { const x = P[0] + (Q[0] - P[0]) * (Y - P[1]) / (Q[1] - P[1]); if (x < a) a = x; if (x > b) b = x; } }
      const s = Math.max(0, Math.ceil(a - .5)), e = Math.min(w - 1, Math.ceil(b - .5) - 1); let z = A * (s + .5) + B * Y + C, k = y * w + s;
      if (!code) for (let x = s; x <= e; x++, k++, z += A) { if (z > depth[k]) st[k] += turn; } else for (let x = s; x <= e; x++, k++, z += A) if (z * gain > depth[k]) { depth[k] = z; id[k] = code; } }
  };
  for (const s of solids) for (const side of s.sides) if (side.p.length > 2) { const lamp = (s.kind === "name" ? lamps[s.letter] : 1) * (side.seen ?? 1); list.push({ q: [...side.q, side.lit ? 0 : lamp], n: side.n, o: side.p[0] }); fill(side.p, list.length - 1, s.kind === "land" ? Infinity : side.q[0] > 1 ? 1.0002 : 1);
    if (side.lit) { list.push({ q: [...side.q, lamp], n: side.n, o: side.p[0] }); for (const p of side.lit) fill(p, list.length - 1, 1.00001); } }
  const wall = new Float32Array(3 * 60000), m = VIEW.walls(solids, wall);
  for (let i = 0; i < m; i += 18) { const c = k => [wall[i + k * 3], wall[i + k * 3 + 1], wall[i + k * 3 + 2]]; fill([c(0), c(1), c(5), c(2)], 0); }
  for (const s of plane) { list.push({ c: s.c }); fill(s.p, list.length - 1); }
  const ow = Math.round(box[2] * dpr), oh = Math.round(box[3] * dpr), out = new Float32Array(ow * oh * 3), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  for (let y = 0; y < oh; y++) for (let x = 0; x < ow; x++) { let r = 0, g = 0, b = 0, last = -1, c = null; const u = (bx + (x + .5) / dpr) / L.W, v = (by + (y + .5) / dpr) / L.H, X = (u - .5) * L.W / f, Y = (.5 - v) * L.H / f;
    for (let j = 0; j < ss; j++) for (let i = 0; i < ss; i++) { const k = (y * ss + j) * w + x * ss + i, key = id[k] * 2 + (st[k] ? 1 : 0);
      if (key !== last) { last = key; const t = list[id[k]]; if (!t) c = [1, 0, 1]; else if (t.c) c = t.c; else { const d = [0, 1, 2].map(i => cam.fwd[i] + cam.right[i] * X + cam.up[i] * Y), s = dot(t.n, [0, 1, 2].map(i => t.o[i] - cam.at[i])) / dot(t.n, d), p = [0, 1, 2].map(i => cam.at[i] + d[i] * s);
        c = LIGHT.ink(t.q, u, v, p, L, evening + LAND.SLOPE * (p[0] * LAND.TO[0] + p[1] * LAND.TO[1]), !st[k], .06); } }
      r += c[0]; g += c[1]; b += c[2]; }
    const o = (y * ow + x) * 3, q = ss * ss; out[o] = r / q; out[o + 1] = g / q; out[o + 2] = b / q; }
  // Lamps and the flash of the wing, as the last shader in draw.js draws them. z: size in points, soft: 1 for the flash.
  for (const [gx, gy, c, z, soft] of glow) { const sx = (gx - bx) * dpr, sy = (gy - by) * dpr, R = Math.ceil(z * 10 * dpr); for (let y = Math.max(0, Math.floor(sy - R)); y < Math.min(oh, sy + R); y++) for (let x = Math.max(0, Math.floor(sx - R)); x < Math.min(ow, sx + R); x++) {
    const l = Math.hypot(x + .5 - sx, y + .5 - sy) / dpr / z, a = Math.max(0, soft ? .95 * Math.exp(-l * l / 6) - .005 : Math.max(Math.min(1, 1.9 - l), .5 * Math.exp(-l * l / 7) - .01)), k = (y * ow + x) * 3; for (let n = 0; n < 3; n++) out[k + n] += (c[n] - out[k + n]) * a; } }
  return { w: ow, h: oh, data: out };
}
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32BE(data.length, 0); h.write(type, 4); const t = Buffer.concat([h.subarray(4), data]), e = Buffer.alloc(4); e.writeUInt32BE(crc(t), 0); return Buffer.concat([h.subarray(0, 4), t, e]); };
export function save(file, { w, h, data }) {
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) for (let x = 0; x < w * 3; x++) raw[y * (w * 3 + 1) + 1 + x] = Math.max(0, Math.min(255, Math.round(data[y * w * 3 + x] * 255 + Math.random() - .5)));
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw, { level: 3 })), chunk("IEND", Buffer.alloc(0))]));
}
