// The painter: it turns what is in the picture (scene.js) into numbers for the graphics chip (shaders.js).
import { LAPSE, SPEED, SUN, drift, place } from "./plan.js";
import { CRAFT, FULL, SOCK, SPARK, TRAIL } from "./shaders.js";
import { hex, noise, skyTable, trees } from "./sky.js";

const MANY = 260, UNITS = { uAir: 0, uRamp: 1, uNoise: 2, uLand: 3 };

export function painter(gl) {
  const deep = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");

  // Compile everything first and ask later, so that the browser can do it side by side.
  const programs = [TRAIL, CRAFT, SPARK, SOCK, FULL].map(code => {
    const p = gl.createProgram(), parts = code.map((source, i) => {
      const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
      gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); return s;
    });
    gl.linkProgram(p); return { p, parts, at: {} };
  });
  const set = (q, values = {}) => {                                        // one number or a list of numbers for every name
    gl.useProgram(q.p);
    for (const k in values) { const v = values[k], at = q.at[k] ??= gl.getUniformLocation(q.p, k); v.length ? gl[`uniform${v.length}fv`](at, v) : gl.uniform1f(at, v); }
  };
  for (const q of programs) {
    if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(q.parts.map(s => gl.getShaderInfoLog(s)).join("\n"));
    gl.useProgram(q.p); for (const k in UNITS) gl.uniform1i(gl.getUniformLocation(q.p, k), UNITS[k]);
  }
  const [trail, craft, spark, sock, full] = programs;

  const texture = (unit, min, wrap) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const air = texture(UNITS.uAir, gl.LINEAR, gl.CLAMP_TO_EDGE), frame = gl.createFramebuffer();
  texture(UNITS.uRamp, gl.LINEAR, gl.CLAMP_TO_EDGE); texture(UNITS.uLand, gl.LINEAR, gl.CLAMP_TO_EDGE); texture(UNITS.uNoise, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise(256)); gl.generateMipmap(gl.TEXTURE_2D);

  // One list for each kind of thing, some groups of four numbers for every piece, all of it drawn in one go.
  const list = (q, groups) => {
    const vao = gl.createVertexArray(), b = gl.createBuffer(), n = groups * 4, data = new Float32Array(n * MANY); let count = 0;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    for (let i = 0; i < groups; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, n * 4, i * 16); gl.vertexAttribDivisor(i, 1); }
    return {
      add(...v) { if (count < MANY) data.set(v, count++ * n); },
      draw(values) {
        set(q, values); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, count * n), gl.DYNAMIC_DRAW);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); count = 0;
      },
    };
  };
  const trails = list(trail, 4), crafts = list(craft, 2), sparks = list(spark, 2), empty = gl.createVertexArray();
  const table = new Float32Array(256 * 2 * 4).fill(1);
  let V, w = 0, h = 0, px = 1, land = [0, 1, 0], sun, toSun, shown = -1;

  const right = u => { const n = Math.hypot(u[0], u[2]) || 1; return [u[2] / n, -u[0] / n]; };      // where the right wing points

  // The trail of one flight between both ends of its line. made and done are the ages there, in seconds of the world.
  function trailOf(f, fade, made, done) {
    const p = V.see(...drift(f, 0, made)), q = V.see(...drift(f, f.len, Math.max(0, done))), [rx, rz] = right(f.u);
    const a = V.see(...f.a), side = V.see(f.a[0] - rx * 40, f.a[1], f.a[2] - rz * 40), x = q[0] - p[0], y = q[1] - p[1];
    const pair = Math.abs((side[0] - a[0]) * y - (side[1] - a[1]) * x) / (Math.hypot(x, y) || 1) / (40 * a[2]);     // the two streams seen at an angle
    trails.add(p[0], p[1], q[0], q[1], p[2], q[2], f.len, pair, made, done, -9, -10, f.seed * .617 % 1, fade, 1e5, 380 + 60 * (f.seed * .37 % 1));
  }
  // The aircraft with the short trail that it draws where the air is dry, and the sunlight that flashes off its round body when the
  // body lies across the direction half way between the eye and the Sun. Returns that light, which is painted last.
  function craftOf(f, show, flare, made, done) {
    const s = made * SPEED, back = 800, at = place(f, s), c = V.see(...at), near = c[2] / V.scale;
    if (near < .34 || c[0] < -30 || c[0] > V.W + 30 || c[1] < -30 || c[1] > V.hor) return;
    const on = Math.min(1, (near - .34) * 4) * show, [rx, rz] = right(f.u);
    const nose = V.see(...place(f, s + 1)), wing = V.see(at[0] + rx, at[1], at[2] + rz), tail = V.see(...place(f, s - back));
    trails.add(tail[0], tail[1], c[0], c[1], tail[2], c[2], back, 1, back / SPEED, 0, done, made, f.seed * .317 % 1, .8 * on, .8, 300);
    crafts.add(c[0], c[1], nose[0] - c[0], nose[1] - c[1], wing[0] - c[0], wing[1] - c[1], on, 0);
    const far = Math.hypot(...at), half = toSun.map((v, i) => v - at[i] / far), tilt = half.reduce((sum, v, i) => sum + v * f.u[i], 0) / Math.hypot(...half);
    const flash = Math.exp(-((tilt / .045) ** 2)) + 1.2 * flare, size = Math.min(1.3, near);
    return [c[0], c[1], (.8 + .5 * flash) * size, (.16 + .9 * flash) * on * size, 1, .87, .68, 5];
  }

  return {
    size(v, W, H) {                                                        // W and H in device pixels
      V = v; w = W; h = H; px = W / v.W;
      const az = SUN - v.look, unit = Math.min(1.5, Math.max(.8, v.H / 900)) * px, high = Math.ceil(30 * unit);
      sun = v.far(SUN, -.06) || [v.W, v.H * 1.1]; toSun = [Math.sin(az) * .9976, -.0698, Math.cos(az) * .9976];
      land = [v.hor + 1 - high / px, high / px, v.hor];
      gl.activeTexture(gl.TEXTURE0 + UNITS.uAir); gl.texImage2D(gl.TEXTURE_2D, 0, deep ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, deep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, air, 0);
      gl.activeTexture(gl.TEXTURE0 + UNITS.uLand); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, w, high, 0, gl.RG, gl.UNSIGNED_BYTE, trees(w, high, unit, v.sock * px));
    },
    // what scene.js says, at that second
    paint({ flights, stars, lines, sock: { x, top, foot, m, cloth }, dusk }, now) {
      if (Math.abs(dusk - shown) > .002) {
        shown = dusk; gl.activeTexture(gl.TEXTURE0 + UNITS.uRamp);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 256, 2, 0, gl.RGBA, gl.FLOAT, skyTable(dusk, table));
      }
      const common = { uRes: [V.W, V.H], uPx: px, uGold: [1.10 - .06 * dusk, .92 - .12 * dusk, .64 - .10 * dusk] }, glints = [];
      for (const s of stars) sparks.add(...s);
      for (const [a, b, c, d, on] of lines) trails.add(a, b, c, d, 1, 1, 1, 0, 1, 1, 0, 0, 0, on, -1, 1);
      for (const { f, fade, show, flare } of flights) {
        const made = (now - f.t0) * LAPSE, done = (now - f.t1) * LAPSE;
        if (made > 0 && fade > 0) trailOf(f, fade, made, done);
        const light = craftOf(f, show, flare, made, done); if (light) glints.push(light);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      sparks.draw(common);
      trails.draw({ ...common, uSlim: V.slim, uSun: [sun[0], sun[1]], uSpan: [V.W * .55, V.H * 1.3], uRose: [1 - .08 * dusk, .64 - .09 * dusk, .55 - .03 * dusk], uShade: [.58, .44, .52] });
      crafts.draw(common);
      for (const g of glints) sparks.add(...g); sparks.draw(common);
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      set(full, { uRes: common.uRes, uMid: [V.cx, V.cy], uAz: [Math.sin(SUN - V.look), Math.cos(SUN - V.look)], uCam: [V.f, Math.cos(V.pitch), Math.sin(V.pitch)], uGround: land });
      gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND);
      set(sock, { uRes: common.uRes, uPx: px, uBox: [x - 2 * m, top - m, x + 4 * m, foot], uPole: [x, top, foot, m] });
      gl.uniform2fv(sock.at.uCloth ??= gl.getUniformLocation(sock.p, "uCloth"), cloth);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
    },
    // the colour in the middle of the upper edge, for the bars of the browser
    edge() {
      const up = V.pitch + Math.atan(V.cy / V.f), i = 256 + Math.round(255 * Math.sqrt(Math.min(1, up / (Math.PI / 2))));
      return hex([...table.subarray(i * 4, i * 4 + 3)]);
    },
  };
}
