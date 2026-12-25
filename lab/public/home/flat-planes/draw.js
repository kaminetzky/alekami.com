// WebGL2: every side is printed twice, once in its shadow ink and once in its sun ink where the shadows leave a gap. Edges are exact, and the hardware smooths them.
(() => {
const program = (gl, vertex, fragment) => {
  const p = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  return { p, u: n => gl.getUniformLocation(p, n) };
};
// A lens that looks level and is shifted, so that upright things stay upright. eye: centre, focal length, horizon, height of the eye. size: of the window.
const SEE = `uniform vec4 eye; uniform vec2 size; const float N = 40., F = 80000.;
vec4 see(vec3 p) { return vec4((2. * eye.x / size.x - 1.) * p.y + 2. * eye.y / size.x * p.x, (1. - 2. * eye.z / size.y) * p.y - 2. * eye.y / size.y * (eye.w - p.z), (F + N) / (F - N) * p.y - 2. * F * N / (F - N), p.y); }\n`;
class Press {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext("webgl2", { alpha: false, antialias: true, stencil: true, depth: true, powerPreference: "low-power" });
    if (!gl) throw new Error("no webgl2");
    this.canvas = canvas; this.tri = new Float32Array(9 * 9000); this.wall = new Float32Array(3 * 9000);
    this.ink = program(gl, SEE + "uniform float sun; layout(location=0) in vec3 at; layout(location=1) in vec3 lit; layout(location=2) in vec3 dark; flat out vec3 c; void main() { gl_Position = see(at); c = sun > .5 ? lit : dark; }", "flat in vec3 c; out vec4 o; void main() { o = vec4(c, 1); }");
    this.wallInk = program(gl, SEE + "layout(location=0) in vec3 at; void main() { gl_Position = see(at); }", "out vec4 o; void main() { o = vec4(0); }");
    this.lamp = program(gl, SEE + "uniform vec3 at; uniform float big; void main() { gl_Position = see(at); gl_Position.z -= .02 * gl_Position.w; gl_PointSize = big; }", "uniform vec4 c; out vec4 o; void main() { o = c; }");
    const vao = (buffer, list, stride) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); list.forEach((o, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, stride * 4, o * 4); }); return v; };
    this.triBuffer = gl.createBuffer(); this.wallBuffer = gl.createBuffer(); this.triVao = vao(this.triBuffer, [0, 3, 6], 9); this.wallVao = vao(this.wallBuffer, [0], 3); this.none = gl.createVertexArray();
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.STENCIL_TEST); gl.clearDepth(1);
  }
  frame(L, I, solids, lamps, ratio) {
    const { gl, canvas, tri, wall } = this, w = Math.round(L.W * ratio), h = Math.round(L.H * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.stencilMask(255); gl.disable(gl.BLEND);
    // Three flat bands of sky.
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    [0, .42, .76].forEach((v, i) => { gl.scissor(0, 0, w, h - Math.round(L.hy * v * ratio)); gl.clearColor(...I.sky[i], 1); gl.clear(gl.COLOR_BUFFER_BIT); }); gl.disable(gl.SCISSOR_TEST);
    const use = q => { gl.useProgram(q.p); gl.uniform4f(q.u("eye"), L.cx, L.f, L.hy, L.eye); gl.uniform2f(q.u("size"), L.W, L.H); return q; };
    const n = VIEW.triangles(solids, tri), m = VIEW.shadows(solids, I.sun, wall);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.triBuffer); gl.bufferData(gl.ARRAY_BUFFER, tri.subarray(0, n), gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.wallBuffer); gl.bufferData(gl.ARRAY_BUFFER, wall.subarray(0, m), gl.DYNAMIC_DRAW);
    // 1: everything in the ink it has in the shadow.
    let q = use(this.ink); gl.uniform1f(q.u("sun"), 0); gl.bindVertexArray(this.triVao); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, 0, n / 9);
    // 2: count the walls of shadow in front of every point. In as often as out: the point is in the sun.
    use(this.wallInk); gl.bindVertexArray(this.wallVao); gl.colorMask(false, false, false, false); gl.depthMask(false); gl.depthFunc(gl.LESS);
    gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP); gl.drawArrays(gl.TRIANGLES, 0, m / 3);
    // 3: the sun.
    use(this.ink); gl.uniform1f(q.u("sun"), 1); gl.bindVertexArray(this.triVao); gl.colorMask(true, true, true, true); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthFunc(gl.EQUAL); gl.drawArrays(gl.TRIANGLES, 0, n / 9);
    if (lamps.length) {
      q = use(this.lamp); gl.bindVertexArray(this.none); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (const { at, ink, big } of lamps) { gl.uniform3f(q.u("at"), ...at); gl.uniform4f(q.u("c"), ...ink); gl.uniform1f(q.u("big"), big * ratio); gl.drawArrays(gl.POINTS, 0, 1); }
    }
  }
}
globalThis.Press = Press;
})();
