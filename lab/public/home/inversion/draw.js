// The picture. The air decides, row by row, what is seen; this only paints it. Everything on the way sideways stays put.
import { raster, setLine } from "./letters.js";
import { SUN } from "./scene.js";
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;
const FRAGMENT = `#version 300 es
precision highp float; precision highp sampler2D; precision highp int;
uniform sampler2D rows, name, plane, open;
uniform vec2 size;                          // the canvas in its own pixels
uniform float dpr, k, shore, sunX, sunY, city, units, seen, green, time, narrow, settled, breath, roof;
uniform vec4 craft;                         // the aeroplane: left, top, width, height in CSS pixels
uniform vec4 linkA, linkB;                  // where the two words lie: left, top, right, bottom
uniform vec4 hush[10];                      // slices too thin to be seen, see rows.js: no city from x to y and from z to w
uniform vec3 cTop, cMid, cLow, cSun, cFoot; // as on the screen, because they are blended there
uniform vec3 cName, cSea, cDeep, cPath, cCore, cSheen;   // as light
out vec4 color;
const float NAME = 1024.;
vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
vec3 screen(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float hash(ivec2 p) { uint n = uint(p.x) * 374761393u + uint(p.y) * 668265263u; n = (n ^ (n >> 13)) * 1274126177u; return float(n ^ (n >> 16)) / 4294967296.; }
float noise(vec2 p) {
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + ivec2(1, 0)), f.x), mix(hash(i + ivec2(0, 1)), hash(i + ivec2(1)), f.x), f.y);
}
// One table entry for each CSS pixel of height: see rows.js. Where water and sky meet between two entries, one of them holds the place.
vec4 row(float y, out bool wet) {
  y = clamp(y, 0., float(textureSize(rows, 0).x - 2)); int i = int(y); float f = y - float(i);
  vec4 a = texelFetch(rows, ivec2(i, 0), 0), b = texelFetch(rows, ivec2(i + 1, 0), 0);
  bool wa = a.z > 0., wb = b.z > 0.; wet = wa;
  if (wa == wb) return mix(a, b, f);
  float cut = wa ? -b.z : -a.z; if (f < cut) return a; wet = wb; return b;
}
float away(vec4 r, vec2 p) { return smoothstep(16., 56., length(max(max(r.xy - p, p - r.zw), 0.))); }
// The sea in this lens is a stack of swells, close together at the horizon and wider apart towards us. On each lie dashes:
// lenses, thick where the noise is far below the cover, gone where it is above. x: is there one here, y: a number for the swell.
vec2 dash(float X, float R, float space, int seed, float lam, float warp, float cover, float drift, float most) {
  float q = R + warp * (noise(vec2(X / lam * .45 + float(seed), R * .4 + time * .07)) - .5) * 2. + float(seed) * 7.3; int i = int(floor(q));
  float f = fract(q) - .5 + (hash(ivec2(i, seed + 3)) - .5) * .3;
  float n = noise(vec2(X / lam + hash(ivec2(i, seed)) * 977. + time * drift * (hash(ivec2(i, seed + 5)) - .5), float(i) * 3.7 + time * .22)) * .72
          + noise(vec2(X / lam * 3.1 + hash(ivec2(i, seed + 1)) * 977., float(i) * 5.1 + time * .5)) * .28;
  float t = most * (1. - exp(-max(0., cover - n) * 4.)) * space;
  return vec2(clamp(min(t, t / 2. - abs(f) * space + .5), 0., 1.), hash(ivec2(i, seed + 8)));
}
vec3 water(vec2 p) {
  float v = max(0., p.y - shore) / k, X = (p.x - sunX) / k, R = log(1. + v * .028 / 2.4) / .028, space = (2.4 + v * .028) * k * dpr, clear = away(linkA, p) * away(linkB, p);
  // Under the horizon the path of light is as wide as what is left of the sun, and what stands in front of the sun stands in the water too.
  float chord = seen < .5 ? sqrt(max(0., 1. - (1. - 2. * seen) * (1. - 2. * seen))) : 1.;
  float W = (narrow > .5 ? mix(222., 88., clamp(v / 165., 0., 1.)) : mix(222., 165., smoothstep(0., 300., v))) * chord, side = 1. - smoothstep(W * .3, W * 1.1, abs(X));
  float shade = mix(clamp(.1 + 1.7 * texture(open, vec2(p.x * dpr / size.x, .5)).r, 0., 1.), 1., smoothstep(6., 64., v));
  float cover = mix(.95, .6, smoothstep(0., 240., v)) * mix(.55, 1., smoothstep(0., .3, seen)) * smoothstep(0., .04, seen);
  vec2 path = side * seen > 0. ? dash(X, R, space, 1, 46. + v * .2, .3, cover * side * shade * clear, 1.2, .8) : vec2(0);
  float sheen = dash(X, R, space, 9, 150. + v * .5, .25, .31 * clear, .5, .3).x * .8;
  return mix(mix(mix(cDeep, cSea, smoothstep(.3, 1., 1. - v / 300.)), cSheen, sheen), path.y > smoothstep(20., 170., v) ? cCore : cPath, path.x);
}
void main() {
  float x = gl_FragCoord.x, y = size.y - gl_FragCoord.y, cx = x / dpr, cy = y / dpr, h = (shore - cy) / k; vec3 sum = vec3(0), sea = vec3(0);
  if (cy > shore - 2.) sea = water(vec2(cx, cy));
  if (cy > shore + 1.) sum = sea; else {
    float up = cy / shore; vec3 sky = lin(up < .6 ? mix(cTop, cMid, up / .6) : mix(cMid, cLow, min(1., (up - .6) / .4)));
    // The breath of the warm water: the lowest strip trembles as it drifts by, up and down only.
    float shift = h > 0. && h < breath + 9. ? 2.2 * k * smoothstep(0., 4., h) * (1. - smoothstep(breath - 2., breath + 9., h)) * (noise(vec2((cx - sunX) / k / 55. - time * .2, h / 16. + time * .35)) * 2. - 1.) : 0.;
    float thin = h > roof - 7. && settled > .5 ? 2. : 5., R = ${SUN}. * k, dx = cx - sunX;
    #define AT(q) (cy + (float(q) - 2.) * .25 / dpr)
    #define SEE(q, w) row(AT(q) < shore ? min(AT(q) + shift, shore - .01) : AT(q), w)
    bool wa, wb, quiet = false; vec4 b = SEE(0, wb), a; for (int i = 0; i < 10; i++) quiet = quiet || cy > hush[i].x - 1. && cy < hush[i].w + 1.;
    for (int q = 0; q < 4; q++) {
      a = b; wa = wb; b = SEE(q + 1, wb); vec3 c = sea; float late = (a.w + b.w) * .5;
      if (!wa) {
        c = sky;
        if (abs(dx) < R + 2.) {
          // Green light is bent about 16 arcseconds more than red, so for a second it is all that is left.
          float dy = ((wb ? a.y : (a.y + b.y) * .5) - sunY) * k, r = clamp((R - length(vec2(dx, dy))) * dpr + .5, 0., 1.);
          if (green > 0.) c = mix(c, vec3(.18, .92, .42), green * clamp((R - length(vec2(dx, dy - 3.6 * k))) * dpr + .5, 0., 1.));
          if (r > 0.) c = mix(c, lin(mix(cFoot, cSun, smoothstep(-1., .55, dy / R))), r);
        }
      }
      bool drawn = !wa || a.z >= city; if (quiet) { float m = AT(q) + .125 / dpr; for (int i = 0; i < 10; i++) if (m > hush[i].x && m < hush[i].y || m > hush[i].z && m < hush[i].w) drawn = false; }
      if (drawn) {
        float to = wb && !wa ? a.x : b.x, lo = min(a.x, to), hi = max(a.x, to);   // at the edge of the water the city goes on to the last hair
        // Squeezed flat, a strip of city is thinner than the eye can hold: it ends there with a sharp edge. Once all is calm no stray strip hangs over the roofs.
        if (hi > 0. && lo < NAME && (hi - lo) * 4. * dpr * k / NAME * units < thin) {
          float ink = 0.; for (int j = 0; j < 3; j++) { float v = floor(mix(lo, hi, (float(j) + .5) / 3.)); if (v >= 0. && v < NAME) ink += texelFetch(name, ivec2(int(x), int(v)), 0).r; }
          if (h < roof - 7. || late < mix(9.1, 2.5, settled)) c = mix(c, cName, ink / 3.);
        }
      }
      if (!wa) c = mix(c, sky, smoothstep(8.9, 9.1, late));   // light that stays low for too long is lost in the haze, with a sharp edge: a pale strip looks like a fault
      sum += c * .25;
    }
    vec2 p = (vec2(cx, cy) - craft.xy) / craft.zw;
    if (p.x > 0. && p.x < 1. && p.y > 0. && p.y < 1.) sum = mix(sum, cName, textureLod(plane, vec2(p.x, 1. - p.y), log2(512. / craft.z / dpr)).r);
  }
  color = vec4(screen(sum) + (hash(ivec2(gl_FragCoord.xy)) - .5) / 255., 1.);
}`;

// A Cessna 172 from its right side, flying to the right. Metres, from the tip of the tail and the bottom of the wheels: 8.28 long, 2.72 high.
const CRAFT = [
  // body, from the spinner over the cowling, the windscreen and the cabin to the tail cone
  [[8.28, 1.32], [8.04, 1.5], [7.86, 1.56], [6.86, 1.7], [6.2, 2.3], [4.4, 2.3], [3.2, 1.8], [.9, 1.5], [.46, 1.4], [.56, 1.18], [3.5, .76], [5.0, .66], [7.4, .8], [7.96, 1.06]],
  // the wing seen from its end, a strut under it
  [[6.34, 2.3], [6.2, 2.5], [5.84, 2.58], [4.6, 2.42], [4.56, 2.3]], [[5.5, 2.36], [5.66, 2.36], [5.3, .8], [5.14, .8]],
  // fin and rudder with the long fillet in front, tailplane at its foot
  [[2.7, 1.7], [1.62, 1.86], [.74, 2.72], [.06, 2.72], [.4, 1.36], [1.2, 1.4]], [[1.5, 1.28], [1.4, 1.42], [.2, 1.42], [.14, 1.3]],
  // spring gear, nose leg, wheels, and what is left of a propeller at 2300 turns a minute
  [[5.2, .74], [5.0, .74], [4.86, .26], [5.02, .26]], [[6.98, .8], [6.82, .8], [6.86, .24], [7.02, .24]],
  ...[[4.94, .23, .23], [6.94, .19, .19]].map(([x, y, r]) => Array.from({ length: 12 }, (_, i) => [x + r * Math.cos(i * Math.PI / 6), y + r * Math.sin(i * Math.PI / 6)])),
  [[8.12, .38], [8.17, .38], [8.17, 2.26], [8.12, 2.26]],
  // the evening shines through the cabin: windscreen and door, then the rear windows
  ...[[[6.62, 1.74], [6.16, 2.18], [5.56, 2.18], [5.56, 1.7]], [[5.34, 1.7], [5.34, 2.18], [4.5, 2.18], [3.76, 1.86], [3.84, 1.72]]].map(p => Object.assign(p, { hole: true })),
];
export const CRAFT_SIZE = [8.4, 2.8];
const lit = c => c.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), LIGHT = ["name", "sea", "deep", "path", "sheen"];

export function painter(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "low-power" }); if (!gl) return null;
  let at, name = null, open = null, table = null, plane, width = 0;
  const texture = (w, h, format, inner, type, data, filter) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, inner, w, h, 0, format, type, data);
    for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); return t;
  };
  function begin() {
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(program, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s)); }
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
    gl.useProgram(program); at = {}; for (let i = 0, n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i < n; i++) { const u = gl.getActiveUniform(program, i).name; at[u] = gl.getUniformLocation(program, u); }
    gl.bindVertexArray(gl.createVertexArray()); at.hush = at["hush[0]"]; ["rows", "name", "plane", "open"].forEach((n, i) => gl.uniform1i(at[n], i));
    const w = 512, h = Math.round(w * CRAFT_SIZE[1] / CRAFT_SIZE[0]), s = w / CRAFT_SIZE[0], line = { x: 6, y0: 0, y1: 1, polys: CRAFT.map(p => Object.assign(p.map(c => [c[0] * s, (c[1] + .04) / CRAFT_SIZE[1]]), { hole: p.hole })) };
    gl.activeTexture(gl.TEXTURE2); plane = texture(w, h, gl.RED, gl.R8, gl.UNSIGNED_BYTE, raster([line], w, h), gl.LINEAR); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    name = open = table = null; return true;
  }
  if (!begin()) return null;
  return {
    begin,
    // A new window: letters for this many pixels.
    resize(la, scene, dpr) {
      const W = canvas.width = Math.round(la.W * dpr); canvas.height = Math.round(la.H * dpr); gl.viewport(0, 0, W, canvas.height);
      let gap = 0; const lines = scene.lines.map(([text, a, b]) => { const l = setLine(text, Math.round((la.W - 2 * la.margin) * dpr)); l.x = Math.round(la.margin * dpr); l.y0 = a / scene.tall; l.y1 = b / scene.tall; gap ||= l.space && (l.x + l.space) / dpr; return l; });
      const ink = raster(lines, W, 1024); gl.activeTexture(gl.TEXTURE1); gl.deleteTexture(name); name = texture(W, 1024, gl.RED, gl.R8, gl.UNSIGNED_BYTE, ink, gl.NEAREST);
      // How much light the lowest line lets through, column by column, a little blurred: the city in the water.
      const top = Math.floor(lines[0].y1 * 1024), free = new Float32Array(W + 1), soft = Math.max(1, Math.round(5 * la.k * dpr)), strip = new Uint8Array(W); let count = 0;
      for (let r = 8; r < top; r += 16, count++) for (let x = 0; x < W; x++) free[x + 1] += 255 - ink[r * W + x];
      for (let x = 0; x < W; x++) free[x + 1] = free[x] + free[x + 1] / count;
      for (let x = 0; x < W; x++) { const a = Math.max(0, x - soft), b = Math.min(W, x + soft + 1); strip[x] = (free[b] - free[a]) / (b - a); }
      gl.activeTexture(gl.TEXTURE3); gl.deleteTexture(open); open = texture(W, 1, gl.RED, gl.R8, gl.UNSIGNED_BYTE, strip, gl.LINEAR);
      width = la.H + 2; gl.activeTexture(gl.TEXTURE0); gl.deleteTexture(table); table = texture(width, 1, gl.RGBA, gl.RGBA32F, gl.FLOAT, null, gl.NEAREST);
      return gap || la.W / 2;
    },
    draw(data, numbers, colors) {
      gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, 1, gl.RGBA, gl.FLOAT, data);
      gl.uniform2f(at.size, canvas.width, canvas.height);
      for (const n in numbers) if (at[n]) typeof numbers[n] === "number" ? gl.uniform1f(at[n], numbers[n]) : gl.uniform4fv(at[n], numbers[n]);
      for (const n in colors) { const u = at["c" + n[0].toUpperCase() + n.slice(1)]; if (u) gl.uniform3fv(u, LIGHT.includes(n) ? lit(colors[n]) : colors[n]); }
      const p = lit(colors.path), s = lit(colors.sun); gl.uniform3fv(at.cCore, p.map((v, i) => v + (s[i] - v) * .42));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
