// A thin layer over WebGL2: textures, and passes that write into them.
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray;
`;

export function createGPU(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl || !gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) return null;
  const F = { rgba16f: [gl.RGBA16F, gl.RGBA, gl.FLOAT], rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE] };
  const programs = {}, buffers = new Map(), side = gl.getExtension("KHR_parallel_shader_compile"), empty = gl.createVertexArray();
  let ids = 0;
  { // some drivers promise half floats and then cannot draw into them
    const t = tex({ w: 4, h: 4, format: "rgba16f" }); target([t]); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; drop(t); if (!ok && !gl.isContextLost()) return null;
  }

  function program(name, fs, vs) {
    const p = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => { const s = gl.createShader(type); gl.shaderSource(s, HEAD + src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); programs[name] = { p, sh, u: null };
  }
  // True when every program is compiled. Asking earlier would make the page wait.
  const ready = () => !side || Object.values(programs).every(q => q.u || gl.getProgramParameter(q.p, side.COMPLETION_STATUS_KHR));
  function finish() {
    for (const [name, q] of Object.entries(programs)) if (!q.u) {
      if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) { if (gl.isContextLost()) return false; throw new Error(name + ": " + (q.sh.map(s => gl.getShaderInfoLog(s)).join("\n") || gl.getProgramInfoLog(q.p))); }
      q.u = {};
      for (let i = 0, n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(q.p, i), key = a.name.replace("[0]", ""); q.u[key] = { at: gl.getUniformLocation(q.p, a.name), type: a.type }; }
    }
    return true;
  }

  function tex({ w, h, d, layers, levels = 1, format, filter, wrap, data }) {
    const kind = d ? gl.TEXTURE_3D : layers ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t = { id: ++ids, kind, w, h, d, layers, at: gl.createTexture(), format };
    gl.bindTexture(kind, t.at);
    if (kind === gl.TEXTURE_2D) gl.texStorage2D(kind, levels, F[format][0], w, h); else gl.texStorage3D(kind, levels, F[format][0], w, h, d || layers);
    const f = filter === "nearest" ? gl.NEAREST : gl.LINEAR, r = wrap === "repeat" ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : f); gl.texParameteri(kind, gl.TEXTURE_MAG_FILTER, f);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, ...(d ? [gl.TEXTURE_WRAP_R] : [])]) gl.texParameteri(kind, k, r);
    if (data) gl.texSubImage2D(kind, 0, 0, 0, w, h, F[format][1], F[format][2], data);
    return t;
  }
  function drop(t) { gl.deleteTexture(t.at); for (const [k, b] of buffers) if (k.split(",").some(x => +x.split(":")[0] === t.id)) { gl.deleteFramebuffer(b); buffers.delete(k); } }
  function mips(t) { gl.bindTexture(t.kind, t.at); gl.generateMipmap(t.kind); }

  function target(list, layer = 0) {
    const key = list.map(t => t.id + ":" + layer).join(); let b = buffers.get(key);
    if (b) { gl.bindFramebuffer(gl.FRAMEBUFFER, b); return; }
    buffers.set(key, b = gl.createFramebuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, b);
    list.forEach((t, i) => t.kind === gl.TEXTURE_2D ? gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t.kind, t.at, 0) : gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, t.at, 0, layer));
    gl.drawBuffers(list.map((t, i) => gl.COLOR_ATTACHMENT0 + i));
  }

  let points = null; // the one buffer for lamps
  function pass(name, { to, layer, u, view, blend, clear, vertices, attrs, count }) {
    const q = programs[name], list = to && (Array.isArray(to) ? to : [to]);
    if (list) target(list, layer); else gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const [x, y, w, h] = view || [0, 0, list ? list[0].w : canvas.width, list ? list[0].h : canvas.height];
    gl.viewport(x, y, w, h); gl.useProgram(q.p);
    if (clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    let unit = 0;
    for (const k in q.u) {
      const { at, type } = q.u[k], v = u[k];
      if (type === gl.FLOAT) gl.uniform1f(at, v); else if (type === gl.FLOAT_VEC2) gl.uniform2fv(at, v); else if (type === gl.FLOAT_VEC3) gl.uniform3fv(at, v); else if (type === gl.FLOAT_VEC4) gl.uniform4fv(at, v);
      else if (type === gl.FLOAT_MAT3) gl.uniformMatrix3fv(at, false, v); else { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(v.kind, v.at); gl.uniform1i(at, unit++); }
    }
    if (blend) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); } else gl.disable(gl.BLEND);
    if (!vertices) { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); return; }
    if (!points) { points = { vao: gl.createVertexArray(), buf: gl.createBuffer() }; }
    gl.bindVertexArray(points.vao); gl.bindBuffer(gl.ARRAY_BUFFER, points.buf); gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW, 0, count * attrs.reduce((a, b) => a + b));
    let o = 0; const stride = attrs.reduce((a, b) => a + b) * 4;
    attrs.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, o); o += n * 4; });
    gl.drawArrays(gl.POINTS, 0, count);
  }
  return { gl, program, ready, finish, tex, drop, mips, pass };
}
