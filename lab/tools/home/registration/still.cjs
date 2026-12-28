// The page without a browser: runs its own main.js in node with a stand-in for the screen, trains the real brain, and prints
// pictures with a port of the shaders in print.js. For composition, colours and timing. The real page is checked with look.mjs.
//   const { page, print } = require("./still.cjs"); const p = page({ W: 1440, H: 900 }); p.run(3); print(p, "out.png")
const fs = require("fs"), path = require("path"), D = path.join(__dirname, "../../../public/home/registration/");
const LETTERS = require(D + "letters.js"), FLIGHT = require(D + "flight.js"), DRONE = require(D + "drone.js"), BRAIN = eval(fs.readFileSync(D + "brain.js", "utf8") + ";BRAIN");
const src = fs.readFileSync(D + "main.js", "utf8"), shader = fs.readFileSync(D + "print.js", "utf8");
const pull = name => eval(shader.slice(shader.indexOf(name + " = [[") + name.length + 3).match(/^\[\[[^;]*?\]\]/)[0]);
const PAPER = [247, 248, 245], INK = pull("INK"), CROPS = pull("CROPS");
const dice = seed => { let x = seed * 7919 % 2147483646 + 1; return () => (x = x * 48271 % 2147483647) / 2147483647; };

function page({ W = 1440, H = 900, dpr = 1, safe = [0, 0, 0, 0], reduced = false, seed = 1, trained = false, set = {} }) {
  const code = src.slice(src.indexOf("(function () {") + 14, src.lastIndexOf("  start();")).replace(/const CELL = \[.*?\], WHERE = .*?;/, m => set.cell ? `const CELL = ${JSON.stringify(set.cell)}, WHERE = ${set.where || 0};` : m);
  const el = () => ({ style: { setProperty() {} }, dataset: {}, appendChild: () => ({ style: {}, remove() {} }), addEventListener() {}, classList: { add() {}, remove() {} }, clientHeight: H });
  const random = dice(seed), M = Object.create(Math); for (const k of Object.getOwnPropertyNames(Math)) M[k] = Math[k]; M.random = random;
  const env = { Math: M, document: { documentElement: el(), getElementById: el, querySelector: () => el(), createElement: el, addEventListener() {} }, matchMedia: () => ({ matches: reduced, addEventListener() {} }), innerWidth: W, innerHeight: H, devicePixelRatio: dpr, getComputedStyle: () => ({ paddingTop: safe[0], paddingRight: safe[1], paddingBottom: safe[2], paddingLeft: safe[3] }), performance: { now: () => 0 }, requestAnimationFrame: () => 1, cancelAnimationFrame() {}, addEventListener() {}, location: {} };
  const shot = {}, PRINT = { press: () => ({ size(w, h) { shot.w = w; shot.h = h; }, cut(s) { shot.shapes = s; }, pull(where, view) { shot.where = where; shot.view = view; } }) };
  const F = { ...FLIGHT, plane: h => FLIGHT.plane(h, random) };
  const o = new Function(...Object.keys(env), "LETTERS", "FLIGHT", "DRONE", "BRAIN", "PRINT", "Worker", code + `
    press = PRINT.press(); fit(); plane = FLIGHT.plane(L.height); draw(1);
    return { shot: null, finish, draw, slip, step() { clock += DT; if (clock > 5 || met >= 0 && clock > met + HOLD) plane.go(); plane.step(); if (brain) fleets(); }, set brain(b) { brain = b; }, get state() { return { clock, settled, met, plane, L, K, state, rest, slot, brain }; } };`)(...Object.values(env), LETTERS, F, DRONE, BRAIN, PRINT, function () {});
  // the school of school.js, beside the flight
  const rule = fs.readFileSync(D + "school.js", "utf8"), PACE = +rule.match(/PACE = (\d+)/)[1]; let S = null, head = 0, n = 0;
  if (!reduced && !trained) { S = DRONE.school(seed * 7919); while (head < 200 && S.exam(9) > 2) for (let i = 0; i < 5; i++) head = n = S.step(); o.brain = S.g; }
  if (trained) o.finish(null);
  o.shot = shot;
  o.run = (until, each) => { while (o.state.clock < until - 1e-6) {
    if (S && o.state.settled < 0) while (n < head + o.state.clock * PACE) { n = S.step(); if (n >= 150 && n % 25 === 0 && S.exam(24) < .035) { o.finish(S.g.slice()); break; } }
    o.step(); if (each) each(o);
  } o.draw(1); return o; };
  return o;
}

// ---------- the shaders of print.js, by hand ----------
const FIELD = 2640, TAU = 6.2831853, u = Math.imul, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const table = [], sum = CROPS.reduce((a, c) => a + c[0], 0); for (let i = 0; i < 128; i++) { let k = (i + .5) / 128 * sum, n = 0; while (k > CROPS[n][0]) k -= CROPS[n++][0]; table.push(CROPS[n].slice(1)); }
const hash = (x, y) => { let h = u(x, 374761393) ^ u(y, 668265263); h = u(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; h = u(h, 2246822519); h ^= h >>> 13; return (h >>> 8) / 16777216; };
const band = (p, a, b, w) => cl((Math.min(b, p + w * .5) - Math.max(a, p - w * .5)) / w), ANGLE = [[1, 0], [.2588, .9659], [.9659, .2588]];
const MELT = [...shader.match(/MELT\[3\] = .*?\((vec2.*?)\);/)[1].matchAll(/vec2\((.*?), (.*?)\)/g)].map(m => [+m[1], +m[2]]);
const raster = (tone, ax, ay, dots) => { if (tone < .004) return 0; if (tone > .996) return 1; const w = 1 - 2 * tone, cut = .5 + .5 * w * (.715 + .285 * w * w), slope = .25 * Math.hypot(Math.sin(ax), Math.sin(ay)) * TAU / dots; return cl((.5 + .25 * (Math.cos(ax) + Math.cos(ay)) - cut) / Math.max(slope, .5 / dots) + .5); };
function render(shot, box) {
  const { w, h, shapes, where, view: v } = shot, [x0, y0, x1, y1] = box || [0, 0, w, h], bw = x1 - x0, bh = y1 - y0, rgb = new Uint8Array(bw * bh * 3), name = new Float32Array(bw * bh * 3), out = [0, 0];
  for (let p = 0; p < shapes.length / 9; p++) {
    const q = shapes.subarray(p * 9, p * 9 + 9), [X, Y, turn, size, lx, ly] = where.subarray(p * 6, p * 6 + 6), c = Math.cos(turn), s = Math.sin(turn), P = [];
    for (let j = 0; j < 4; j++) { let a = q[2 * j] * size, b = q[2 * j + 1] * size;[a, b] = [a + lx * b, b + ly * a]; P.push([X + a * c - b * s, Y + a * s + b * c]); }
    const sg = Math.sign((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[1][1] - P[0][1]) * (P[2][0] - P[0][0])), E = P.map((a, j) => { const b = P[(j + 1) % 4], l = Math.hypot(a[1] - b[1], b[0] - a[0]), n = [(a[1] - b[1]) / l * sg, (b[0] - a[0]) / l * sg]; return [...n, -(n[0] * a[0] + n[1] * a[1])]; });
    const xs = P.map(a => a[0]), ys = P.map(a => a[1]);
    for (let y = Math.max(y0, Math.floor(Math.min(...ys) - 1)); y < Math.min(y1, Math.max(...ys) + 1); y++) for (let x = Math.max(x0, Math.floor(Math.min(...xs) - 1)); x < Math.min(x1, Math.max(...xs) + 1); x++) {
      let m = 9; for (const e of E) m = Math.min(m, e[0] * (x + .5) + e[1] * (y + .5) + e[2]); m = cl(m + .5); const o = ((y - y0) * bw + x - x0) * 3 + q[8]; if (m > name[o]) name[o] = m;
    }
  }
  const field = (i, dx, dy, dz, wide) => {
    const k = v.high / -dz, kk = k / -dz, n = i * 3, rx = v.rayX, ry = v.rayY, gxx = (rx[n] * -dz + dx * rx[n + 2]) * kk, gxy = (rx[n + 1] * -dz + dy * rx[n + 2]) * kk, gyx = (ry[n] * -dz + dx * ry[n + 2]) * kk, gyy = (ry[n + 1] * -dz + dy * ry[n + 2]) * kk;
    let fx = Math.hypot(gxx, gyx), fy = Math.hypot(gxy, gyy); const far = 1 - ss(MELT[i][0], MELT[i][1], FIELD / Math.max(fx, fy) / v.dots); fx *= wide; fy *= wide; out[0] = far;
    const gx = dx * k + v.pos[0], gy = dy * k + v.pos[1], c0 = Math.floor(gx / FIELD), c1 = Math.floor(gy / FIELD), qx = gx - c0 * FIELD, qy = gy - c1 * FIELD, nx = c0 + v.cell[0], ny = c1 + v.cell[1];
    const ax = nx & 1 ? 14 : 40, ay = ny & 1 ? 14 : 46, bx = FIELD - (nx & 1 ? 40 : 14), by = FIELD - (ny & 1 ? 46 : 14), b = band(qy, ay, by, fy), ew = b + (.977 - b) * ss(.15, .5, fy / FIELD); out[1] = ew;
    if (far === 1 && i !== 2) return 0; const m0 = (c0 + .5) * FIELD - v.pos[0], m1 = (c1 + .5) * FIELD - v.pos[1], less = i === 2 ? 1 - ss(MELT[2][0], MELT[2][1], FIELD * v.high / ((m0 * m0 + m1 * m1) * Math.hypot(rx[n], rx[n + 1], rx[n + 2])) / v.dots) : 0, in_ = less * 1320; if (less === 1) return 0;
    const sq = band(qx, ax + in_, bx - in_, fx) * (i === 2 ? band(qy, ay + in_, by - in_, fy) : ew), crop = table[Math.floor(hash(nx + 7, ny + 1111) * 128)][i];
    if (crop === 1) return sq;
    if (crop === 2) { const a = qx - (ax + bx) / 2, e = qy - (ay + by) / 2, l = Math.hypot(a, e) + 1e-3; return Math.min(sq, cl((1262 * (1 - less) - l) * l / (wide * Math.hypot(a * gxx + e * gxy, a * gyx + e * gyy)) + .5)); }
    if (crop === 5) { let s = 0; for (let z = 0; z < 4; z++) s += band(qy, ay + z * 646, ay + z * 646 + 323, fy); return s * band(qx, ax, bx, fx); }
    return 0;
  };
  const land = (i, d, px, py) => {
    const tone = field(i, d[0], d[1], d[2], 1), far = out[0], ew = out[1], n = i * 3, D = v.dots; if (far === 0 || i === 2) return tone;
    const [c, s] = ANGLE[i], a = px * c + py * s, b = -px * s + py * c, ka = Math.floor(a / D + .5) * D, kb = Math.floor(b / D + .5) * D, mx = ka * c - kb * s - v.mid[0], my = ka * s + kb * c - v.mid[1];
    const e = [0, 1, 2].map(j => v.ray[n + j] + v.rayX[n + j] * mx + v.rayY[n + j] * my); e[2] = Math.min(e[2], -1e-5);
    const full = field(i, e[0], e[1], e[2], D), away = out[0], low = cl(-e[2] / v.haze), gold = i === 0 ? 1 : Math.max(0, .54 * low - .04), r = raster(full + (gold - full) * away, a * TAU / D, b * TAU / D, D);
    return (tone + (r - tone) * ss(0, .35, far)) * (1 + (ew - 1) * far);
  };
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    const px = x + .5, py = y + .5, mx = px - v.mid[0], my = py - v.mid[1], c = [...PAPER], o = ((y - y0) * bw + x - x0) * 3;
    for (let i = 0; i < 3; i++) {
      let full = name[o + i]; const n = i * 3, L = v.lay, l = i * 4, sx0 = mx - L[l + 2], sy0 = my - L[l + 3], sx = sx0 * L[l] + sy0 * L[l + 1] + v.mid[0], sy = sy0 * L[l] - sx0 * L[l + 1] + v.mid[1];
      const inn = cl(Math.min(sx - v.frame[0], v.frame[2] - sx, sy - v.frame[1], v.frame[3] - sy) + .5) * cl(v.trim - py + .5);
      if (inn > 0 && full < 1) {
        const d = [0, 1, 2].map(j => v.ray[n + j] + v.rayX[n + j] * mx + v.rayY[n + j] * my), ground = cl(.5 - d[2] / Math.hypot(v.rayX[n + 2], v.rayY[n + 2])); let t = 0;
        if (ground > 0) t = land(i, [d[0], d[1], Math.min(d[2], -1e-5)], px, py) * ground;
        if (ground < 1 && i < 2 && d[0] > .1) {
          const z0 = d[1] / d[0], z1 = d[2] / d[0], ll = Math.hypot(z0, z1) + 1e-5, w0 = z0 / ll, w1 = z1 / ll, X = v.rayX, Y = v.rayY, zx0 = (X[n + 1] - z0 * X[n]) / d[0], zx1 = (X[n + 2] - z1 * X[n]) / d[0], zy0 = (Y[n + 1] - z0 * Y[n]) / d[0], zy1 = (Y[n + 2] - z1 * Y[n]) / d[0];
          t = Math.max(t, cl((v.sun - ll) / Math.hypot(w0 * zx0 + w1 * zx1, w0 * zy0 + w1 * zy1) + .5) * (1 - ground));
        }
        full = Math.max(full, t * inn);
      }
      const r = v.mark[n + 2], fx = Math.abs(px - v.mark[n]), fy = Math.abs(py - v.mark[n + 1]);
      if (r > 0 && Math.max(fx, fy) < r * 3) { const thin = r * .13, ring = thin - Math.abs(Math.hypot(fx, fy) - r), wing = Math.min(thin - fy, r * 2.5 - fx, fx - r), fin = py > v.mark[n + 1] ? -9 : Math.min(thin - fx, r * 1.9 - fy, fy - r); full = Math.max(full, cl(Math.max(ring, wing, fin) + .5)); }
      for (let j = 0; j < 3; j++) c[j] *= 1 + (INK[i][j] / 255 - 1) * full;
    }
    for (let j = 0; j < 3; j++) rgb[o + j] = c[j] + .5;
  }
  return { rgb, w: bw, h: bh };
}
const zlib = require("zlib"), crcs = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function png(file, w, h, rgb) {
  const crc = b => { let c = 0xffffffff; for (const x of b) c = crcs[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }, chunk = (t, d) => { const l = Buffer.alloc(4), e = Buffer.alloc(4), b = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); };
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw, { level: 3 })), chunk("IEND", Buffer.alloc(0))]));
}
const print = (p, file, box) => { const r = render(p.shot, box); png(file, r.w, r.h, r.rgb); };
const crop = (x, y) => table[Math.floor(hash(x + 7, y + 1111) * 128)];                // what grows on a quarter section
module.exports = { page, render, print, png, crop };
