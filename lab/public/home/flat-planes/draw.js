// WebGL2. The land is drawn only when something in it has changed, into a picture of its own with smooth edges. Every frame is that picture and one small patch with the aircraft.
(() => {
const { LAND: INK, TOP, WALL, ROSE, PALE, AIR, DUSK, GLOW, ALONG } = LIGHT, NEAR = 60, FAR = 40000;
const program = (gl, vertex, fragment) => {
  const p = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, "#version 300 es\nprecision highp float; precision highp int;\n" + text); gl.compileShader(s); gl.attachShader(p, s); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  const at = {}; return { p, u: n => at[n] ??= gl.getUniformLocation(p, n) };
};
const num = v => v.toFixed(5), vec = c => `vec3(${c.map(num)})`;
const ramp = (name, t) => `vec3 ${name}(float v) { vec3 c = ${vec(t[0][1])}; ${t.slice(1).map(([v, c], i) => `c = mix(c, ${vec(c)}, clamp((v - ${num(t[i][0])}) / ${num(v - t[i][0])}, 0., 1.));`).join(" ")} return c; }\n`;
const SEE = `uniform vec3 eye, right, up, fwd; uniform vec2 lens;
vec4 see(vec3 p) { vec3 d = p - eye; float z = dot(d, fwd); return vec4(dot(d, right) * lens.x, dot(d, up) * lens.y, z * ${num((FAR + NEAR) / (FAR - NEAR))} - ${num(2 * FAR * NEAR / (FAR - NEAR))}, z); }\n`;
// What LIGHT.ink says, for every point. q: kind, tone, how squarely it faces the sun, lamp of the letter.
const PAINT = ramp("land", INK) + ramp("top", TOP) + `uniform vec4 glow, along; uniform vec2 size; uniform vec3 evening; uniform float sun, dusk; flat in vec4 q; in vec3 at; out vec4 o;
float line(vec4 l, vec2 s) { vec2 d = l.zw - l.xy; return clamp(dot(s - l.xy, d) / dot(d, d), 0., 1.); }
float noise(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec2 s = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size; float g = line(glow, s), high = at.z - evening.z - dot(at.xy, evening.xy), burn = clamp(high / max(fwidth(high), 1e-4) + .5, 0., 1.); float t = min(1., mix(q.y, g, ${num(AIR)})); vec3 c = land(t + dusk * t * (1. - t));
  if (sun > .5) c = mix(c, mix(${vec(WALL[0])}, ${vec(WALL[1])}, min(1., q.z * 1.15)), q.w * burn);
  else if (q.x > 1.5) c = mix(mix(c, ${vec(ROSE)}, ${num(PALE)}), top(q.x < 2.5 ? smoothstep(0., 1., line(along, s)) : .5 + .5 * g), q.x < 2.5 ? q.w : burn);
  o = vec4(c + (noise(gl_FragCoord.xy) - .5) / 255., 1);
}`;
class Press {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" }); if (!gl) throw new Error("no webgl2");
    this.canvas = canvas; this.tri = new Float32Array(7 * 9000); this.wall = new Float32Array(3 * 6000); this.fly = new Float32Array(7 * 3000);
    this.paint = program(gl, SEE + "layout(location=0) in vec3 p; layout(location=1) in vec4 k; flat out vec4 q; out vec3 at; void main() { gl_Position = see(p); if (k.x > 1.5) gl_Position.z -= 2e-5 * gl_Position.w; q = k; at = p; }", PAINT);       // a top wins over a cliff that begins at the same height
    this.count = program(gl, SEE + "layout(location=0) in vec3 p; void main() { gl_Position = see(p); }", "out vec4 o; void main() { o = vec4(0); }");
    this.plane = program(gl, SEE + "layout(location=0) in vec3 p; layout(location=1) in vec4 k; flat out vec4 q; void main() { gl_Position = see(p); q = k; }", "flat in vec4 q; out vec4 o; void main() { o = vec4(q.rgb * q.a, q.a); }");
    this.copy = program(gl, "uniform vec4 box; void main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = vec4(mix(box.xy, box.zw, p) * 2. - 1., 0, 1); }", "uniform highp sampler2D picture; uniform ivec2 from; out vec4 o; void main() { o = texelFetch(picture, ivec2(gl_FragCoord.xy) - from, 0); }");
    this.lamp = program(gl, "uniform vec3 at; void main() { gl_Position = vec4(at.xy, 0, 1); gl_PointSize = at.z * 20.; }", "uniform vec3 c; uniform float soft; out vec4 o; void main() { float l = length(gl_PointCoord - .5) * 20., a = soft > .5 ? max(0., .95 * exp(-l * l / 6.) - .005) : max(clamp(1.9 - l, 0., 1.), .5 * exp(-l * l / 7.) - .01); o = vec4(c * a, a); }");
    const vao = (buffer, sizes) => { const v = gl.createVertexArray(), all = sizes.reduce((a, b) => a + b); let o = 0; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, all * 4, o * 4); o += n; }); return v; };
    this.buffers = [0, 1, 2].map(() => gl.createBuffer()); this.vaos = [vao(this.buffers[0], [3, 4]), vao(this.buffers[1], [3]), vao(this.buffers[2], [3, 4])]; this.none = gl.createVertexArray();
    this.samples = Math.min(8, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA8, gl.SAMPLES)[0] || 0); gl.disable(gl.DITHER); gl.clearDepth(1);
  }
  // A picture to draw into, with several samples for every pixel, and a texture that it is averaged into.
  sheet(old, w, h, samples, format) {
    const { gl } = this; if (old && old.w === w && old.h === h && old.samples === samples) return old;
    if (old) { this.loosen(old); if (old.w !== w || old.h !== h) { gl.deleteTexture(old.picture); gl.deleteFramebuffer(old.to); old = null; } }
    const s = { w, h, samples, picture: old?.picture, to: old?.to }, store = (f, a) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); return r; };
    if (!s.picture) { s.picture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, s.picture); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      s.to = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, s.to); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.picture, 0); }
    s.from = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, s.from); s.store = [store(gl.RGBA8, gl.COLOR_ATTACHMENT0), store(format, format === gl.DEPTH24_STENCIL8 ? gl.DEPTH_STENCIL_ATTACHMENT : gl.DEPTH_ATTACHMENT)];
    return s;
  }
  loosen(s) { const { gl } = this; if (!s?.from) return; gl.deleteFramebuffer(s.from); s.store.forEach(r => gl.deleteRenderbuffer(r)); s.from = null; s.samples = -1; }
  // When the land stands still, the large buffers behind it are given back. The finished picture stays.
  rest() { this.loosen(this.ground); }
  use(q, cam) { const { gl } = this; gl.useProgram(q.p); if (cam) { gl.uniform3fv(q.u("eye"), cam.at); gl.uniform3fv(q.u("right"), cam.right); gl.uniform3fv(q.u("up"), cam.up); gl.uniform3fv(q.u("fwd"), cam.fwd); gl.uniform2f(q.u("lens"), 2 * cam.f / cam.W, 2 * cam.f / cam.H); } return q; }
  fill(i, data, n) { const { gl } = this; gl.bindBuffer(gl.ARRAY_BUFFER, this.buffers[i]); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n), gl.DYNAMIC_DRAW); }
  settle(s) { const { gl } = this; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.from); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.to); gl.blitFramebuffer(0, 0, s.w, s.h, 0, 0, s.w, s.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
  land(L, cam, solids, lamps, evening, dusk, ratio) {
    const { gl, tri, wall } = this, w = Math.round(L.W * ratio), h = Math.round(L.H * ratio), dense = ratio >= 1.7;
    const s = this.ground = this.sheet(this.ground, w, h, Math.min(this.samples, dense ? 4 : 8), gl.DEPTH24_STENCIL8);
    const flat = VIEW.triangles(solids.filter(s => s.kind === "land"), lamps, tri), n = VIEW.triangles(solids.filter(s => s.kind !== "land"), lamps, tri, flat), all = VIEW.triangles(solids, lamps, tri, n, true), m = VIEW.walls(solids, wall); this.fill(0, tri, all); this.fill(1, wall, m);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.from); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.stencilMask(255); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.enable(gl.STENCIL_TEST);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    // 1: everything, as it is in the shade. The tops know from their lamps whether they burn.
    const q = this.use(this.paint, cam); const form = L.tall ? "tall" : "wide"; gl.uniform4fv(q.u("glow"), GLOW[form]); gl.uniform4fv(q.u("along"), ALONG[form]); gl.uniform2f(q.u("size"), w, h); gl.uniform3f(q.u("evening"), LAND.TO[0] * LAND.SLOPE, LAND.TO[1] * LAND.SLOPE, evening); gl.uniform1f(q.u("dusk"), DUSK * dusk); gl.uniform1f(q.u("sun"), 0);
    gl.bindVertexArray(this.vaos[0]); gl.stencilFunc(gl.ALWAYS, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthFunc(gl.ALWAYS); gl.drawArrays(gl.TRIANGLES, 0, flat / 7);      // the planes of the desert lie in one plane: the later one covers the earlier one
    gl.depthFunc(gl.LEQUAL); gl.drawArrays(gl.TRIANGLES, flat / 7, (n - flat) / 7);
    if (all > n) {
      // 2: count the walls of shadow in front of every point. In as often as out: nothing stands between this point and the sun.
      this.use(this.count, cam); gl.bindVertexArray(this.vaos[1]); gl.colorMask(false, false, false, false); gl.depthMask(false); gl.depthFunc(gl.LESS);
      gl.stencilOpSeparate(gl.FRONT, gl.KEEP, gl.KEEP, gl.INCR_WRAP); gl.stencilOpSeparate(gl.BACK, gl.KEEP, gl.KEEP, gl.DECR_WRAP); gl.drawArrays(gl.TRIANGLES, 0, m / 3);
      // 3: the cliffs that face the sun, where it reaches them.
      this.use(this.paint, cam); gl.uniform1f(q.u("sun"), 1); gl.bindVertexArray(this.vaos[0]); gl.colorMask(true, true, true, true); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); gl.depthFunc(gl.LEQUAL); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(0, -16); gl.drawArrays(gl.TRIANGLES, n / 7, (all - n) / 7); gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    gl.disable(gl.STENCIL_TEST); this.settle(s);
  }
  // The land as it was drawn last, and the aircraft over it.
  frame(L, cam, craft) {
    const { gl, canvas, ground } = this, { w, h } = ground, k = w / L.W; if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    let patch = null;
    if (craft) {
      const box = Math.ceil(craft.span * 1.3 * k / 16) * 16, x = Math.round(craft.x * k - box / 2), y = Math.round(h - craft.y * k - box / 2), size = Math.max(box, this.sky?.w || 0), f = this.fly; let n = 0;
      const s = patch = this.sky = this.sheet(this.sky, size, size, Math.min(this.samples, 8), gl.DEPTH_COMPONENT24); patch.x = x - (size - box >> 1); patch.y = y - (size - box >> 1);
      const put = (p, c, a) => { for (let i = 2; i < p.length; i++) for (const v of [p[0], p[i - 1], p[i]]) { f[n++] = v[0]; f[n++] = v[1]; f[n++] = v[2]; f[n++] = c[0]; f[n++] = c[1]; f[n++] = c[2]; f[n++] = a; } };
      for (const { p, c } of craft.sides) put(p, c, 1); const solid = n / 7; put(craft.disc, [1, .96, .95], .2); this.fill(2, f, n);
      gl.bindFramebuffer(gl.FRAMEBUFFER, s.from); gl.viewport(-patch.x, -patch.y, w, h); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      this.use(this.plane, cam); gl.bindVertexArray(this.vaos[2]); gl.drawArrays(gl.TRIANGLES, 0, solid); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLES, solid, n / 7 - solid); gl.disable(gl.BLEND); this.settle(s);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(this.none);
    const q = this.use(this.copy), stamp = (s, x, y) => { gl.bindTexture(gl.TEXTURE_2D, s.picture); gl.uniform4f(q.u("box"), x / w, y / h, (x + s.w) / w, (y + s.h) / h); gl.uniform2i(q.u("from"), x, y); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    stamp(ground, 0, 0);
    if (patch) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); stamp(patch, patch.x, patch.y);
      const u = this.use(this.lamp); for (const { x, y, c, big, soft } of craft.lamps) { gl.uniform1f(u.u("soft"), soft); gl.uniform3f(u.u("at"), x / L.W * 2 - 1, 1 - y / L.H * 2, k * big * Math.max(.8, Math.min(1.4, craft.span / 55))); gl.uniform3fv(u.u("c"), c); gl.drawArrays(gl.POINTS, 0, 1); } }
  }
}
globalThis.Press = Press;
})();
