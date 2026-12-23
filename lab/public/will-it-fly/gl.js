// Small WebGL2 helpers: programs that compile without blocking, float targets that work on phones.

export const QUAD = `#version 300 es
void main(){ vec2 p = vec2(float((gl_VertexID<<1)&2), float(gl_VertexID&2)); gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;

export function openGL(canvas) {
  const gl = canvas.getContext("webgl2", {
    alpha: false, antialias: false, depth: false, stencil: false,
    powerPreference: "high-performance", preserveDrawingBuffer: false,
  });
  if (!gl) return null;
  const full = !!gl.getExtension("EXT_color_buffer_float");
  const half = full || !!gl.getExtension("EXT_color_buffer_half_float");
  if (!half) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.disable(gl.DEPTH_TEST);

  const ctx = { gl, full, parallel, float32: false };

  // Can this machine really render to 32 bit floats, three targets at once?
  if (full) {
    const t = makeTarget(gl, 4, 4, 3, gl.RGBA32F, gl.FLOAT);
    ctx.float32 = t.ok;
    t.dispose();
  }
  const t16 = makeTarget(gl, 4, 4, 3, gl.RGBA16F, gl.HALF_FLOAT);
  const ok16 = t16.ok;
  t16.dispose();
  if (!ok16) return null;
  ctx.cuts = cutsHalfFloats(ctx);
  return ctx;
}

// Writes a number three quarters of the way between two half floats and looks which one comes back.
function cutsHalfFloats(ctx) {
  const { gl } = ctx;
  const p = program(ctx, QUAD, `#version 300 es
precision highp float; uniform float v; out vec4 o; void main(){ o = vec4(v); }`, "round");
  const t = makeTarget(gl, 1, 1, 1, gl.RGBA16F, gl.HALF_FLOAT), px = new Float32Array(4);
  const u = p.use();
  gl.viewport(0, 0, 1, 1);
  gl.uniform1f(u.v, 1 + 0.75 / 1024);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px);
  t.dispose();
  return px[0] < 1.0005;
}

export function makeTexture(gl, w, h, internal, format, type, data, filter) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data || null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter || gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

export function makeTarget(gl, w, h, count, internal, type, filter) {
  const fbo = gl.createFramebuffer();
  const tex = [];
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  const bufs = [];
  for (let i = 0; i < count; i++) {
    const t = makeTexture(gl, w, h, internal, gl.RGBA, type, null, filter);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
    tex.push(t);
    bufs.push(gl.COLOR_ATTACHMENT0 + i);
  }
  gl.drawBuffers(bufs);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.clearColor(0, 0, 0, 0);
  if (ok) gl.clear(gl.COLOR_BUFFER_BIT);
  return {
    fbo, tex, w, h, ok,
    dispose() { tex.forEach((t) => gl.deleteTexture(t)); gl.deleteFramebuffer(fbo); },
  };
}

// Compiles at once, checks later, so that the driver can work in parallel.
export function program(ctx, vs, fs, name) {
  const { gl } = ctx;
  const mk = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  };
  const v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs), p = gl.createProgram();
  gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p);
  const loc = {};
  const out = {
    p, name, checked: false,
    ready() {
      if (out.checked) return true;
      return ctx.parallel ? gl.getProgramParameter(p, ctx.parallel.COMPLETION_STATUS_KHR) : true;
    },
    use() {
      if (!out.checked) {
        out.checked = true;
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
          throw new Error(name + ": " + (gl.getShaderInfoLog(v) || "") + (gl.getShaderInfoLog(f) || "") + gl.getProgramInfoLog(p));
        }
        const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) {
          const u = gl.getActiveUniform(p, i).name.replace(/\[0\]$/, "");
          loc[u] = gl.getUniformLocation(p, u);
        }
      }
      gl.useProgram(p);
      return loc;
    },
  };
  return out;
}

export function bind(gl, unit, tex, location) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.uniform1i(location, unit);
}
