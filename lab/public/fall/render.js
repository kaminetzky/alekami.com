// Everything that touches WebGL2.
import * as P from "./physics.js";
import * as S from "./shaders.js";

const BLOOM = 6;

export class Renderer {
  constructor(canvas) {
    const gl = (this.gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }));
    if (!gl) throw new Error("no WebGL2");
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float targets");
    gl.getExtension("OES_texture_float_linear");
    this.par = gl.getExtension("KHR_parallel_shader_compile");
    this.canvas = canvas;
    this.small = Math.min(screen.width, screen.height) < 600;
    this.sheets = this.small ? 3 : 5;
    this.tab = P.makeTable();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.pr = { sky: this.link(S.SKY), noise: this.link(S.GASNOISE), scene: this.link(S.SCENE), down: this.link(S.DOWN), up: this.link(S.UPS), grade: this.link(S.GRADE) };
    this.quality = 1;
  }

  link(fs) {
    const gl = this.gl, p = gl.createProgram(), sh = [];
    for (const [t, src] of [[gl.VERTEX_SHADER, S.VERT], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); sh.push(s);
    }
    gl.linkProgram(p);
    return { p, sh, u: {} };
  }

  async ready() {
    const gl = this.gl, all = Object.values(this.pr);
    if (this.par) while (!all.every((q) => gl.getProgramParameter(q.p, this.par.COMPLETION_STATUS_KHR))) await new Promise((r) => setTimeout(r, 12));
    for (const q of all) {
      if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error("shader: " + (q.sh.map((s) => gl.getShaderInfoLog(s)).join("") || gl.getProgramInfoLog(q.p)));
      const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name] = gl.getUniformLocation(q.p, a.name); }
    }
    this.data();
    this.bake();
  }

  tex(w, h, ifmt, fmt, type, data, filter, wrap) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap || gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap || gl.CLAMP_TO_EDGE);
    return t;
  }

  data() {
    const gl = this.gl;
    this.tRays = this.tex(P.NX * 2, P.NY, gl.RGBA32F, gl.RGBA, gl.FLOAT, null, gl.NEAREST);
    this.tEnds = this.tex(P.NX * 2, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, null, gl.NEAREST);
    this.tBB = this.tex(512, 1, gl.RGBA16F, gl.RGBA, gl.FLOAT, blackbody(512), gl.LINEAR);
    this.tFlow = this.tex(1024, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, flow(1024), gl.NEAREST);
  }

  bake() {
    const gl = this.gl, fb = gl.createFramebuffer(), n = this.small ? 512 : 1024, m = 512;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    const sky = (this.tSky = gl.createTexture());
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, sky);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.log2(n) + 1, gl.RGBA8, n, n);
    gl.useProgram(this.pr.sky.p); gl.viewport(0, 0, n, n); gl.uniform1f(this.pr.sky.u.uSize, n);
    for (let f = 0; f < 6; f++) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, sky, 0);
      gl.uniform1i(this.pr.sky.u.uFace, f); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.skyN = n;
    const g = (this.tGas = gl.createTexture());
    gl.bindTexture(gl.TEXTURE_2D, g);
    gl.texStorage2D(gl.TEXTURE_2D, Math.log2(m) + 1, gl.RGBA8, m, m);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, g, 0);
    gl.useProgram(this.pr.noise.p); gl.viewport(0, 0, m, m); gl.uniform1f(this.pr.noise.u.uSize, m);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.deleteFramebuffer(fb);
  }

  target(w, h) {
    const gl = this.gl, t = this.tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("framebuffer");
    return { t, f, w, h };
  }

  // css size, device ratio; the scene itself may be drawn smaller than the canvas
  resize(w, h, dpr) {
    this.css = [w, h, dpr];
    let k = Math.min(dpr, 2);
    const cap = this.small ? 1.5e6 : 5.2e6;
    k = Math.min(k, Math.sqrt(cap / (w * h)));
    this.canvas.width = Math.round(w * k); this.canvas.height = Math.round(h * k);
    this.makeTargets();
  }

  // One small picture nobody sees, timed, so that a weak graphics chip starts with a size it can carry
  // instead of stuttering through the first seconds. The first of the two only wakes the chip up.
  probe(v) {
    const gl = this.gl, px = new Uint8Array(4), fade = v.fade; let ms = 0;
    this.quality = 0.4; this.makeTargets(); v.fade = 0;
    for (let i = 0; i < 2; i++) { const a = performance.now(); this.draw(v); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ms = performance.now() - a; }
    v.fade = fade; this.probed = ms;
    const q = 0.4 * Math.sqrt(20 / Math.max(ms, 0.1)); this.quality = q > 0.7 ? 1 : Math.max(0.35, q);
    this.makeTargets();
  }

  makeTargets() {
    const gl = this.gl, W = this.canvas.width, H = this.canvas.height;
    const cap = this.small ? 0.85e6 : 2.6e6;
    const k = Math.min(1, Math.sqrt(cap / (W * H))) * this.quality;
    const w = Math.max(16, Math.round(W * k)), h = Math.max(16, Math.round(H * k));
    if (this.scene && this.scene.w === w && this.scene.h === h) return;
    for (const r of this.all || []) { gl.deleteTexture(r.t); gl.deleteFramebuffer(r.f); }
    this.scene = this.target(w, h);
    this.chain = [];
    let a = w, b = h;
    for (let i = 0; i < BLOOM; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.chain.push(this.target(a, b)); }
    this.all = [this.scene, ...this.chain];
  }

  bind(unit, t, name, u, cube) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(cube ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D, t);
    gl.uniform1i(u[name], unit);
  }

  // view: r, now (GM/c^3), cam (9 numbers, columns right up forward), up (unit vector away from the hole),
  // half (angle seen from the middle to the nearer edge), shift (pixels, css), exposure, fade
  draw(v) {
    const gl = this.gl, sc = this.scene, { w, h } = sc;
    if (this.rDone !== v.r) {
      P.traceTable(this.tab, v.r); this.rDone = v.r;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tRays);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, P.NX * 2, P.NY, gl.RGBA, gl.FLOAT, this.tab.rays);
      gl.bindTexture(gl.TEXTURE_2D, this.tEnds);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, P.NX * 2, 1, gl.RGBA, gl.FLOAT, this.tab.ends);
    }
    gl.disable(gl.BLEND);
    let q = this.pr.scene; gl.useProgram(q.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, sc.f); gl.viewport(0, 0, w, h);
    this.bind(0, this.tRays, "uRays", q.u); this.bind(1, this.tEnds, "uEnds", q.u); this.bind(2, this.tBB, "uBB", q.u);
    this.bind(3, this.tGas, "uGasN", q.u); this.bind(4, this.tFlow, "uFlow", q.u); this.bind(5, this.tSky, "uSky", q.u, true);
    const scale = (2 * Math.tan(v.half / 2)) / (0.5 * Math.min(w, h));
    gl.uniform2f(q.u.uRes, w, h); gl.uniform2f(q.u.uShift, 0, (v.shift || 0) * h);
    gl.uniformMatrix3fv(q.u.uCam, false, v.cam); gl.uniform1f(q.u.uScale, scale);
    gl.uniform1f(q.u.uR, v.r); gl.uniform1f(q.u.uEdge, this.tab.theta); gl.uniform1f(q.u.uNow, v.now);
    // stars keep the size of a pixel on a 900 pixel high picture, whatever the real resolution is
    gl.uniform1f(q.u.uStarPx, (scale * Math.min(w, h)) / 860 / (1 + 0.25 * scale * scale * w * h * 0.05));
    gl.uniform1f(q.u.uSkyLod, this.skyN / (Math.PI / 2)); gl.uniform3fv(q.u.uUp, v.up);
    gl.uniform1i(q.u.uSheets, this.sheets); gl.uniform1f(q.u.uGain, 1); gl.uniform1f(q.u.uFine, this.small ? 0 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    q = this.pr.down; gl.useProgram(q.p);
    let src = sc;
    this.chain.forEach((d, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h);
      this.bind(0, src.t, "uT", q.u); gl.uniform2f(q.u.uPx, 1 / d.w, 1 / d.h); gl.uniform1f(q.u.uFirst, i ? 0 : 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3); src = d;
    });
    q = this.pr.up; gl.useProgram(q.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = BLOOM - 1; i > 0; i--) {
      const s = this.chain[i], d = this.chain[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, d.f); gl.viewport(0, 0, d.w, d.h);
      this.bind(0, s.t, "uT", q.u); gl.uniform2f(q.u.uPx, 1 / d.w, 1 / d.h); gl.uniform1f(q.u.uAmt, 0.72);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.disable(gl.BLEND);
    q = this.pr.grade; gl.useProgram(q.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.bind(0, sc.t, "uT", q.u); this.bind(1, this.chain[0].t, "uB", q.u);
    gl.uniform2f(q.u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(q.u.uLow, Math.min(this.canvas.height * 0.42, 330 * (this.canvas.height / this.css[1]))); this.hold(q, v.boxes); gl.uniform1f(q.u.uExp, v.exposure); gl.uniform1f(q.u.uFade, v.fade); gl.uniform1f(q.u.uSeed, v.seed || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // boxes: [x, y, half width, half height] in css pixels from the top left
  hold(q, boxes) {
    const gl = this.gl, k = this.canvas.height / this.css[1], H = this.canvas.height;
    gl.uniform1f(q.u.uFeather, Math.min(78, this.css[1] * 0.1) * k);
    gl.uniform4fv(q.u["uBox[0]"], boxes.flatMap((b) => [b[0] * k, H - b[1] * k, b[2] * k, b[3] * k]));
  }

  black() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
}

// Linear sRGB of a black body from 500 K to 128000 K, luminance 1 at 6500 K, white at 7400 K.
// Colour matching functions: Wyman, Sloan and Shirley 2013.
function blackbody(n) {
  const g = (x, m, a, b) => Math.exp(-0.5 * ((x - m) * (x < m ? a : b)) ** 2);
  const rgb = (T) => {
    let X = 0, Y = 0, Z = 0;
    for (let l = 380; l <= 780; l += 5) {
      const B = 1 / (l / 500) ** 5 / Math.expm1(14387768.8 / (l * T));
      X += B * (1.056 * g(l, 599.8, 0.0264, 0.0323) + 0.362 * g(l, 442, 0.0624, 0.0374) - 0.065 * g(l, 501.1, 0.049, 0.0382));
      Y += B * (0.821 * g(l, 568.8, 0.0213, 0.0247) + 0.286 * g(l, 530.9, 0.0613, 0.0322));
      Z += B * (1.217 * g(l, 437, 0.0845, 0.0278) + 0.681 * g(l, 459, 0.0385, 0.0725));
    }
    return [3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.204 * Y + 1.057 * Z, Y];
  };
  const w = rgb(7400), y = rgb(6500)[3], out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const c = rgb(500 * 2 ** ((8 * i) / (n - 1)));
    for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.max(0, (c[k] / w[k]) * w[3]) / y;
    out[i * 4 + 3] = 1;
  }
  return out;
}

// How far the gas has turned and how long it has been falling since r = 40, for a slow
// inward drift outside r = 6 and the free plunge inside. Pattern fixed to the gas, not to space.
function flow(n) {
  const out = new Float32Array(n * 4);
  let a = 0, t = 0;
  for (let i = n - 1; i >= 0; i--) {
    out[i * 4] = a; out[i * 4 + 1] = t;
    if (!i) break;
    const r1 = 40 * (i / (n - 1)) ** 2, r0 = 40 * ((i - 1) / (n - 1)) ** 2, m = 24;
    for (let k = 0; k < m; k++) {
      const r = r1 + ((r0 - r1) * (k + 0.5)) / m, dr = (r1 - r0) / m, [g, , L] = P.gas(r);
      const fall = (r < 6 ? Math.pow(6 / r - 1, 1.5) / 3 / g : 0) + 0.03;
      a += (L / (r * r) / g / fall) * dr; t += dr / fall;
    }
  }
  return out;
}
