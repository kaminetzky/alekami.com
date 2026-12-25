// The picture. The air decides, row by row, what is seen; this only paints it. Everything on the way sideways stays put.
import { raster, setLine } from "./letters.js";
import { SUN } from "./scene.js";
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2D; precision highp int;
uniform sampler2D rows, name, plane;
uniform vec2 size;                          // the canvas in its own pixels
uniform float dpr, k, horizon, sunX, sunY, city, units, edge, seen, green, time, wide, settled;
uniform vec4 craft;                         // the aeroplane: left, top, width, height in CSS pixels
uniform vec3 cTop, cMid, cLow, cSun, cFoot, cName, cSea, cDeep, cPath, cSheen;
out vec4 color;
const float NAME = 1024.;
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 screen(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float hash(ivec2 p) { uint n = uint(p.x) * 374761393u + uint(p.y) * 668265263u; n = (n ^ (n >> 13)) * 1274126177u; return float(n ^ (n >> 16)) / 4294967296.; }
float noise(vec2 p) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + ivec2(1, 0)), f.x), mix(hash(i + ivec2(0, 1)), hash(i + ivec2(1)), f.x), f.y);
}
// One table entry for each CSS pixel of height: height on the city, direction in the sky, km to the water (0: none), km spent too low.
// Where water and sky meet between two entries, the sky entry holds the place, as a negative distance.
vec4 row(float y, out bool wet) {
  y = clamp(y, 0., float(textureSize(rows, 0).x - 2)); int i = int(y); float f = y - float(i);
  vec4 a = texelFetch(rows, ivec2(i, 0), 0), b = texelFetch(rows, ivec2(i + 1, 0), 0);
  bool wa = a.z > 0., wb = b.z > 0.; wet = wa;
  if (wa == wb) return mix(a, b, f);
  float cut = wa ? -b.z : -a.z; if (f < cut) return a; wet = wb; return b;
}
void main() {
  float x = gl_FragCoord.x, y = size.y - gl_FragCoord.y, cx = x / dpr;
  float roof = settled * smoothstep(180., 198., (horizon - y / dpr) / k), thin = mix(4.2, 1.8, roof); vec3 name3 = lin(cName), sky, water = vec3(0), sum = vec3(0);
  float up = y / dpr / horizon; sky = lin(up < .6 ? mix(cTop, cMid, up / .6) : mix(cMid, cLow, min(1., (up - .6) / .4)));
  bool wet; vec4 mid = row(y / dpr, wet);
  if (y / dpr > horizon - 30.) {
    // The sea in this lens: rows are far apart in distance, so waves are long level dashes that shrink towards the horizon.
    float far = max(mid.z, 6.) / edge, X = (cx - sunX) / k * far, Y = 1. / max(far, .1), soft = .05 / dpr + .02;
    float n = noise(vec2(X / 70. + 3.1 + time * .05, Y * 56. + time * .16)) * .6 + noise(vec2(X / 24. + 9., Y * 122. - time * .3)) * .4;
    float w = mix(60., 100. + 60. * (1. - far), wide) * far * (.45 + .55 * sqrt(seen));
    float path = smoothstep(0., soft, exp(-X * X / (w * w)) * (.3 + .32 * smoothstep(0., .25, seen)) - n + .03);
    float sheen = smoothstep(0., .05, noise(vec2(X / 160. + time * .03, Y * 70. + 7.)) * .6 + noise(vec2(X / 50. + 5., Y * 150. + time * .1)) * .4 - .7);
    water = mix(mix(lin(mix(cDeep, cSea, smoothstep(.3, 1., far))), lin(cSheen), sheen * .7), lin(cPath), path);
  }
  for (int q = 0; q < 4; q++) {
    float s = (y + (float(q) - 1.5) * .25) / dpr, h = .125 / dpr; bool wa, wb;
    vec4 a = row(s - h, wa), b = row(s + h, wb), e = (a + b) * .5; vec3 c;
    if (wa) c = water; else {
      c = sky; float R = ${SUN}. * k, dx = cx - sunX, dy = (e.y - sunY) * k;
      if (abs(dx) < R + 2.) {
        // Green light is bent about 16 arcseconds more than red, so for a second it is all that is left.
        float g = clamp((R - length(vec2(dx, dy - 3.6 * k))) * dpr + .5, 0., 1.); c = mix(c, vec3(.18, .92, .42), g * green);
        float r = clamp((R - length(vec2(dx, dy))) * dpr + .5, 0., 1.);
        c = mix(c, lin(mix(cFoot, cSun, smoothstep(-1., .55, dy / R))), r);
      }
    }
    if (!wa || a.z >= city) {
      float lo = min(a.x, b.x), hi = max(a.x, b.x);
      if (hi > 0. && lo < NAME) {
        float ink = 0.; for (int j = 0; j < 3; j++) { float v = floor(mix(lo, hi, (float(j) + .5) / 3.)); if (v >= 0. && v < NAME) ink += texelFetch(name, ivec2(int(x), int(v)), 0).r; }
        // Squeezed flat, a strip of city is thinner than the eye can hold. Once all is calm no stray strip hangs over the roofs.
        c = mix(c, name3, ink / 3. * (1. - smoothstep(thin, thin * 1.6, (hi - lo) / (2. * h) * k / NAME * units)) * (1. - roof * smoothstep(1.5, 3.5, e.w)));
      }
    }
    if (!wa) c = mix(c, sky, smoothstep(7., 11., e.w));   // light that stays low for too long is lost in the haze
    sum += c * .25;
  }
  vec2 p = (vec2(cx, y / dpr) - craft.xy) / craft.zw;
  if (p.x > 0. && p.x < 1. && p.y > 0. && p.y < 1.) sum = mix(sum, name3, textureLod(plane, vec2(p.x, 1. - p.y), log2(344. / craft.z / dpr)).r);
  color = vec4(screen(sum) + (hash(ivec2(gl_FragCoord.xy)) - .5) / 255., 1.);
}`;

// A Cessna 172 flying away to the right, 45 degrees off, so that the wing shows its span. Metres, from the left wing tip and the wheels.
const CRAFT = [
  [[1.0, 1.4], [2.8, .84], [5.7, .64], [6.7, .8], [7.1, 1.12], [6.7, 1.4], [5.6, 1.52], [5.05, 2.12], [3.7, 2.14], [2.95, 1.62], [1.5, 1.62]],
  [[.92, 1.5], [2.0, 1.5], [1.46, 2.72], [.98, 2.72]], [[0, 2.36], [4.1, 2.08], [5.1, 2.08], [8.9, 2.36], [8.9, 2.52], [5.1, 2.38], [4.1, 2.38], [0, 2.52]],
  [[.06, 1.4], [2.5, 1.4], [2.5, 1.58], [.06, 1.58]], [[4.3, .8], [4.46, .8], [2.6, 2.3], [2.44, 2.3]], [[4.8, .8], [4.96, .8], [6.86, 2.3], [6.7, 2.3]],
  [[3.9, .8], [4.1, .8], [3.44, .2], [3.24, .2]], [[4.6, .8], [4.8, .8], [5.1, .2], [4.9, .2]], [[3.1, 0], [3.56, 0], [3.56, .42], [3.1, .42]], [[4.78, 0], [5.24, 0], [5.24, .42], [4.78, .42]],
  [[5.86, .75], [6.02, .75], [6.02, .2], [5.86, .2]], [[5.74, .04], [6.14, .04], [6.14, .4], [5.74, .4]],
];
export const CRAFT_SIZE = [9.2, 2.8];

export function painter(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" }); if (!gl) return null;
  let at, name = null, plane, table, width = 0;
  const texture = (w, h, format, inner, type, data, filter) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); return t;
  };
  function begin() {
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program); at = {}; for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(program, i).name; at[u] = gl.getUniformLocation(program, u); }
    gl.bindVertexArray(gl.createVertexArray()); gl.uniform1i(at.rows, 0); gl.uniform1i(at.name, 1); gl.uniform1i(at.plane, 2);
    const w = 344, h = 112, s = w / CRAFT_SIZE[0], line = { x: 6, y0: 0, y1: 1, polys: CRAFT.map(p => p.map(c => [c[0] * s, c[1] / CRAFT_SIZE[1]])) };
    gl.activeTexture(gl.TEXTURE2); plane = texture(w, h, gl.RED, gl.R8, gl.UNSIGNED_BYTE, raster([line], w, h), gl.LINEAR); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    name = table = null; return true;
  }
  if (!begin()) return null;
  return {
    begin,
    // A new window: letters for this many pixels.
    resize(la, scene, dpr) {
      canvas.width = Math.round(la.W * dpr); canvas.height = Math.round(la.H * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
      let gap = 0; const lines = scene.lines.map(([text, a, b]) => { const l = setLine(text, Math.round((la.W - 2 * la.margin) * dpr)); l.x = Math.round(la.margin * dpr); l.y0 = a / scene.tall; l.y1 = b / scene.tall; gap ||= l.space && (l.x + l.space) / dpr; return l; });
      gl.activeTexture(gl.TEXTURE1); gl.deleteTexture(name); name = texture(canvas.width, 1024, gl.RED, gl.R8, gl.UNSIGNED_BYTE, raster(lines, canvas.width, 1024), gl.NEAREST);
      width = la.H + 2; gl.activeTexture(gl.TEXTURE0); gl.deleteTexture(table); table = texture(width, 1, gl.RGBA, gl.RGBA32F, gl.FLOAT, null, gl.NEAREST);
      return gap || la.W / 2;
    },
    draw(data, numbers, colors) {
      gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, 1, gl.RGBA, gl.FLOAT, data);
      gl.uniform2f(at.size, canvas.width, canvas.height);
      for (const n in numbers) if (at[n]) typeof numbers[n] === "number" ? gl.uniform1f(at[n], numbers[n]) : gl.uniform4fv(at[n], numbers[n]);
      for (const n in colors) { const u = at["c" + n[0].toUpperCase() + n.slice(1)]; if (u) gl.uniform3fv(u, colors[n]); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
