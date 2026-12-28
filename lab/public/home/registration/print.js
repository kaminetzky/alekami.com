// The press: three plates, yellow, coral and blue, each a coverage between 0 and 1, multiplied on white paper.
// First the bars of the name go into a texture, one channel per ink (MAX blending: pieces of one ink melt together).
// Then one shader works out sun, land and flight path marker for every ink from its own camera and multiplies.
const PRINT = (function () {
  const PAPER = [247, 248, 245], INK = [[255, 204, 64], [255, 98, 122], [36, 86, 180]];
  // What grows on a quarter section: how often, and what each ink prints there.
  // 0 nothing, 1 the whole square, 2 the circle of a pivot, 5 strips.
  const CROPS = [[10, 1, 2, 0], [9, 2, 1, 0], [9, 1, 0, 2], [9, 2, 0, 0], [6, 0, 2, 0], [8, 1, 0, 0], [7, 0, 1, 0], [4, 0, 1, 2], [4, 1, 1, 2], [7, 0, 0, 2], [3, 1, 5, 0], [5, 0, 0, 1], [5, 1, 1, 0], [3, 1, 2, 2], [3, 0, 5, 0]];
  const BARS_V = `#version 300 es
    layout(location=0) in vec4 q0; layout(location=1) in vec4 q1; layout(location=2) in vec4 at; layout(location=3) in float ink; layout(location=4) in vec2 lean;
    uniform vec2 win; uniform float size;                              // window in pixels
    flat out vec3 e0, e1, e2, e3, tone;
    vec2 put(vec2 p) { p *= at.w; p += lean * p.yx; float c = cos(at.z), s = sin(at.z); return at.xy + vec2(p.x * c - p.y * s, p.x * s + p.y * c); }
    vec3 edge(vec2 a, vec2 b, float s) { vec2 n = normalize(vec2(a.y - b.y, b.x - a.x)) * s; return vec3(n, -dot(n, a)); }
    void main() {
      vec2 a = put(q0.xy), b = put(q0.zw), c = put(q1.xy), d = put(q1.zw);
      float s = sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
      e0 = edge(a, b, s); e1 = edge(b, c, s); e2 = edge(c, d, s); e3 = edge(d, a, s);
      tone = vec3(ink == 0., ink == 1., ink == 2.);
      vec2 lo = min(min(a, b), min(c, d)) - 1., hi = max(max(a, b), max(c, d)) + 1.;
      vec2 p = mix(lo, hi, vec2(gl_VertexID & 1, gl_VertexID >> 1)) / win;
      gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0, 1);
    }`;
  const BARS_F = `#version 300 es
    precision highp float; flat in vec3 e0, e1, e2, e3, tone; uniform vec2 win; out vec4 o;
    void main() {
      vec3 p = vec3(gl_FragCoord.x, win.y - gl_FragCoord.y, 1);
      o = vec4(tone * clamp(min(min(dot(e0, p), dot(e1, p)), min(dot(e2, p), dot(e3, p))) + .5, 0., 1.), 1);
    }`;
  const LAND_V = `#version 300 es
    void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0, 1); }`;
  const LAND_F = `#version 300 es
    precision highp float; precision highp int; precision highp sampler2D;
    uniform sampler2D bars, crops;
    uniform vec2 win, mid; uniform vec4 frame;                         // pixels; mid: where the road meets the horizon
    // trim: here the sheet is masked, whatever a plate does, because below it stand the links
    uniform vec3 ray[3], rayX[3], rayY[3];                             // the look of each plate: ray + x rayX + y rayY
    uniform vec4 lay[3];                                               // how the sheet lies: cos, sin, shift
    uniform vec3 mark[3];                                              // flight path marker: place, radius
    uniform vec2 pos; uniform ivec2 cell; uniform float high, sun, dots, haze, trim; uniform vec3 ink[3], paper;
    out vec4 o;
    const float FIELD = 2640., TAU = 6.2831853;
    float hash(ivec2 c) { uint h = uint(c.x) * 374761393u ^ uint(c.y) * 668265263u; h = (h ^ h >> 13) * 1274126177u; h ^= h >> 16; h *= 2246822519u; h ^= h >> 13; return float(h >> 8) / 16777216.; }
    float band(float p, float a, float b, float w) { return clamp((min(b, p + w * .5) - max(a, p - w * .5)) / w, 0., 1.); }
    // Round dots on a grid turned by the angle of the ink. Light tones print dots, dark ones leave holes.
    const vec2 ANGLE[3] = vec2[3](vec2(1, 0), vec2(.2588, .9659), vec2(.9659, .2588));
    float raster(float tone, vec2 a) {
      if (tone < .004) return 0.; if (tone > .996) return 1.;
      float w = 1. - 2. * tone, cut = .5 + .5 * w * (.715 + .285 * w * w);
      float slope = .25 * length(sin(a)) * TAU / dots;
      return clamp((.5 + .25 * (cos(a.x) + cos(a.y)) - cut) / max(slope, .5 / dots) + .5, 0., 1.);
    }
    // What ink i prints on the ground along the look d, seen through a spot "wide" pixels across.
    // far: how much of the field has melted into the distance. ew: the roads that run towards the sun.
    const vec2 MELT[3] = vec2[3](vec2(1.1, 2.4), vec2(.7, 2.), vec2(2., 3.2));      // in rows of dots a field is high
    float field(int i, vec3 d, float wide, out float far, out float ew) {
      float k = high / -d.z, kk = k / -d.z;
      vec2 g = d.xy * k, gx = (rayX[i].xy * -d.z + d.xy * rayX[i].z) * kk, gy = (rayY[i].xy * -d.z + d.xy * rayY[i].z) * kk;
      vec2 foot = vec2(length(vec2(gx.x, gy.x)), length(vec2(gx.y, gy.y)));
      far = 1. - smoothstep(MELT[i].x, MELT[i].y, FIELD / max(foot.x, foot.y) / dots); foot *= wide;
      g += pos; vec2 c = floor(g / FIELD), q = g - c * FIELD; ivec2 n = ivec2(c) + cell;
      // Every mile a road, half way a narrow track.
      vec2 a = vec2((n.x & 1) == 0 ? 40. : 14., (n.y & 1) == 0 ? 46. : 14.), b = FIELD - vec2((n.x & 1) == 0 ? 14. : 40., (n.y & 1) == 0 ? 14. : 46.);
      // Spots that see half a field or more see its mean.
      ew = mix(band(q.y, a.y, b.y, foot.y), .977, smoothstep(.15, .5, foot.y / FIELD));
      if (far == 1. && i != 2) return 0.;
      // Yellow and coral break up into dots. The dark ink would leave crumbs, so its fields shrink until they are gone, with clean edges.
      // How much is worked out once for each field, at its middle, so that a square stays a square.
      vec2 m = (c + .5) * FIELD - pos;
      float less = i == 2 ? 1. - smoothstep(MELT[2].x, MELT[2].y, FIELD * high / (dot(m, m) * length(rayX[i])) / dots) : 0., in_ = less * 1320.;
      if (less == 1.) return 0.;
      float square = band(q.x, a.x + in_, b.x - in_, foot.x) * (i == 2 ? band(q.y, a.y + in_, b.y - in_, foot.y) : ew);
      int crop = int(texelFetch(crops, ivec2(int(hash(n + ivec2(7, 1111)) * 128.), 0), 0)[i] * 255. + .5);
      if (crop == 1) return square;
      if (crop == 2) { vec2 r = q - (a + b) * .5; float l = length(r) + 1e-3; return min(square, clamp((1262. * (1. - less) - l) * l / (wide * length(vec2(dot(r, gx), dot(r, gy)))) + .5, 0., 1.)); }
      if (crop == 5) { float s = 0.; for (float z = 0.; z < 4.; z++) s += band(q.y, a.y + z * 646., a.y + z * 646. + 323., foot.y); return s * band(q.x, a.x, b.x, foot.x); }
      return 0.;
    }
    float land(int i, vec3 d, vec2 p) {
      float far, ew, away, side, tone = field(i, d, 1., far, ew);
      if (far == 0. || i == 2) return tone;
      // Far away the fields melt into gold: solid yellow, coral dots that shrink towards the light. The dots are printed whole:
      // each one takes its size once, from the ground its cell covers, so no edge of a field ever cuts through it.
      vec2 t = ANGLE[i], u = vec2(-t.y, t.x), a = vec2(dot(p, t), dot(p, u)), k = floor(a / dots + .5) * dots, m = k.x * t + k.y * u - mid;
      vec3 e = ray[i] + rayX[i] * m.x + rayY[i] * m.y; e.z = min(e.z, -1e-5);
      float full = field(i, e, dots, away, side), low = clamp(-e.z / haze, 0., 1.), gold = i == 0 ? 1. : max(0., .54 * low - .04);
      return mix(tone, raster(mix(full, gold, away), a * TAU / dots), smoothstep(0., .35, far)) * mix(1., ew, far);
    }
    void main() {
      vec2 p = vec2(gl_FragCoord.x, win.y - gl_FragCoord.y), m = p - mid;
      vec3 name = texelFetch(bars, ivec2(gl_FragCoord.xy), 0).rgb, c = paper;
      for (int i = 0; i < 3; i++) {
        float full = name[i];
        vec2 s = m - lay[i].zw; s = vec2(s.x * lay[i].x + s.y * lay[i].y, s.y * lay[i].x - s.x * lay[i].y) + mid;
        float in_ = clamp(min(min(s.x - frame.x, frame.z - s.x), min(s.y - frame.y, frame.w - s.y)) + .5, 0., 1.) * clamp(trim - p.y + .5, 0., 1.);
        if (in_ > 0. && full < 1.) {
          vec3 d = ray[i] + rayX[i] * m.x + rayY[i] * m.y;
          float ground = clamp(.5 - d.z / length(vec2(rayX[i].z, rayY[i].z)), 0., 1.), t = 0.;
          if (ground > 0.) { vec3 e = d; e.z = min(e.z, -1e-5); t = land(i, e, p) * ground; }
          if (ground < 1. && i < 2 && d.x > .1) {
            // The sun stands due west on the horizon.
            vec2 z = d.yz / d.x; float l = length(z) + 1e-5;
            vec2 w = z / l, zx = (rayX[i].yz - z * rayX[i].x) / d.x, zy = (rayY[i].yz - z * rayY[i].x) / d.x;
            t = max(t, clamp((sun - l) / length(vec2(dot(w, zx), dot(w, zy))) + .5, 0., 1.) * (1. - ground));
          }
          full = max(full, t * in_);
        }
        vec2 f = abs(p - mark[i].xy); float r = mark[i].z;
        if (r > 0. && max(f.x, f.y) < r * 3.) {
          float thin = r * .13, ring = thin - abs(length(f) - r), wing = min(thin - f.y, min(r * 2.5 - f.x, f.x - r)), fin = p.y > mark[i].y ? -9. : min(thin - f.x, min(r * 1.9 - f.y, f.y - r));
          full = max(full, clamp(max(ring, max(wing, fin)) + .5, 0., 1.));
        }
        c *= mix(vec3(1), ink[i], full);
      }
      o = vec4(c, 1);
    }`;

  function press(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
    if (!gl) return null;
    const compile = (v, f) => {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) || p && "link");
      const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[n] = gl.getUniformLocation(p, n); }
      return { p, u };
    };
    const bars = compile(BARS_V, BARS_F), land = compile(LAND_V, LAND_F);
    const table = new Uint8Array(128 * 4), sum = CROPS.reduce((a, c) => a + c[0], 0);
    for (let i = 0; i < 128; i++) { let k = (i + .5) / 128 * sum, n = 0; while (k > CROPS[n][0]) k -= CROPS[n++][0]; table.set(CROPS[n].slice(1), i * 4); }
    const texture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
    const crops = texture(); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 128, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, table);
    const plate = texture(), target = gl.createFramebuffer();
    const vao = gl.createVertexArray(), still = gl.createBuffer(), moving = gl.createBuffer(), none = gl.createVertexArray();
    let count = 0;
    return {
      gl,
      size(w, h) {
        canvas.width = w; canvas.height = h;
        gl.bindTexture(gl.TEXTURE_2D, plate); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, plate, 0);
      },
      // shapes: 9 numbers a piece, four corners in letter heights and the ink.
      cut(shapes) {
        count = shapes.length / 9; gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, still); gl.bufferData(gl.ARRAY_BUFFER, shapes, gl.STATIC_DRAW);
        [[0, 4, 0], [1, 4, 16], [3, 1, 32]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); gl.vertexAttribDivisor(i, 1); });
        gl.bindBuffer(gl.ARRAY_BUFFER, moving); gl.bufferData(gl.ARRAY_BUFFER, count * 24, gl.DYNAMIC_DRAW);
        [[2, 4, 0], [4, 2, 16]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, o); gl.vertexAttribDivisor(i, 1); });
      },
      // where: x, y, turn, letter height and lean of every piece, in pixels. v: everything the land needs.
      pull(where, v) {
        const w = canvas.width, h = canvas.height;
        gl.viewport(0, 0, w, h);
        gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(bars.p); gl.uniform2f(bars.u.win, w, h);
        gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, moving); gl.bufferSubData(gl.ARRAY_BUFFER, 0, where);
        gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.useProgram(land.p); gl.bindVertexArray(none);
        const u = land.u;
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, plate); gl.uniform1i(u.bars, 0);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, crops); gl.uniform1i(u.crops, 1); gl.activeTexture(gl.TEXTURE0);
        gl.uniform2f(u.win, w, h); gl.uniform2fv(u.mid, v.mid); gl.uniform4fv(u.frame, v.frame);
        gl.uniform3fv(u.ray, v.ray); gl.uniform3fv(u.rayX, v.rayX); gl.uniform3fv(u.rayY, v.rayY); gl.uniform4fv(u.lay, v.lay); gl.uniform3fv(u.mark, v.mark);
        gl.uniform2fv(u.pos, v.pos); gl.uniform2iv(u.cell, v.cell); gl.uniform1f(u.high, v.high); gl.uniform1f(u.sun, v.sun); gl.uniform1f(u.dots, v.dots); gl.uniform1f(u.haze, v.haze); gl.uniform1f(u.trim, v.trim);
        gl.uniform3fv(u.ink, INK.flat().map(c => c / 255)); gl.uniform3fv(u.paper, PAPER.map(c => c / 255));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    };
  }
  return { press };
})();
