// The camera and the darkroom. Light adds up in a floating point picture and is developed with a film curve on its way to
// the screen. Pictures inside the camera have their first row at the top, like the page.
import { LOOK as K, N, dusk } from "./look.js";
import { DECK } from "./place.js";
import { dice } from "./drone.js";
import { shore } from "./shore.js";

const f = x => Number(x).toFixed(6), v3 = c => `vec3(${c.map(f)})`, WAVES = 26, TAPS = 11;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
uniform vec4 uView;   // the window: width, height, horizon, waterline of the near things
uniform vec4 uPix;    // pixels to one CSS pixel here; height of the screen in pixels, 0 inside the camera; height of the light pictures; how much of the light on the film is left
uniform vec4 uMetre;  // end of the jetty, pixels to a metre, height of the sky, how much bigger the drone is drawn
uniform vec4 uLamp;   // the lamp as it burns now: x, y, power, size
uniform vec4 uDrone;  // x and y in metres, lean, how fast the propellers turn
uniform vec4 uBody;   // how much of the drone can be seen, where the picture darkens for the caption, light that the planks have had: how much, where
uniform sampler2D uLight, uSkirt, uHalo, uWide, uDusk, uShore, uNoise;
uniform vec3 uRidge;   // first row and height of the far shore; the shutter
out vec4 o;
vec2 here() { return vec2(gl_FragCoord.x, uPix.y > 0. ? uPix.y - gl_FragCoord.y : gl_FragCoord.y) / uPix.x; }
vec3 air(vec2 p) {
  float e = clamp((uView.z - p.y) / uMetre.z, 0., 1.), q = (p.x / uView.x - ${f(K.sun)}) / ${f(K.spread)}, t = (sqrt(e) * ${f(N - 1)} + .5) / ${f(N)};
  return mix(texture(uDusk, vec2(t, .25)).rgb, texture(uDusk, vec2(t, .75)).rgb, exp(-q * q));
}
vec4 develop(vec3 c, vec2 p) {
  vec2 v = p / uView.xy - .5;
  vec3 e = pow(max(c, 0.) * (1. - ${f(K.corner * 2)} * dot(v, v)) * uRidge.z, vec3(${f(K.gamma)})), t = e / (e + ${f(K.mid ** K.gamma)});
  vec4 n = texelFetch(uNoise, ivec2(gl_FragCoord.xy) & 255, 0);
  vec3 s = mix(t * 12.92, 1.055 * pow(t, vec3(.4166667)) - .055, step(.0031308, t));
  return vec4(s + (n.r - .5) * ${f(8 * 1.4 * K.grain)} * sqrt(t * (1. - t)) + (n.g + n.b - 1.) / 255., 1.);
}
vec3 lamplight(vec2 p) {
  vec2 q = p / vec2(uView.x, uPix.z); if (q.y > 1.) return vec3(0);
  vec2 d = p - uLamp.xy; float r = dot(d, d) / (uLamp.w * uLamp.w);
  float edge = smoothstep(1., .93, q.y);
  return (${v3(K.core)} * (uPix.w * texture(uLight, q).a + uLamp.z * exp(-r)) + ${v3(K.skirt)} * (${f(K.glow[0])} * uPix.w * texture(uSkirt, q).a + uLamp.z * .2 * exp(-r * .16)) + ${v3(K.halo)} * ${f(K.glow[1])} * uPix.w * texture(uHalo, q).a
    + ${v3(K.wide)} * (${f(K.glow[2])} * uPix.w * texture(uWide, q).a + uLamp.z * .035 / (1. + r * .02))) * edge;
}
float box(vec2 p, vec2 b) { vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float bar(vec2 p, vec2 a, vec2 b) { p -= a; b -= a; return length(p - b * clamp(dot(p, b) / dot(b, b), 0., 1.)); }
vec2 metres(vec2 p) { return vec2(p.x - uMetre.x, uView.w - p.y) / uMetre.y; }
// The jetty: planks on posts, and every second post stands out above them. Distance in metres, below zero inside.
float jetty(vec2 m) {
  float d = box(m - vec2(-20., ${f(DECK - .045)}), vec2(20., .045)), k = min(floor((m.x + .2) / 1.5 + .5), 0.), x = m.x + .2 - 1.5 * k, top = ${f(DECK)} + (mod(k, 2.) > .5 ? .2 + .05 * sin(k * 2.7) : -.02);
  return min(d, box(vec2(x, m.y - top * .5), vec2(.062, top * .5)) - .008);
}
// The drone from the side: body, arms, motors, legs, and propellers that blur when they turn.
float drone(vec2 m, float soft) {
  vec2 d = m - uDrone.xy; float c = cos(uDrone.z), s = sin(uDrone.z); d = vec2(d.x * c + d.y * s, d.y * c - d.x * s) / uMetre.w;
  if (dot(d, d) > .16) return 0.;
  vec2 q = vec2(abs(d.x), d.y); float px = uMetre.y * uMetre.w * uPix.x / soft;
  float a = min(box(q - vec2(0., .083), vec2(.05, .014)) - .016, bar(q, vec2(.05, .088), vec2(.172, .102)) - .0095);
  a = min(a, box(q - vec2(.172, .114), vec2(.011, .016)) - .006);
  a = min(a, min(bar(q, vec2(.04, .07), vec2(.078, -.068)), bar(q, vec2(.042, -.068), vec2(.108, -.068))) - .0075);
  a = min(a, min(bar(q, vec2(0., .07), vec2(0., .02)) - .008, length(q) - .02));
  float b = box(q - vec2(.172, .139), vec2(.115, .002)) - .005;
  return max(clamp(.5 - a * px, 0., 1.), clamp(.5 - b * px, 0., 1.) * mix(.95, .5, uDrone.w)) * uBody.x;
}
vec3 things(vec2 p, vec3 c, float gap) {
  vec2 m = metres(p);
  if (m.x < .1 && m.y > -.02 && m.y < .6) {
    float d = jetty(m), k = clamp(.5 - d * uMetre.y * uPix.x, 0., 1.), a = m.x - uDrone.x;
    // The planks are seen from just above and catch the last of the sky, and the lamp when it stands on them.
    float edge = smoothstep(.03, .0, abs(m.y - ${f(DECK)})) * step(m.x, 0.);
    c = mix(c, ${v3(K.land)} + edge * (air(vec2(p.x, uView.z - 30.)) * .10 + ${v3(K.core)} * gap * (uLamp.z * .012 / (a * a + .012 + pow(max(0., uDrone.y - ${f(DECK)}), 2.)) + uBody.z * .02 / ((m.x - uBody.w) * (m.x - uBody.w) + .03))), k);
  }
  if (uBody.x > 0.) { vec2 d = m - uDrone.xy; c = mix(c, ${v3(K.land)} + ${v3(K.core)} * uLamp.z * .09 / (1. + dot(d, d) * 180.), drone(m, 1.)); }
  return c;
}
`;

// Everything above the water, on the screen or as the mirror picture for the lake.
const SCENE = HEAD + `
uniform float uMirror;
void main() {
  vec2 p = here(); float e = (uView.z - p.y) / uMetre.z;
  vec4 q = texture(uLight, p / vec2(uView.x, uPix.z)); vec3 a = air(p), c = a + uPix.w * q.rgb * smoothstep(0., .22, e);
  vec2 m = texture(uShore, vec2(p.x / uView.x, (p.y - uRidge.x) / uRidge.y)).rg;
  c = mix(c, a * ${f(K.haze[0])} + ${v3(K.hill)}, m.g); c = mix(c, ${v3(K.land)}, m.r);
  if (uMirror > .5) {
    vec2 h = p / vec2(uView.x, uPix.z), t = .55 / vec2(uView.x, uPix.z), d = p - uLamp.xy; float r = dot(d, d) / (uLamp.w * uLamp.w);
    float near = .25 * (texture(uLight, h + t).a + texture(uLight, h - t).a + texture(uLight, h + t * vec2(1, -1)).a + texture(uLight, h - t * vec2(1, -1)).a);
    o = vec4(c, uPix.w * (near + ${f(K.glow[1])} * texture(uHalo, h).a + ${f(K.glow[2])} * texture(uWide, h).a) + uLamp.z * (exp(-r) + .06 / (1. + r * .04))); return;
  }
  o = develop(things(p, c, 1.) + lamplight(p), p);
}`;

// The lake: real waves, every length at its own speed, seen from close to the water.
const LAKE = HEAD + `
uniform sampler2D uSky;
uniform vec4 uWave[${WAVES}];   // wave numbers x and z, phase, steepness
uniform vec4 uLake;             // depth of the first row, focal length, time, how rough
uniform vec4 uRing;             // a splash: x, z, age, strength
float gust(vec2 p) { return texture(uNoise, p / 256.).a; }
void main() {
  vec2 p = here(); float h = max(p.y - uView.z, .25), d = uLake.x / h, F = uLake.y, X = (p.x - uView.x * .5) / F * d, foot = d / h, sinT = h / length(vec2(F, h));
  vec2 s = vec2(0); float lost = 0., g = uLake.w * (.35 + 1.5 * smoothstep(.35, .75, gust(vec2(X * .06 + 40. + uLake.z * .012, d * .22 + 7.))) * smoothstep(.3, .7, gust(vec2(X * .021 + 3., d * .05 + 70. + uLake.z * .006))));
  for (int i = 0; i < ${WAVES}; i++) {
    vec4 w = uWave[i]; float k = length(w.xy), n = foot * k * .159, a = d / F * k * .477, q = 2.2 * n * n + .6 * a * a; if (q > 6.) { lost += w.w * w.w * .5; continue; } float v = exp(-q);
    s += w.xy / k * (w.w * v * cos(w.x * X + w.y * d + w.z)); lost += w.w * w.w * .5 * (1. - v * v);
  }
  s *= g; float rough = sqrt(lost) * g + ${f(K.micro)};
  if (uRing.w > 0.) { // the ring that a splash sends out
    vec2 q = vec2(X, d) - uRing.xy; float r = length(q) + .02, R = 1.25 * uRing.z, y = (r - R) / (.28 + .16 * uRing.z), z = (r - R * .55) / (.22 + .1 * uRing.z);
    s += q / r * uRing.w * (sin((r - R) * 13.) * exp(-y * y) + .7 * sin((r - R * .55) * 19.) * exp(-z * z)) / sqrt(.4 + r);
  }
  float dy = 2. * F * s.y, dx = 2.4 * F * s.x * sinT, spread = 2. * F * rough, jit = texelFetch(uNoise, ivec2(gl_FragCoord.xy) & 255, 0).b - .5;
  vec3 c = vec3(0); float near = 0., dark = 0., sum = 0., lod = max(0., log2(spread * .42) - .5); vec2 full = vec2(uView.x, uPix.z);
  for (int k = 0; k < ${TAPS}; k++) {
    float t = (float(k) - ${f((TAPS - 1) / 2)} + jit) * ${f(2.1 / ((TAPS - 1) / 2))}, w = exp(-.5 * t * t), off = dy + t * spread, y = uView.z - h + off, n = 2. * uView.w - p.y + off;
    if (y > uView.z - .7) y = 2. * uView.z - 1.4 - y;
    c += w * textureLod(uSky, vec2(p.x + dx, max(y, .5)) / full, lod).rgb; sum += w;
    if (n < uView.w && n > 0.) near += w * textureLod(uSky, vec2(p.x + dx, n) / full, lod).a;
  }
  c /= sum; near /= sum;
  // The jetty and the drone in the water: they are close, so a few samples with soft edges are enough.
  float soft = max(1., spread * .9);
  for (int k = -1; k <= 1; k++) { vec2 m = metres(vec2(p.x + dx, 2. * uView.w - p.y + dy + float(k) * spread * .9)); if (m.y > 0. && m.y < .62 && m.x < .1) dark += .34 * clamp(.5 - jetty(m) * uMetre.y / soft, 0., 1.); if (m.y > 0. && uBody.x > 0.) dark += .34 * drone(m, soft * uPix.x); }
  c = mix(c, ${v3(K.land)}, min(dark, 1.));
  float R = .02 + .98 * pow(1. - clamp(sinT + abs(s.y) * .5 + rough * .4, 0., 1.), 5.), quiet = 1. - .86 * smoothstep(uBody.y - 46., uBody.y, p.y);
  c = R * (c + ${v3(K.mirror)} * near * quiet) + (1. - R) * ${v3(K.water)};
  o = develop(things(p, c, 1.) + lamplight(p), p);
}`;

const QUAD = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

// A soft point that moves leaves the integral of its light: a Gaussian across, the difference of two error functions along.
const MOVE = `#version 300 es
precision highp float;
layout(location = 0) in vec4 ends; layout(location = 1) in vec4 light; layout(location = 2) in float size;
uniform vec2 uArea; out vec2 at; flat out vec4 e; flat out vec2 k;
void main() {
  vec2 d = ends.zw - ends.xy; float L = length(d), r = 3.4 * size + .6; vec2 u = L > 1e-5 ? d / L : vec2(1, 0); L = max(L, .02);
  at = vec2(gl_VertexID % 2 == 0 ? -r : L + r, gl_VertexID < 2 ? -r : r); e = light; k = vec2(L, .70710678 / size);
  gl_Position = vec4((ends.xy + u * at.x + vec2(-u.y, u.x) * at.y) / uArea * 2. - 1., 0., 1.);
}`;
const BURN = `#version 300 es
precision highp float;
in vec2 at; flat in vec4 e; flat in vec2 k; out vec4 o;
float erf(float x) { float t = x * x; return sign(x) * sqrt(1. - exp(-t * (1.27324 + .147 * t) / (1. + .147 * t))); }
void main() { float b = at.y * k.y; o = e * (exp(-b * b) * k.y * .56419 * .5 * (erf(at.x * k.y) - erf((at.x - k.x) * k.y)) / k.x); }`;
const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uFrom; uniform vec4 uHow; out vec4 o;
void main() { float s = 0., n = 0.; for (int i = -8; i <= 8; i++) { float t = float(i) * .375, w = exp(-.5 * t * t); s += w * texture(uFrom, (gl_FragCoord.xy * uHow.xy) + uHow.zw * float(i)).a; n += w; } o = vec4(s / n); }`;

export function film(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); p[type] = s; }
    gl.linkProgram(p); return p;
  };
  const all = { scene: program(QUAD, SCENE), lake: program(QUAD, LAKE), burn: program(MOVE, BURN), blur: program(QUAD, BLUR) };
  for (const p of Object.values(all)) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(p), gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]), gl.getShaderInfoLog(p[gl.VERTEX_SHADER])); return null; }
    p.u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace("[0]", ""); p.u[name] = gl.getUniformLocation(p, name); }
  }
  const texture = (w, h, inside, format, type, data, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, inside, w, h, 0, format, type, data);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return Object.assign(t, { w, h });
  };
  const plate = (w, h) => {
    const t = texture(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null); t.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); t.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; return t;
  };
  const drop = t => { if (t) { if (t.fb) gl.deleteFramebuffer(t.fb); gl.deleteTexture(t); } };
  // Grain (with a little clumping), white noise twice, and soft noise for the gusts.
  const r = dice(3), raw = Float32Array.from({ length: 65536 }, () => r.normal()), noise = new Uint8Array(65536 * 4);
  for (let i = 0; i < 65536; i++) { const y = i >> 8, x = i & 255, n = (raw[i] + .5 * (raw[y << 8 | (x + 255 & 255)] + raw[(y + 255 & 255) << 8 | x])) / 1.22; noise.set([Math.min(255, Math.max(0, 127.5 + n * 32)), r() * 256, r() * 256, r() * 256], 4 * i); }
  const grain = texture(256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, noise, gl.LINEAR, gl.REPEAT), colours = texture(N, 2, gl.RGBA16F, gl.RGBA, gl.FLOAT, dusk());
  const vao = gl.createVertexArray(), none = gl.createVertexArray(), buf = gl.createBuffer();
  gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  for (const [i, n, at] of [[0, 4, 0], [1, 4, 16], [2, 1, 32]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, at); gl.vertexAttribDivisor(i, 1); }
  gl.bindVertexArray(none);

  // The waves: short ones are steep, long ones are flat, most of them run with the wind.
  const q = dice(5), waves = Array.from({ length: WAVES }, (_, i) => { const l = .11 * 38 ** (i / (WAVES - 1)), a = K.windDir + q.normal() * .75, k = 6.283185 / l; return { x: k * Math.sin(a), z: k * Math.cos(a), w: Math.sqrt(9.81 * k), p: q() * 6.283, s: (l / .5) ** (l < .5 ? .5 : -.45) * (.6 + .8 * q()) }; });
  const norm = K.slope / Math.sqrt(waves.reduce((a, w) => a + w.s * w.s / 2, 0)), sea = new Float32Array(WAVES * 4);

  let p = null, dpr = 1, HS = 0, light, mirror, glow = [], ridge, W = 0, H = 0, u = 1;
  const quad = () => gl.drawArrays(gl.TRIANGLES, 0, 3);
  const bind = (pr, list) => list.forEach(([name, t], i) => { if (pr.u[name] === undefined) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(pr.u[name], i); });
  const set = (pr, target, now) => {
    gl.useProgram(pr); gl.bindVertexArray(none); const U = pr.u, scale = target ? target.w / p.W : dpr;
    gl.uniform4f(U.uView, p.W, p.H, p.horizon, p.axis); gl.uniform4f(U.uPix, scale, target ? 0 : H, HS, now.film); gl.uniform4f(U.uMetre, p.jetty, p.S, 900 * u * (p.tall ? .9 : 1), Math.max(1.45, 62 / p.S));
    const L = now.lamp, d = now.drone; gl.uniform4f(U.uLamp, L ? L.x : -999, L ? L.y : -999, L ? L.power : 0, 2.3 * Math.max(.75, u)); if (d) gl.uniform4f(U.uDrone, d.x, d.y, d.a, d.spin); gl.uniform4f(U.uBody, d ? d.seen : 0, now.quiet, now.deck, now.at); gl.uniform3f(U.uRidge, ridge.top, ridge.h / ridge.scale, .03 + .97 * now.shut * now.shut);
    bind(pr, [["uLight", light], ["uSkirt", glow[0]], ["uHalo", glow[1]], ["uWide", glow[2]], ["uDusk", colours], ["uShore", ridge.t], ["uNoise", grain], ["uSky", mirror]]);
  };

  return {
    gl, get dpr() { return dpr; },
    // New window, new plates. The exposure is lost and has to be made again by the caller.
    resize(place, ratio) {
      p = place; dpr = ratio; W = Math.round(p.W * dpr); H = Math.round(p.H * dpr); u = Math.max(.6, p.size); HS = Math.min(p.H, Math.ceil(p.axis + 64 * u));
      canvas.width = W; canvas.height = H; [light, mirror, ...glow, ...glow.map(g => g.b), ridge?.t].forEach(drop);
      light = plate(W, Math.round(HS * dpr)); mirror = plate(Math.round(p.W), HS); gl.bindTexture(gl.TEXTURE_2D, mirror); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.generateMipmap(gl.TEXTURE_2D);
      glow = [1, 3, 10].map(k => { const a = plate(Math.ceil(p.W / k), Math.ceil(HS / k)); a.b = plate(a.w, a.h); return a; });
      const s = Math.min(2, Math.max(1, dpr)), m = shore(p, s); ridge = { t: texture(m.w, m.h, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, m.data), top: m.top, h: m.h, scale: s };
      return light.ok && mirror.ok && glow.every(g => g.ok && g.b.ok);
    },
    clear() { gl.bindFramebuffer(gl.FRAMEBUFFER, light.fb); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); },
    // Light falls on the film: n moves of nine numbers each (from x, y, to x, y, red, green, blue, lamp, size).
    expose(data, n) {
      if (!n) return;
      gl.bindFramebuffer(gl.FRAMEBUFFER, light.fb); gl.viewport(0, 0, light.w, light.h); gl.disable(gl.SCISSOR_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(all.burn); gl.uniform2f(all.burn.u.uArea, p.W, HS); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, 9 * n), gl.DYNAMIC_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND);
    },
    // The glow around the lamp's line: three soft copies, each made from the one before.
    soften() {
      gl.useProgram(all.blur); gl.bindVertexArray(none); gl.disable(gl.SCISSOR_TEST); let from = light, was = 0;
      glow.forEach((g, i) => {
        const s = K.radius[i] * u, t = Math.sqrt(s * s - was * was) * .375; was = s;
        for (const [src, dst, x, y] of [[from, g.b, t / p.W, 0], [g.b, g, 0, t / HS]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.viewport(0, 0, dst.w, dst.h); bind(all.blur, [["uFrom", src]]); gl.uniform4f(all.blur.u.uHow, 1 / dst.w, 1 / dst.h, x, y); quad(); }
        from = g;
      });
    },
    sky(now) {
      set(all.scene, mirror, now); gl.uniform1f(all.scene.u.uMirror, 1); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, mirror.fb); gl.viewport(0, 0, mirror.w, mirror.h); bind(all.scene, [["uLight", light], ["uSkirt", glow[0]], ["uHalo", glow[1]], ["uWide", glow[2]], ["uDusk", colours], ["uShore", ridge.t], ["uNoise", grain]]); quad();
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, mirror); gl.generateMipmap(gl.TEXTURE_2D);
      set(all.scene, null, now); gl.uniform1f(all.scene.u.uMirror, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); const y = Math.round(p.horizon * dpr); gl.scissor(0, H - y, W, y); quad();
    },
    lake(now) {
      set(all.lake, null, now); const U = all.lake.u, F = p.f * K.lens;
      waves.forEach((w, i) => sea.set([w.x, w.z, (w.p - w.w * now.time) % 6.283185307, w.s * norm], 4 * i)); gl.uniform4fv(U.uWave, sea);
      gl.uniform4f(U.uLake, p.eye * F, F, now.time, now.rough ?? 1); const g = now.ring, z = F / p.S; gl.uniform4f(U.uRing, g ? (p.jetty + g.x * p.S - p.W / 2) / p.S : 0, z, g ? g.age : 0, g ? g.power : 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, W, H - Math.round(p.horizon * dpr)); quad();
    },
  };
}
