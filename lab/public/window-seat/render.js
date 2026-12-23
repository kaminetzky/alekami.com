// WebGL2. Everything outside is drawn into one buffer about the size of the window, at 30 frames a second or less.
// The cabin, the glass and the shade are drawn over it at screen resolution.
import * as S from "./shaders.js";
import { LAND, LAKES, EMPTY } from "./places.js";
import { STARS } from "./stars.js";

const ASPECT = 0.345; // half width of the window over its height
const UNIFORM = { 5126: "uniform1f", 35664: "uniform2fv", 35665: "uniform3fv", 35666: "uniform4fv", 5124: "uniform1i", 35675: "uniformMatrix3fv", 35678: "tex", 35679: "tex" };

export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
  if (!gl) return null;
  if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
  gl.getExtension("OES_texture_float_linear");
  const par = gl.getExtension("KHR_parallel_shader_compile");
  gl.disable(gl.DITHER);

  // ---- programs
  const progs = {};
  function build(name, vs, fs) {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
      (p.parts ||= []).push(s);
    }
    gl.linkProgram(p);
    progs[name] = { p, u: null };
  }
  build("trans", S.VERT, S.TRANSMITTANCE);
  build("ms", S.VERT, S.MULTISCATTER);
  build("amb", S.VERT, S.AMBIENT);
  build("noise", S.VERT, S.NOISE3D);
  build("weather", S.VERT, S.WEATHER);
  build("sky", S.VERT, S.SKY);
  build("clouds", S.VERT, S.CLOUDS);
  build("resolve", S.VERT, S.RESOLVE);
  build("outside", S.VERT, S.OUTSIDE);
  build("star", S.STARV, S.STARF);
  build("wing", S.WINGV, S.WINGF);
  build("gather", S.VERT, S.GATHER);
  build("down", S.VERT, S.DOWN);
  build("up", S.VERT, S.UP);
  build("comp", S.VERT, S.COMPOSITE);
  const ready = () => {
    for (const k in progs) if (par && !gl.getProgramParameter(progs[k].p, par.COMPLETION_STATUS_KHR)) return false;
    return true;
  };
  function finish() {
    for (const k in progs) {
      const g = progs[k];
      if (!gl.getProgramParameter(g.p, gl.LINK_STATUS)) {
        const logs = g.p.parts.map((s) => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(g.p);
        throw new Error("window-seat shader " + k + ": " + logs.slice(0, 1500));
      }
      g.u = {};
      const n = gl.getProgramParameter(g.p, gl.ACTIVE_UNIFORMS);
      let unit = 0;
      for (let i = 0; i < n; i++) {
        const a = gl.getActiveUniform(g.p, i), nm = a.name.replace("[0]", "");
        g.u[nm] = { loc: gl.getUniformLocation(g.p, a.name), fn: UNIFORM[a.type], three: a.type === 35679, unit: 0 };
        if (g.u[nm].fn === "tex") g.u[nm].unit = unit++;
      }
    }
  }
  const vao = gl.createVertexArray();
  let cur = null;
  function use(name, vals) {
    cur = progs[name];
    gl.useProgram(cur.p);
    if (vals) set(vals);
  }
  function set(vals) {
    for (const k in vals) {
      const u = cur.u[k];
      if (!u) continue;
      const v = vals[k];
      if (u.fn === "tex") {
        gl.activeTexture(gl.TEXTURE0 + u.unit);
        gl.bindTexture(u.three ? gl.TEXTURE_3D : gl.TEXTURE_2D, v);
        gl.uniform1i(u.loc, u.unit);
      } else if (u.fn === "uniformMatrix3fv") gl.uniformMatrix3fv(u.loc, false, v);
      else gl[u.fn](u.loc, v);
    }
  }
  const quad = () => { gl.bindVertexArray(vao); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  // ---- textures and targets
  let bytes = 0;
  function tex(w, h, fmt = gl.RGBA16F, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE, levels = 1) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, levels, fmt, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    bytes += w * h * 8;
    t.w = w; t.h = h;
    return t;
  }
  function fbo(...ts) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    if (ts.length > 1) gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("framebuffer incomplete");
    f.w = ts[0].w; f.h = ts[0].h;
    return f;
  }
  const to = (f, w = f.w, h = f.h) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, w, h); };

  const T = {}, F = {};
  let ambTable = null;
  const wing = {}, stars = {};

  // Fixed things: air, noise, weather, map, glass. Split into small jobs so the page never freezes.
  function* setup(small) {
    T.trans = tex(256, 64); F.trans = fbo(T.trans);
    T.ms = tex(64, 32); F.ms = fbo(T.ms);
    T.sky = tex(224, 160); F.sky = fbo(T.sky);
    T.env = tex(96, 64); F.env = fbo(T.env);
    gl.bindTexture(gl.TEXTURE_2D, T.env); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    to(F.trans); use("trans"); quad();
    to(F.ms); use("ms", { uT: T.trans }); quad();
    const at = tex(64, 2), af = fbo(at);
    to(af); use("amb", { uT: T.trans, uMS: T.ms, uH: 10.97 }); quad();
    const buf = new Float32Array(64 * 2 * 4);
    gl.readPixels(0, 0, 64, 2, gl.RGBA, gl.FLOAT, buf);
    ambTable = buf;
    gl.deleteFramebuffer(af); gl.deleteTexture(at);
    yield 0.1;
    T.weather = tex(512, 512, gl.RGBA8, gl.LINEAR, gl.REPEAT, 6); F.weather = fbo(T.weather);
    to(F.weather); use("weather"); quad();
    gl.bindTexture(gl.TEXTURE_2D, T.weather); gl.generateMipmap(gl.TEXTURE_2D);
    yield 0.2;
    const N = small ? 96 : 128, t3 = gl.createTexture(), f3 = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_3D, t3);
    gl.texStorage3D(gl.TEXTURE_3D, 7, gl.RG8, N, N, N);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT);
    for (let z = 0; z < N; z++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, f3);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t3, 0, z);
      gl.viewport(0, 0, N, N);
      use("noise", { uZ: (z + 0.5) / N });
      quad();
      if (z % 16 === 15) { gl.flush(); yield 0.2 + (0.6 * z) / N; }
    }
    gl.bindTexture(gl.TEXTURE_3D, t3); gl.generateMipmap(gl.TEXTURE_3D);
    T.noise = t3; gl.deleteFramebuffer(f3);
    yield 0.85;
    T.land = landTexture();
    yield 0.9;
    T.scratch = scratchTexture(small ? 768 : 1024);
    T.frost = frostTexture();
    yield 0.96;
    wingMesh(); starBuffer();
  }

  function upload(src, w, h, wrapS = gl.CLAMP_TO_EDGE) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !(src instanceof Uint8Array));
    if (src instanceof Uint8Array) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, src);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }
  function canvas2d(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return [c, c.getContext("2d", { willReadFrequently: true })]; }

  function landTexture() {
    const W = 720, H = 360, [, g] = canvas2d(W, H);
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
    const poly = (p, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo((p[i] + 180) * 2, (90 - p[i + 1]) * 2); g.closePath(); g.fill(); };
    for (const p of LAND) poly(p, "#fff");
    g.fillRect(0, (90 + 68) * 2, W, H);
    for (const p of LAKES) poly(p, "#000");
    let a = new Float32Array(W * H), b = new Float32Array(W * H);
    const im = g.getImageData(0, 0, W, H).data;
    for (let i = 0; i < W * H; i++) a[i] = im[i * 4];
    for (let k = 0; k < 1; k++) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = y * W; b[o + x] = (a[o + ((x + W - 1) % W)] + a[o + x] + a[o + ((x + 1) % W)]) / 3; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = Math.max(0, y - 1) * W, d = Math.min(H - 1, y + 1) * W; a[y * W + x] = (b[u + x] + b[y * W + x] + b[d + x]) / 3; }
    }
    const out = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) {
      const lat = -90 + (y + 0.5) / 2;
      for (let x = 0; x < W; x++) {
        const lon = -180 + (x + 0.5) / 2, i = (y * W + x) * 4;
        let e = 0;
        for (const [lo, la, rx, ry] of EMPTY) { const d = Math.hypot((lon - lo) / rx, (lat - la) / ry); if (d < 1.25) e = Math.max(e, Math.min(1, (1.25 - d) * 2.5)); }
        out[i] = a[(H - 1 - y) * W + x]; out[i + 1] = e * 255; out[i + 3] = 255;
      }
    }
    return upload(out, W, H, gl.REPEAT);
  }

  // small repeatable random numbers
  let seed = 7;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  // Years of cleaning: short fine arcs in every direction. Colour stores twice the angle, blue the strength.
  function scratchTexture(n) {
    const [c, g] = canvas2d(n, n);
    g.fillStyle = "rgb(128,128,0)"; g.fillRect(0, 0, n, n);
    g.lineCap = "round";
    for (let i = 0; i < 1500; i++) {
      const x = rnd() * n, y = rnd() * n, a0 = rnd() * Math.PI * 2, big = rnd() < 0.05, len = n * (big ? 0.05 + rnd() * 0.16 : 0.008 + rnd() * rnd() * 0.06), bend = (rnd() - 0.5) * (big ? 0.6 : 1.4);
      const st = big ? 90 + rnd() * 120 : 30 + rnd() * rnd() * 150, seg = 6;
      let px = x, py = y, a = a0;
      for (let k = 0; k < seg; k++) {
        const nx = px + (Math.cos(a) * len) / seg, ny = py + (Math.sin(a) * len) / seg, th = -2 * a; // y points down on a canvas
        g.strokeStyle = `rgb(${Math.round(128 + 127 * Math.cos(th))},${Math.round(128 + 127 * Math.sin(th))},${Math.round(st * Math.sin(((k + 0.7) / (seg + 0.4)) * Math.PI))})`;
        g.lineWidth = (n / 1024) * (big ? 1.1 : 0.75);
        g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
        px = nx; py = ny; a += bend / seg;
      }
    }
    return upload(c, n, n);
  }
  // Frost: needles that branch at sixty degrees, longest where the cold air comes in
  function frostTexture() {
    const n = 512, [c, g] = canvas2d(n, n);
    g.fillStyle = "#000"; g.fillRect(0, 0, n, n);
    g.lineCap = "round";
    const grow = (x, y, a, len, w, depth) => {
      const steps = Math.max(3, Math.round(len / 7));
      for (let i = 0; i < steps; i++) {
        const k = i / steps, nx = x + (Math.cos(a) * len) / steps, ny = y + (Math.sin(a) * len) / steps;
        g.strokeStyle = `rgba(255,255,255,${(0.34 * (1 - k * 0.75) * (depth === 0 ? 1 : 0.62)).toFixed(3)})`;
        g.lineWidth = Math.max(0.6, w * (1 - k * 0.7));
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        x = nx; y = ny; a += (rnd() - 0.5) * 0.16;
        if (depth < 3 && i > 0) for (const s of [-1, 1]) if (rnd() < 0.8) grow(x, y, a + s * (Math.PI / 3) * (0.92 + rnd() * 0.16), len * (0.40 - 0.26 * k) * (0.5 + rnd() * 0.7), w * 0.62, depth + 1);
      }
    };
    for (let i = 0; i < 15; i++) {
      const a = (i / 15) * Math.PI * 2 + rnd() * 0.36, up = 0.72 + 0.42 * Math.max(0, -Math.sin(a));
      grow(n / 2 + Math.cos(a) * 15, n / 2 + Math.sin(a) * 15, a, (48 + rnd() * 78) * up, 2.1, 0);
    }
    return upload(c, n, n);
  }

  // ---- the wing: sections of an aerofoil, swept, tapered, bent up into the winglet. Metres, for the left side.
  const TIP = { y: 17 };
  const leX = (y) => -(y - 2) * 0.52;
  const teX = (y) => (y < 6.4 ? -6.15 - (y - 2) * 0.05 : -6.37 - (y - 6.4) * 0.292);
  const baseZ = (y) => (y - 2) * 0.082;
  function wingMesh() {
    const pts = 34, pos = [], uv = [], idx = [], secs = [];
    for (let i = 0; i <= 46; i++) { const y = 0.6 + (TIP.y - 0.6) * (i / 46); secs.push({ y, z: baseZ(y), x: leX(y), c: leX(y) - teX(y), th: 0.0, s: y - 2, wl: 0, t: 0.135 - 0.035 * (i / 46) }); }
    const R = 0.75, end = 1.36, straight = 2.0, c0 = leX(TIP.y) - teX(TIP.y), x0 = leX(TIP.y), z0 = baseZ(TIP.y), L = R * end + straight;
    for (let i = 1; i <= 44; i++) {
      const l = (i <= 30 ? (i / 30) * 0.93 : 0.93 + 0.07 * Math.sin(((i - 30) / 14) * Math.PI / 2)) * L, a = Math.min(end, l / R) , over = Math.max(0, l - R * end), k = l / L;
      const y = TIP.y + R * Math.sin(a) + over * Math.cos(end), z = z0 + R * (1 - Math.cos(a)) + over * Math.sin(end);
      let c = c0 * (1 - k) ** 0.8 * 0.62 + c0 * 0.38 * (1 - k * 0.1); if (k > 0.93) c *= Math.max(0.12, (1 - ((k - 0.93) / 0.07) ** 2.6) ** 0.5);
      secs.push({ y, z, x: x0 - 0.52 * l - Math.max(0, l - 0.5) ** 2 / (l + 0.6) * 0.16 - (k > 0.93 ? ((k - 0.93) / 0.07) ** 2 * 0.16 : 0), c, th: a, s: 15 + l, wl: Math.max(0.021, k), t: 0.09 });
    }
    // chord stations, close together at the nose
    const foil = (c, t) => 5 * t * (0.2969 * Math.sqrt(c) - 0.126 * c - 0.3516 * c * c + 0.2843 * c ** 3 - 0.1036 * c ** 4);
    for (const q of secs) for (let j = 0; j <= pts; j++) {
      const u = (j / pts) * 2 - 1, c = 1 - Math.cos((Math.abs(u) * Math.PI) / 2), top = u < 0 ? 1 : -1;
      const h = foil(c, q.t) * q.c * (top > 0 ? 1.05 : -0.85) + 0.018 * q.c * Math.sin(Math.PI * c ** 0.8);
      pos.push(q.x - c * q.c, q.y - Math.sin(q.th) * h, q.z + Math.cos(q.th) * h);
      uv.push(q.s, c, q.wl);
    }
    const w = pts + 1;
    for (let i = 0; i < secs.length - 1; i++) for (let j = 0; j < pts; j++) { const a = i * w + j; idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    // the tails of the flap fairings, sticking out behind
    for (const y of [5.2, 8.6, 12.0]) {
      const o = pos.length / 3, nu = 14, nv = 12, cx = teX(y) + 0.15, cz = baseZ(y) - 0.16;
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = (i / nu) * Math.PI, b = (j / nv) * Math.PI * 2, rr = Math.sin(a) ** 0.8 * 0.115; pos.push(cx + Math.cos(a) * 0.8, y + Math.cos(b) * rr, cz + Math.sin(b) * rr * 1.2 + Math.cos(a) * 0.10); uv.push(y - 2, 0.66, -1); }
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j; idx.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1); }
    }
    const P = new Float32Array(pos), Nn = new Float32Array(P.length);
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { Nn[k] += nx; Nn[k + 1] += ny; Nn[k + 2] += nz; }
    }
    // outward: the top of the wing must point up
    let flip = 1; { const m = (20 * w + 6) * 3; if (Nn[m + 2] < 0) flip = -1; }
    for (let i = 0; i < Nn.length; i += 3) { const l = flip / (Math.hypot(Nn[i], Nn[i + 1], Nn[i + 2]) || 1); Nn[i] *= l; Nn[i + 1] *= l; Nn[i + 2] *= l; }
    wing.vao = gl.createVertexArray();
    gl.bindVertexArray(wing.vao);
    [[P, 0], [Nn, 1], [new Float32Array(uv), 2]].forEach(([a, l]) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    wing.n = idx.length;
    wing.tip = [x0 - 0.12, TIP.y + 0.10, z0 + 0.10];
    wing.strobe = [x0 - 0.35, TIP.y + 0.28, z0 + 0.12];
  }

  function starBuffer() {
    const a = [];
    const put = (ra, dec, mag, bv) => a.push(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec), mag, bv);
    for (let i = 0; i < 4; i++) put(0, 0, 30, 0.6); // the planets go here
    for (const s of STARS) put(s.ra, s.dec, s.mag, s.bv);
    // fainter ones are invented, thicker toward the real plane of the Milky Way
    seed = 99;
    const P = [-0.8677, -0.1981, 0.456];
    for (let i = 0; i < 5200; ) {
      const z = rnd() * 2 - 1, ph = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z), v = [r * Math.cos(ph), r * Math.sin(ph), z];
      const b = v[0] * P[0] + v[1] * P[1] + v[2] * P[2];
      if (rnd() > 0.35 + 0.65 * Math.exp(-b * b * 9)) continue;
      put(ph, Math.asin(z), 3.6 + 3.0 * Math.pow(rnd(), 0.42), rnd() * 1.3 - 0.1); i++;
    }
    stars.n = a.length / 5;
    stars.vao = gl.createVertexArray();
    gl.bindVertexArray(stars.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, (stars.buf = gl.createBuffer()));
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 16);
    gl.bindVertexArray(null);
    if (stars.late) planets(stars.late);
  }
  function planets(list) {
    if (!stars.buf) return void (stars.late = list);
    const a = new Float32Array(list.flatMap((p) => [Math.cos(p.dec) * Math.cos(p.ra), Math.cos(p.dec) * Math.sin(p.ra), Math.sin(p.dec), p.mag, p.name === "Mars" ? 1.4 : 0.6]));
    gl.bindBuffer(gl.ARRAY_BUFFER, stars.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }

  // ---- sizes
  const V = { w: 0, h: 0, ow: 0, oh: 0 };
  let sized = [];
  const drop = () => { for (const o of sized) o.f ? gl.deleteFramebuffer(o.f) : o.r ? gl.deleteRenderbuffer(o.r) : gl.deleteTexture(o.t); sized = []; };
  const mk = (...a) => { const t = tex(...a); sized.push({ t }); return t; };
  const mf = (...a) => { const f = fbo(...a); sized.push({ f }); return f; };
  let histI = 0, reset = true;
  // region: part of the canvas that the outside buffer covers, in canvas pixels. scale: buffer pixels per canvas pixel.
  function resize(w, h, region, scale, cloudScale) {
    drop();
    canvas.width = w; canvas.height = h;
    V.w = w; V.h = h; V.region = region;
    V.ow = Math.max(16, Math.round(region[2] * scale)); V.oh = Math.max(16, Math.round(region[3] * scale));
    V.cw = Math.round(V.ow * cloudScale); V.ch = Math.round(V.oh * cloudScale);
    V.lw = Math.ceil(V.cw / 2); V.lh = Math.ceil(V.ch / 2);
    T.out = mk(V.ow, V.oh, gl.RGBA16F, gl.LINEAR, gl.CLAMP_TO_EDGE, 7); F.out = mf(T.out);
    T.low = mk(V.lw, V.lh, gl.RGBA16F, gl.NEAREST); T.lowD = mk(V.lw, V.lh, gl.RGBA16F, gl.NEAREST); F.low = mf(T.low, T.lowD);
    T.hist = [0, 1].map(() => mk(V.cw, V.ch)); T.histD = [0, 1].map(() => mk(V.cw, V.ch, gl.RGBA16F, gl.NEAREST));
    F.hist = [0, 1].map((i) => mf(T.hist[i], T.histD[i]));
    T.wing = mk(V.ow, V.oh); F.wing = mf(T.wing);
    const sm = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) || [0], n = Math.min(4, Math.max(0, ...sm));
    const cr = gl.createRenderbuffer(), dr = gl.createRenderbuffer(), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.bindRenderbuffer(gl.RENDERBUFFER, cr); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA16F, V.ow, V.oh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, cr);
    gl.bindRenderbuffer(gl.RENDERBUFFER, dr); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, V.ow, V.oh); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dr);
    F.wingMS = f; sized.push({ f }, { r: cr }, { r: dr });
    V.pyr = [];
    let pw = Math.round(w / 2), ph = Math.round(h / 2);
    const cap = Math.min(1, 900 / Math.max(pw, ph)); pw = Math.round(pw * cap); ph = Math.round(ph * cap);
    for (let i = 0; i < 7 && Math.min(pw, ph) > 5; i++) { const a = mk(pw, ph), b = mk(pw, ph); V.pyr.push({ a, b, fa: mf(a), fb: mf(b) }); pw = Math.ceil(pw / 2); ph = Math.ceil(ph / 2); }
    reset = true;
  }

  const lerpAmb = (row, altDeg) => {
    const x = Math.max(0, Math.min(62.999, ((altDeg + 20) / 45) * 63)), i = Math.floor(x), k = x - i, o = (row * 64 + i) * 4;
    // light falls by powers of ten, so blend the logarithms
    return [0, 1, 2].map((c) => Math.exp(Math.log(ambTable[o + c] + 1e-12) * (1 - k) + Math.log(ambTable[o + 4 + c] + 1e-12) * k) / 4096);
  };

  const cam = new Float32Array(9), camP = new Float32Array(9), body = new Float32Array(9), projP = new Float32Array(4), proj = new Float32Array(4), move = new Float32Array(3);
  let frame = 0, lastSky = null, L = null, first = true;

  // Light levels for this moment. Sunlight outside the air is 1.
  function light(s) {
    const D = 57.2958, sa = Math.asin(s.sun[2]) * D, ma = Math.asin(s.moon[2]) * D;
    const moonE = 2.4e-6 * Math.pow(s.moonLit, 2.2);
    const t1 = lerpAmb(0, sa), h1 = lerpAmb(1, sa), t2 = lerpAmb(0, ma), h2 = lerpAmb(1, ma);
    const T0 = [0, 1, 2].map((i) => t1[i] + moonE * t2[i] + [2.0e-9, 2.6e-9, 3.6e-9][i]), H0 = [0, 1, 2].map((i) => h1[i] + moonE * h2[i] + [2.6e-9, 3.3e-9, 4.2e-9][i]);
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    const Lv = lum(T0) * 0.35 + lum(H0) * 0.65 + 1.5e-8;
    const night = Math.max(0, Math.min(1, (-4.5 - sa) / 5)), ml = moonE * (lum(t2) * 0.35 + lum(h2) * 0.65);
    // eyes used to the dark: once the last twilight is gone the picture opens up, most of all when there is no Moon
    const rest = Math.max(1e-10, Lv - 1.5e-8 - ml), dk = Math.max(0, Math.min(1, Math.log(5e-7 / rest) / Math.log(25))), dark = night * dk * dk * (3 - 2 * dk), mf = ml / (ml + 3e-8);
    const lift = Math.exp(Math.log(1 - 0.56 * night * mf) * (1 - dark) + (Math.log(4.0) * (1 - mf) + Math.log(0.66) * mf) * dark), blind = dark * (1 - mf);
    const aim = 0.30 * Math.pow(Lv / 0.03, 0.115), away = 1 + 0.9 * (s.away || 0) * Math.max(0, Math.min(1, (-1 - sa) / 4)), exp = (aim / Lv) * away * (1 - 0.42 * Math.max(0, Math.min(1, (sa - 3) / 25))) * lift;
    return { exp, night, dark, mf, blind, moonE, sa, ma, keyMoon: sa < -4.6 ? 1 : 0, ambT: T0.map((x) => x * exp), ambH: H0.map((x) => x * exp) };
  }

  // Everything beyond the glass
  function outside(s) {
    L = light(s);
    const E = L.exp, sunE = [E, E * 0.975, E * 0.93], fadeM = Math.max(0, Math.min(1, (-4.6 - L.sa) / 1.6)), mE = L.moonE * E, moonE = [mE * 0.84, mE * 0.95, mE * 1.12];
    const keyMoonE = moonE.map((x) => x * fadeM);
    const side = s.side === "L" ? 1 : -1, az = side * (Math.PI / 2 - s.look), pitch = -s.pitch, cp = Math.cos(s.deck), sp = Math.sin(s.deck), cr = Math.cos(s.roll), sr = Math.sin(s.roll);
    // body axes in the track frame: nose up by the deck angle, then roll
    const bx = [cp, 0, sp], by0 = [0, 1, 0], bz0 = [-sp, 0, cp];
    const by = [0, 1, 2].map((i) => by0[i] * cr + bz0[i] * sr), bz = [0, 1, 2].map((i) => bz0[i] * cr - by0[i] * sr);
    body.set([...bx, ...by, ...bz]);
    const mulB = (v) => [0, 1, 2].map((i) => bx[i] * v[0] + by[i] * v[1] + bz[i] * v[2]);
    const cq = Math.cos(pitch), sq = Math.sin(pitch), out = mulB([Math.cos(az) * cq, Math.sin(az) * cq, sq]), upv = mulB([-Math.cos(az) * sq, -Math.sin(az) * sq, cq]);
    const right = [out[1] * upv[2] - out[2] * upv[1], out[2] * upv[0] - out[0] * upv[2], out[0] * upv[1] - out[1] * upv[0]];
    camP.set(cam); projP.set(proj);
    cam.set([...right, ...upv, ...out]);
    const r = V.region, f = s.focal;
    proj.set([(r[0] - s.anchor[0]) / f, (r[1] - s.anchor[1]) / f, r[2] / f, r[3] / f]);
    if (first) { camP.set(cam); projP.set(proj); first = false; }
    const viewAz = Math.atan2(out[1], out[0]), dip = Math.acos(1 / (1 + s.h / 7323));
    const map = [viewAz, 0.62, 0.95, 0.5], envMap = [viewAz, Math.PI, Math.PI / 2 + 0.06, Math.PI / 2];
    const lightU = { uT: T.trans, uMS: T.ms, uSun: s.sun, uMoon: s.moon, uSunE: sunE, uMoonE: moonE, uH: s.h, uDip: dip };

    // the sky changes slowly, so it is only redrawn when the Sun has moved
    const key = [s.sun[0], s.sun[1], s.sun[2], viewAz * 0.2, Math.log(E) * 0.02, s.moon[2]];
    if (!lastSky || key.some((k, i) => Math.abs(k - lastSky[i]) > 0.00025)) {
      lastSky = key;
      use("sky", lightU);
      to(F.sky); set({ uMap: map }); quad();
      to(F.env); set({ uMap: envMap }); quad();
    }

    // clouds, a quarter of the pixels each time
    frame++;
    const j = frame % 8, jit = [[-0.25, -0.25], [0.25, 0.25], [0.25, -0.25], [-0.25, 0.25], [0, -0.375], [0.375, 0], [-0.375, 0], [0, 0.375]][j];
    const field = { uN: T.noise, uW: T.weather, uDrift: s.drift, uSkyCfg: s.cfg };
    const glow = 5.5e-7 * E * L.night * (1 - 0.62 * L.blind), glowE = [glow, glow * 0.58, glow * 0.26];
    const near = 1 - 0.7 * L.blind; // lamps stay as bright as they looked before the eyes opened
    move[0] = s.moved; move[1] = 0; move[2] = 0;
    to(F.low);
    use("clouds", { ...lightU, uMoonE: L.keyMoon ? keyMoonE : moonE, ...field, uCam: cam, uProj: proj, uJit: jit, uRes: [V.lw, V.lh], uFrame: frame % 1024, uSteps: s.steps, uKeyMoon: L.keyMoon, uAmbT: L.ambT, uAmbH: L.ambH, uGlowE: glowE.map((x) => x * (1 - 0.45 * L.blind)), uCity: s.cities, uFlash: s.flash, uFlashE: [1.0e-5 * E * near, 1.2e-5 * E * near, 1.7e-5 * E * near] });
    quad();
    const prev = histI; histI ^= 1;
    to(F.hist[histI]);
    use("resolve", { uCur: T.low, uCurD: T.lowD, uHist: T.hist[prev], uHistD: T.histD[prev], uLow: [V.lw, V.lh], uFull: [V.cw, V.ch], uJit: jit, uCam: cam, uProj: proj, uCamP: camP, uProjP: projP, uMove: move, uReset: reset || s.cut ? 1 : 0, uFast: s.fast });
    quad();
    reset = false;

    // the wing
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.wingMS); gl.viewport(0, 0, V.ow, V.oh);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    const lamp = 0.65e-7 * E * near * (0.35 + 0.65 * L.night), red = side > 0 ? [lamp, lamp * 0.035, lamp * 0.02] : [lamp * 0.03, lamp * 0.85, lamp * 0.34], st = 1.7e-5 * E * near * s.strobe, be = 5e-7 * E * near * s.beacon;
    const eye = [-8.6 - 15.65 * Math.tan(s.look - 7.5 / D2), 1.35, 2.95];
    use("wing", { ...lightU, uBody: body, uCam: cam, uProj: proj, uEye: eye, uSide: side, uFlex: s.flex, uEnv: T.env, uEnvMap: envMap, uAmbT: L.ambT, uAmbH: L.ambH, uTipB: [wing.tip[0], wing.tip[1], wing.tip[2] + s.flex], uTipC: red.map((x) => x * 2.2), uStrobeC: [st, st, st * 1.05], uBeacon: [be, be * 0.05, be * 0.03], uKeyL: L.keyMoon });
    gl.bindVertexArray(wing.vao); gl.drawElements(gl.TRIANGLES, wing.n, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, F.wingMS); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, F.wing);
    gl.blitFramebuffer(0, 0, V.ow, V.oh, 0, 0, V.ow, V.oh, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    const place = (p) => { const b = [p[0] - eye[0], (p[1] - eye[1]) * side, p[2] + s.flex - eye[2]], v = mulB(b), d = (m) => v[0] * m[0] + v[1] * m[1] + v[2] * m[2], z = d(out); return [(d(right) / z - proj[0]) / proj[2], (d(upv) / z - proj[1]) / proj[3]]; };
    const pix = r[2] / f / V.ow, t1 = place(wing.tip), t2 = place(wing.strobe), sz = 0.0016 / pix;

    to(F.out);
    use("outside", { ...lightU, ...field, uCam: cam, uProj: proj, uMap: map, uSky: T.sky, uEnv: T.env, uCloud: T.hist[histI], uWing: T.wing, uLand: T.land, uEcef: s.ecef, uEq: s.eq, uAmbT: L.ambT, uAmbH: L.ambH, uGlowE: glowE, uSunTrue: s.sunTrue, uCity: s.cities, uNight: L.night, uTime: s.t, uPix: pix, uTip: [t1[0], t1[1], sz, 0], uTipC: red.map((x) => x * 9), uTip2: [t2[0], t2[1], sz, 0], uTip2C: [st * 3, st * 3, st * 3.15], uRes: [V.ow, V.oh], uKeyL: L.keyMoon, uExp: E });
    quad();
    if (L.night > 0.001) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const size = Math.max(3, 0.0032 / pix), area = (Math.PI / 4.5) * (size / 2) ** 2 * pix * pix;
      use("star", { uT: T.trans, uMS: T.ms, uCam: cam, uProj: proj, uEq: s.eq, uH: s.h, uStarE: (2.0e-11 / area) * E * L.night * 4.2 * (1 + 0.9 * L.blind), uBlind: L.blind, uSize: size, uTime: s.calm ? 0 : s.t, uCloud: T.hist[histI], uWing: T.wing });
      gl.bindVertexArray(stars.vao); gl.drawArrays(gl.POINTS, 0, stars.n);
      gl.disable(gl.BLEND);
    }
    gl.bindTexture(gl.TEXTURE_2D, T.out); gl.generateMipmap(gl.TEXTURE_2D);
    // where the Sun is on the glass, in canvas pixels
    const c = [0, 1, 2].map((i) => [right, upv, out][i].reduce((a, x, k) => a + x * s.sun[k], 0));
    L.sunPx = c[2] > 0.05 ? [s.anchor[0] + (c[0] / c[2]) * f, s.anchor[1] + (c[1] / c[2]) * f] : [s.anchor[0], s.anchor[1] - 9 * f];
  }

  // The cabin side: glass, shade, panel
  let compFrame = 0;
  function composite(s) {
    if (!L) return;
    const win = [s.win[0], s.win[1], s.win[2], s.shade], view = [V.w, V.h], P = V.pyr;
    to(P[0].fa); use("gather", { uOut: T.out, uOutR: V.region, uView: view, uWin: win, uAsp: ASPECT }); quad();
    use("down");
    for (let i = 1; i < P.length; i++) { to(P[i].fa); set({ uS: P[i - 1].a }); quad(); }
    use("up");
    let up = P[P.length - 1].a;
    for (let i = P.length - 2; i >= 0; i--) { to(P[i].fb); set({ uS: up, uB: P[i].a, uK: i === 0 ? 0.93 : 0.74 }); quad(); up = P[i].b; }
    const wideI = Math.min(P.length - 2, 3), sq = 0.34 * Math.max(0, Math.min(1, (-2 - L.sa) / 6));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, V.w, V.h);
    use("comp", { uOut: T.out, uBloom: P[0].b, uWide: P[wideI].b, uScratch: T.scratch, uFrost: T.frost, uOutR: V.region, uView: view, uWin: win, uAsp: ASPECT, uGlassOff: s.glassOff, uSunQ: [(L.sunPx[0] - s.win[0]) / s.win[2], (L.sunPx[1] - s.win[1]) / s.win[2], 0], uAdapt: s.adapt, uFrame: s.calm ? 0 : compFrame++, uCabin: s.cabin, uNight: L.night, uPxr: 1 / s.pxr, uFade: s.fade, uRead: s.read, uSquash: [sq, sq + L.dark * (0.04 - 0.09 * L.mf)] });
    quad();
  }

  return { gl, ready, finish, setup, resize, planets, outside, composite, light, V, ASPECT, get L() { return L; }, get amb() { return ambTable; }, invalidate() { lastSky = null; reset = true; } };
}
const D2 = 57.2958;
