// A small ray caster that shows the land without a browser. Used to find composition, letters and colours.
import fs from "node:fs"; import vm from "node:vm"; import path from "node:path"; import zlib from "node:zlib"; import { fileURLToPath } from "node:url";
export const HERE = path.dirname(fileURLToPath(import.meta.url)), PAGE = path.resolve(HERE, "../../../public/home/flat-planes");
export const load = (...names) => { for (const n of names) vm.runInThisContext(fs.readFileSync(path.join(PAGE, n + ".js"), "utf8"), { filename: n + ".js" }); };
const table = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const v of b) c = table[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const h = Buffer.alloc(8); h.writeUInt32BE(data.length, 0); h.write(type, 4); const t = Buffer.concat([h.subarray(4), data]), e = Buffer.alloc(4); e.writeUInt32BE(crc(t), 0); return Buffer.concat([h.subarray(0, 4), t, e]); };
export function png(file, w, h, rgb) {
  const raw = Buffer.alloc((w * 3 + 1) * h), head = Buffer.alloc(13);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw, { level: 3 })), chunk("IEND", Buffer.alloc(0))]));
}
// solids: [{ faces: [{ n: [x,y,z], d, lit: [r,g,b], dark: [r,g,b] }], box: [x0,y0,x1,y1] on the screen }], n.p <= d is inside. sky(y) gives a colour. sun: unit vector to the sun.
// The land as a network has it, at a time of the day, with the aircraft.
export function still(net, L, time, plane, file, { scale = 1, ss = 2, cut = null } = {}) {
  const I = LIGHT.light(time), solids = [...VIEW.PLAINS, ...net.units.map((u, k) => VIEW.land(u.kind, net.planes(k)))], c = v => v.map(x => x * 255);
  const m = L.size; if (plane) solids.push(...FLIGHT.shape(plane.x * m, L.line + plane.y * m, plane.up, plane.head, plane.bank, m).parts.map(VIEW.part));
  VIEW.colour(solids, I);
  const tri = new Float32Array(1e6), counts = [VIEW.triangles(solids, tri) / 9, VIEW.shadows(solids, I.sun, tri) / 3];
  const list = solids.map(s => { if (s.kind === "plain") return { faces: [{ n: [0, 0, 1], d: 0, lit: c(s.sides[0].lit), dark: c(s.sides[0].dark) }, { n: [0, -1, 0], d: -s.sides[0].p[0][1], lit: [0, 0, 0], dark: [0, 0, 0] }, { n: [0, 1, 0], d: s.sides[0].p[2][1], lit: [0, 0, 0], dark: [0, 0, 0] }] };
    let b = [1e9, 1e9, -1e9, -1e9]; for (const { p } of s.sides) for (const q of p) { const e = LAND.seen(L, q[0], Math.max(q[1], 20), q[2]); b = [Math.min(b[0], e[0]), Math.min(b[1], e[1]), Math.max(b[2], e[0]), Math.max(b[3], e[1])]; }
    return { box: b, faces: s.sides.filter(f => f.p.length).map(f => ({ n: f.n, d: f.n[0] * f.p[0][0] + f.n[1] * f.p[0][1] + f.n[2] * f.p[0][2], lit: c(f.lit), dark: c(f.dark) })) }; });
  picture(L, list, I.sun, y => c(I.sky[y < L.hy * .42 ? 0 : y < L.hy * .76 ? 1 : 2]), file, { scale, ss, cut });
  return counts;
}
export function picture(L, solids, sun, sky, file, { scale = 1, ss = 2, cut = null } = {}) {
  const [X0, Y0] = cut || [0, 0], w = Math.round((cut ? cut[2] : L.W) * scale), h = Math.round((cut ? cut[3] : L.H) * scale), rgb = new Uint8Array(w * h * 3), S = solids.map(s => ({ ...s, F: Float64Array.from(s.faces.flatMap(f => [...f.n, f.d])) }));
  const hit = (list, ox, oy, oz, dx, dy, dz, any) => {
    let best = 1e12, who = null, side = -1;
    for (const s of list) {
      let a = 1e-6, b = best, f = -1; const F = s.F;
      for (let i = 0; i < F.length; i += 4) {
        const v = F[i] * dx + F[i + 1] * dy + F[i + 2] * dz, u = F[i + 3] - F[i] * ox - F[i + 1] * oy - F[i + 2] * oz;
        if (v < 0) { const t = u / v; if (t > a) { a = t; f = i >> 2; } } else if (v > 0) { const t = u / v; if (t < b) b = t; } else if (u < 0) b = -1;
        if (a >= b) break;
      }
      if (a < b && (any || f >= 0)) { if (any) return s; best = a; who = s; side = f; }
    }
    return who && { t: best, s: who, f: side };
  };
  for (let y = 0; y < h; y++) {
    const row = S.filter(s => !s.box || s.box[1] <= Y0 + (y + 1) / scale && s.box[3] >= Y0 + y / scale);
    for (let x = 0; x < w; x++) {
      const list = row.filter(s => !s.box || s.box[0] <= X0 + (x + 1) / scale && s.box[2] >= X0 + x / scale); let r = 0, g = 0, b = 0;
      for (let k = 0; k < ss * ss; k++) {
        const sx = X0 + (x + (k % ss + .5) / ss) / scale, sy = Y0 + (y + ((k / ss | 0) + .5) / ss) / scale, dx = (sx - L.cx) / L.f, dz = -(sy - L.hy) / L.f, H = hit(list, 0, 0, L.eye, dx, 1, dz);
        let c;
        if (!H) c = sky(sy);
        else { const f = H.s.faces[H.f], t = H.t - 1e-4; c = f.lit; if (f.n[0] * sun[0] + f.n[1] * sun[1] + f.n[2] * sun[2] <= 0 || hit(S, dx * t + sun[0] * .02, t + sun[1] * .02, L.eye + dz * t + sun[2] * .02 + .01, ...sun, true)) c = f.dark; }
        r += c[0]; g += c[1]; b += c[2];
      }
      const i = (y * w + x) * 3, n = ss * ss; rgb[i] = r / n + .5; rgb[i + 1] = g / n + .5; rgb[i + 2] = b / n + .5;
    }
  }
  png(file, w, h, rgb);
}
