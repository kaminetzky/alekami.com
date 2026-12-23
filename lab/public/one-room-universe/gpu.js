import { VERT, NU, bakeFS, blurFS, viewFS, edgeFS, smoothFS } from "./shaders.js";

export class Gpu {
  constructor(canvas, small) {
    this.canvas = canvas; this.small = small;
    const gl = this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    if (!gl) throw new Error("no webgl2");
    this.half = !!(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"));
    this.par = gl.getExtension("KHR_parallel_shader_compile");
    this.lm = small ? 72 : 112;
    this.U = new Float32Array(NU * 4);
    this.w = this.h = 0; this.pass = 0; this.maxPass = small ? 360 : 560;
    const o = { wraps: small ? 9 : 14, lm: this.lm, aa: 4, lodBias: small ? -.4 : -.35 };
    this.wraps = o.wraps;
    this.progs = { bake: this.start(bakeFS(this.lm)), blur: this.start(blurFS(this.lm)), smooth: this.start(smoothFS(this.lm)), view: this.start(viewFS(o)), edge: this.start(edgeFS(o)) };
    this.vao = gl.createVertexArray();
    const fmt = this.half ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    this.light = [0, 1].map(() => this.target(this.lm * 3, this.lm * 2, fmt, gl.LINEAR));
    this.clean = this.target(this.lm * 3, this.lm * 2, fmt, gl.LINEAR);
    this.glow = this.target(24, 16, fmt, gl.LINEAR);
    this.first = null;
  }
  start(fs) {
    const gl = this.gl, p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fs]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; });
    gl.linkProgram(p); return { p, sh };
  }
  async ready() {
    const gl = this.gl, all = Object.entries(this.progs);
    if (this.par) for (let i = 0; i < 1500; i++) { if (all.every(([, x]) => gl.getProgramParameter(x.p, this.par.COMPLETION_STATUS_KHR))) break; await new Promise((r) => setTimeout(r, 16)); }
    for (const [n, x] of all) {
      if (!gl.getProgramParameter(x.p, gl.LINK_STATUS)) throw new Error(n + ": " + (gl.getShaderInfoLog(x.sh[1]) || gl.getProgramInfoLog(x.p)));
      gl.useProgram(x.p); const u = (k) => gl.getUniformLocation(x.p, k);
      x.U = u("U"); x.uB = u("uB");
      [["tArt", 0], ["tLight", 1], ["tGlow", 2], ["tPrev", 3]].forEach(([k, i]) => gl.uniform1i(u(k), i));
    }
  }
  target(w, h, fmt, filter) {
    const gl = this.gl, tex = gl.createTexture(), fb = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, fmt[0], w, h, 0, fmt[1], fmt[2], null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(.3, .28, .24, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  }
  art(canvas) {
    const gl = this.gl; if (this.tArt) gl.deleteTexture(this.tArt);
    this.tArt = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tArt);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  size(w, h) {
    if (w === this.w && h === this.h) return; const gl = this.gl;
    this.w = this.canvas.width = w; this.h = this.canvas.height = h;
    if (this.first) { gl.deleteTexture(this.first.tex); gl.deleteFramebuffer(this.first.fb); }
    this.first = this.target(w, h, [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], gl.NEAREST);
  }
  draw(x, fb, w, h) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.useProgram(x.p);
    gl.uniform4fv(x.U, this.U); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  bind(i, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }
  bake(n) { // one more round of light
    const gl = this.gl; gl.bindVertexArray(this.vao); gl.disable(gl.BLEND);
    for (let i = 0; i < n && this.pass < this.maxPass; i++) {
      const [a, b] = this.light, k = this.pass; this.bind(3, null); this.bind(0, this.tArt); this.bind(1, a.tex); this.bind(2, this.glow.tex);
      gl.useProgram(this.progs.bake.p); gl.uniform2f(this.progs.bake.uB, k, k < 12 ? 1 / (Math.min(k, 3) + 1) : 1 / (k - 8));
      this.draw(this.progs.bake, b.fb, b.w, b.h); this.light = [b, a];
      if (k < 30 || k % 6 === 0) { this.bind(2, null); this.bind(1, b.tex); this.draw(this.progs.blur, this.glow.fb, 24, 16); }
      if (k < 30 || k % 4 === 0 || k === this.maxPass - 1) { this.bind(3, b.tex); this.bind(1, null); this.draw(this.progs.smooth, this.clean.fb, b.w, b.h); }
      this.pass++;
    }
  }
  async settled() { // until the picture is really drawn: the first one makes the driver compile
    const gl = this.gl, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    for (let i = 0; i < 400; i++) { const s = gl.clientWaitSync(f, 0, 0); if (s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED || s === gl.WAIT_FAILED) break; await new Promise((r) => setTimeout(r, 12)); }
    gl.deleteSync(f);
  }
  frame() {
    const gl = this.gl; gl.bindVertexArray(this.vao);
    this.bind(3, null); this.bind(0, this.tArt); this.bind(1, this.clean.tex); this.bind(2, this.glow.tex);
    this.draw(this.progs.view, this.first.fb, this.w, this.h);
    this.bind(3, this.first.tex); this.draw(this.progs.edge, null, this.w, this.h);
  }
}
