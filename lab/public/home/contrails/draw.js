// The painter: it turns what is in the picture (scene.js) into numbers for the graphics chip (shaders.js).
import { SPEED, SUN, drift, place } from "./plan.js";
import { CRAFT, FULL, SKY, SOCK, SPARK, TRAIL } from "./shaders.js";
import { hex, noise, skyTable, trees } from "./sky.js";

const MANY = 260, UNITS = { uAir: 0, uRamp: 1, uNoise: 2, uLand: 3, uSky: 4 };

export function painter(gl) {
  const deep = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");

  // Compile everything first and ask later, so that the browser can do it side by side.
  const programs = [TRAIL, CRAFT, SPARK, SOCK, SKY, FULL].map(code => {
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
  const [trail, craft, spark, sock, sky, full] = programs;

  const texture = (unit, min, wrap) => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const air = texture(UNITS.uAir, gl.LINEAR, gl.CLAMP_TO_EDGE), frame = gl.createFramebuffer(), back = texture(UNITS.uSky, gl.LINEAR, gl.CLAMP_TO_EDGE), behind = gl.createFramebuffer();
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
  const trails = list(trail, 5), crafts = list(craft, 2), sparks = list(spark, 2), empty = gl.createVertexArray();
  const table = new Float32Array(256 * 2 * 4).fill(1);
  let V, w = 0, h = 0, px = 1, half = [1, 1], land, sun, toSun, shown = -1;

  const right = u => { const n = Math.hypot(u[0], u[2]) || 1; return [u[2] / n, -u[0] / n]; };      // where the right wing points

  // The trail of one flight between both ends of its line. made and done are the ages there, in seconds of the world.
  // over is the flight that draws the same stroke anew: its wake takes the old ice away, as it does when an aircraft crosses thin cloud.
  function trailOf(f, fade, made, done, over, now) {
    const p = V.see(...drift(f, 0, made)), q = V.see(...drift(f, f.len, Math.max(0, done))), [rx, rz] = right(f.u);
    const a = V.see(...f.a), side = V.see(f.a[0] - rx * 40, f.a[1], f.a[2] - rz * 40), x = q[0] - p[0], y = q[1] - p[1];
    const pair = Math.abs((side[0] - a[0]) * y - (side[1] - a[1]) * x) / (Math.hypot(x, y) || 1) / (40 * a[2]);     // the two streams seen at an angle
    let gone = [-1, -1, 0, 0]; if (over) { gone = [now - over.t0, now - over.t1, 0, 0]; if (f.u[0] * over.u[0] + f.u[2] * over.u[2] < 0) gone = [gone[1], gone[0], 0, 0]; }
    trails.add(p[0], p[1], q[0], q[1], p[2], q[2], f.len, pair, made, done, -9, -10, f.seed * .617 % 1, fade, 1e5, 380 + 60 * (f.seed * .37 % 1), ...gone);
  }
  // The aircraft with the short trail that it draws where the air is dry, and the sunlight that flashes off its round body when the
  // body lies across the direction half way between the eye and the Sun. Returns that light, which is painted last.
  function craftOf(f, show, flare, made, done) {
    const s = made * SPEED, stub = 260, at = place(f, s), c = V.see(...at), near = c[2] / V.scale, rim = 30 + stub * c[2];
    if (near < .3 || c[0] < -rim || c[0] > V.W + rim || c[1] < -rim || c[1] > V.hor) return;
    const on = Math.min(1, (near - .3) * 3) * show, [rx, rz] = right(f.u);
    const nose = V.see(...place(f, s + 1)), wing = V.see(at[0] + rx, at[1], at[2] + rz), tail = V.see(...place(f, s - stub));
    trails.add(tail[0], tail[1], c[0], c[1], tail[2], c[2], stub, 1, stub / SPEED, 0, done, made, f.seed * .317 % 1, .62 * on * Math.min(1, Math.max(0, (63 * c[2] - 5) / 5)), .21, 300, -1, -1, 0, 0);
    // Seen at a slant the wings do not stand square to the way it flies. That is right, but it looks broken: most of the slant goes.
    const x = nose[0] - c[0], y = nose[1] - c[1], k = .75 * ((wing[0] - c[0]) * x + (wing[1] - c[1]) * y) / (x * x + y * y || 1);
    crafts.add(c[0], c[1], x, y, wing[0] - c[0] - k * x, wing[1] - c[1] - k * y, on, 0);
    const far = Math.hypot(...at), mid = toSun.map((v, i) => v - at[i] / far), tilt = mid.reduce((sum, v, i) => sum + v * f.u[i], 0) / Math.hypot(...mid);
    const flash = Math.exp(-((tilt / .045) ** 2)) + 1.3 * flare, size = Math.min(2, Math.max(.55, 63 * c[2] / 9));
    const light = [[c[0], c[1], (.75 + .55 * flash) * size, (.14 + .9 * flash) * on * Math.min(1, near), 1, .87, .68, 5]];
    if (flare > .02) light.push([c[0], c[1], 4.4 * size, 1.1 * flare * on, 1, .80, .52, 4]);
    return light;
  }

  return {
    size(v, W, H) {                                                        // W and H in device pixels
      V = v; w = W; h = H; px = W / v.W; half = [Math.ceil(w / 2), Math.ceil(h / 2)]; shown = -1;
      const az = SUN - v.look, unit = Math.min(1.5, Math.max(.8, v.H / 900)), high = Math.ceil(32 * unit * px);
      sun = v.far(SUN, -.06) || [v.W, v.H * 1.1]; toSun = [Math.sin(az) * .9976, -.0698, Math.cos(az) * .9976];
      land = [v.hor + 1 - high / px, high / px, v.hor, unit];
      const image = (unit, ...a) => { gl.activeTexture(gl.TEXTURE0 + UNITS[unit]); gl.texImage2D(gl.TEXTURE_2D, 0, ...a); };
      const target = (f, t) => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); };
      image("uAir", deep ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, deep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null); target(frame, air);
      image("uSky", gl.RGB10_A2, ...half, 0, gl.RGBA, gl.UNSIGNED_INT_2_10_10_10_REV, null); target(behind, back);
      image("uLand", gl.RG8, w, high, 0, gl.RG, gl.UNSIGNED_BYTE, trees(w, high, unit * px, v.sock * px));
    },
    // what scene.js says, at that second
    paint({ flights, stars, lines, sock: { x, top, foot, m, cloth }, dusk }, now) {
      const uRes = [V.W, V.H], az = SUN - V.look, common = { uRes, uPx: px, uGold: [1.10 - .06 * dusk, .92 - .12 * dusk, .64 - .10 * dusk] }, glints = [];
      if (Math.abs(dusk - shown) > .002) {                                 // the sky itself, twice a second at first and seldom later
        shown = dusk; gl.activeTexture(gl.TEXTURE0 + UNITS.uRamp);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 256, 2, 0, gl.RGBA, gl.FLOAT, skyTable(dusk, table));
        gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, behind); gl.viewport(0, 0, ...half); gl.bindVertexArray(empty);
        set(sky, { uRes, uSize: half, uMid: [V.cx, V.cy], uAz: [Math.sin(az), Math.cos(az)], uCam: [V.f, Math.cos(V.pitch), Math.sin(V.pitch)] }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      for (const s of stars) sparks.add(...s);
      for (const [a, b, c, d, on] of lines) trails.add(a, b, c, d, 1, 1, 1, 0, 1, 1, 0, 0, 0, on, -1, 1, -1, -1, 0, 0);
      for (const { f, fade, show, flare, over } of flights) {
        const made = now - f.t0, done = now - f.t1;
        if (made > 0 && fade > 0) trailOf(f, fade, made, done, over, now);
        const light = craftOf(f, show, flare, made, done); if (light) glints.push(...light);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      sparks.draw(common);
      trails.draw({ ...common, uWide: [V.scale, 1], uSun: [sun[0], sun[1]], uSpan: [V.W * .55, V.H * 1.3], uRose: [1 - .08 * dusk, .64 - .09 * dusk, .55 - .03 * dusk], uShade: [.60, .455, .53] });
      crafts.draw(common);
      for (const g of glints) sparks.add(...g); sparks.draw(common);
      gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      set(full, { uRes, uSize: [w, h], uGround: land, uGlow: [sun[0], Math.max(150, V.W * .25), 1 - .45 * dusk] });
      gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.BLEND);
      set(sock, { uRes, uPx: px, uBox: [x - 2 * m, top - m, x + 4 * m, foot], uPole: [x, top, foot, m] });
      gl.uniform2fv(sock.at.uCloth ??= gl.getUniformLocation(sock.p, "uCloth"), cloth);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
    },
    // the colour of the sky at the upper edge, for the bars of the browser: x from 0 to 1. The same as in the shader.
    edge(x) {
      const X = (x * V.W - V.cx) / V.f, y = V.cy / V.f, c = Math.cos(V.pitch), s = Math.sin(V.pitch), Y = y * c + s, Z = c - y * s, az = Math.atan2(X, Z) - SUN + V.look;
      const i = Math.round(255 * Math.sqrt(Math.asin(Y / Math.hypot(X, Y, Z)) / (Math.PI / 2))) * 4, w = Math.exp(-2.6 * (1 - Math.cos(az)));
      return hex([0, 1, 2].map(k => table[i + k] * (1 - w) + table[1024 + i + k] * w));
    },
  };
}
