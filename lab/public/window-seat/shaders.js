// All the GLSL. Distances in km, x forward along the track, y left, z up, origin at sea level under the airplane.
// The Earth is given a radius of 7300 km, which is the usual way to let straight rays behave like refracted ones.

const HEAD = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
#define PI 3.14159265
const float RB = 7323.0;
const float ATM = 80.0;
`;

export const VERT = HEAD + `
out vec2 vUv;
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const ATMOS = `
// scattering and ozone at 620, 550 and 460 nm, closer to what a screen's three colours stand for than deep red would be
const vec3 BR = vec3(8.35, 13.558, 28.1) * 1e-3;
const float BMS = 4.6e-3, BME = 5.2e-3;
const vec3 BO = vec3(2.10, 1.881, 0.20) * 1e-3;
vec3 dens(float h){ return vec3(exp(-h / 8.0), exp(-h / 1.5), max(0.0, 1.0 - abs(h - 25.0) / 15.0)); }
vec3 extinct(vec3 d){ return BR * d.x + vec3(BME) * d.y + BO * d.z; }
float rhoOf(float h){ return sqrt(max(0.0, h * (2.0 * RB + h))); }
const float HH = 1085.18; // sqrt((RB + ATM)^2 - RB^2)
vec2 tUv(float h, float mu){
  float r = RB + h, rho = rhoOf(h);
  float d = max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + (RB + ATM) * (RB + ATM))));
  float a = ATM - h, b = rho + HH;
  return vec2((d - a) / (b - a), rho / HH);
}
`;
const LUTS = ATMOS + `
uniform sampler2D uT;
uniform sampler2D uMS;
vec3 toSpace(float h, float mu){ return texture(uT, tUv(clamp(h, 0.0, ATM), mu)).rgb; }
// sunlight that arrives, with the disc sliding behind the edge of the Earth
vec3 toSun(float h, float mu){
  float hor = -rhoOf(max(h, 0.0)) / (RB + max(h, 0.0));
  return toSpace(h, max(mu, hor + 0.0002)) * smoothstep(-0.0047, 0.0047, mu - hor);
}
vec2 msUv(float h, float mu){ return vec2(0.5 + 0.5 * sign(mu) * sqrt(abs(mu)), sqrt(clamp(h / ATM, 0.0, 1.0))); }
vec3 multi(float h, float mu){ return texture(uMS, msUv(h, mu)).rgb; }
`;

export const TRANSMITTANCE = HEAD + ATMOS + `
in vec2 vUv; out vec4 o;
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5) / vec2(255.0, 63.0);
  float rho = uv.y * HH, h = rho * rho / (sqrt(rho * rho + RB * RB) + RB), r = RB + h;
  float a = ATM - h, b = rho + HH, d = a + uv.x * (b - a);
  float mu = d < 1e-4 ? 1.0 : (HH * HH - rho * rho - d * d) / (2.0 * r * d);
  mu = clamp(mu, -1.0, 1.0);
  vec3 s = vec3(0.0); const int N = 120; float dt = d / float(N);
  for (int i = 0; i < N; i++){
    float t = (float(i) + 0.5) * dt, rr = sqrt(r * r + t * t + 2.0 * r * t * mu);
    s += extinct(dens(max(0.0, rr - RB))) * dt;
  }
  o = vec4(exp(-s), 1.0);
}`;

export const MULTISCATTER = HEAD + ATMOS + `
uniform sampler2D uT; in vec2 vUv; out vec4 o;
vec3 toSpace(float h, float mu){ return texture(uT, tUv(clamp(h, 0.0, ATM), mu)).rgb; }
vec3 toSun(float h, float mu){
  float hor = -rhoOf(max(h, 0.0)) / (RB + max(h, 0.0));
  return toSpace(h, max(mu, hor + 0.0002)) * smoothstep(-0.0047, 0.0047, mu - hor);
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5) / vec2(63.0, 31.0);
  float q = uv.x * 2.0 - 1.0, mus = q * abs(q), h = max(0.001, uv.y * uv.y * ATM), r = RB + h;
  vec3 sun = vec3(sqrt(max(0.0, 1.0 - mus * mus)), 0.0, mus);
  vec3 L = vec3(0.0), F = vec3(0.0);
  for (int j = 0; j < 8; j++) for (int k = 0; k < 8; k++){
    float cz = (float(j) + 0.5) / 4.0 - 1.0, sz = sqrt(1.0 - cz * cz), ph = (float(k) + 0.5) * PI / 4.0;
    vec3 d = vec3(sz * cos(ph), sz * sin(ph), cz);
    float b = r * cz, cg = h * (2.0 * RB + h), dg = b * b - cg, ct = (h - ATM) * (2.0 * RB + h + ATM);
    bool gnd = cz < 0.0 && dg > 0.0;
    float tm = gnd ? -b - sqrt(dg) : -b + sqrt(b * b - ct);
    vec3 T = vec3(1.0); const int N = 20; float pt = 0.0;
    for (int i = 0; i < N; i++){
      float t1 = tm * pow(float(i + 1) / float(N), 1.5), t = mix(pt, t1, 0.4), dt = t1 - pt; pt = t1;
      float rr = sqrt(r * r + t * t + 2.0 * r * t * cz), hh = max(0.0, rr - RB);
      float ms = (r * mus + t * dot(d, sun)) / rr;
      vec3 de = dens(hh), sc = BR * de.x + BMS * de.y, ex = extinct(de), st = exp(-ex * dt);
      vec3 w = T * (1.0 - st) / max(ex, vec3(1e-9));
      L += w * sc * toSun(hh, ms) / (4.0 * PI); F += w * sc; T *= st;
    }
    if (gnd){ float rr = RB, ms = (r * mus + tm * dot(d, sun)) / rr; L += T * toSun(0.0, ms) * max(0.0, ms) * 0.3 / PI; }
  }
  L /= 64.0; F /= 64.0;
  o = vec4(L / (1.0 - F), 1.0);
}`;

const LIGHTS = `
uniform vec3 uSun, uSunE, uMoon, uMoonE;
uniform float uH;
float phR(float c){ return 3.0 / (16.0 * PI) * (1.0 + c * c); }
float hg(float c, float g){ float k = 1.0 + g * g - 2.0 * g * c; return (1.0 - g * g) / (4.0 * PI * k * sqrt(k)); }
float phM(float c){ return mix(hg(c, 0.76), hg(c, 0.2), 0.25); }
vec3 airLight(vec3 up, float h, vec3 de, float cs, float cm){
  float ms = dot(up, uSun), mm = dot(up, uMoon);
  vec3 sr = BR * de.x; float sm = BMS * de.y;
  return uSunE * ((sr * phR(cs) + sm * phM(cs)) * toSun(h, ms) + (sr + sm) * multi(h, ms))
       + uMoonE * ((sr * phR(cm) + sm * phM(cm)) * toSun(h, mm) + (sr + sm) * multi(h, mm));
}
`;

// Sky as seen from the airplane, stored by azimuth and by angle from the horizon
const SKYMAP = `
uniform vec4 uMap; // centre azimuth, half width, range above, range below
uniform float uDip;
vec2 skyUv(vec3 d, vec4 m){
  float a = atan(d.y, d.x) - m.x; a = atan(sin(a), cos(a));
  float e = asin(clamp(d.z, -1.0, 1.0)) + uDip;
  float t = e > 0.0 ? sqrt(e / m.z) : -sqrt(-e / m.w);
  return vec2(a / (2.0 * m.y) + 0.5, 0.5 + 0.5 * clamp(t, -0.995, 0.995));
}
`;
export const SKY = HEAD + LUTS + LIGHTS + SKYMAP + `
in vec2 vUv; out vec4 o;
void main(){
  float a = uMap.x + (vUv.x * 2.0 - 1.0) * uMap.y, t = vUv.y * 2.0 - 1.0;
  float e = (t > 0.0 ? t * t * uMap.z : -t * t * uMap.w) - uDip;
  vec3 d = vec3(cos(e) * cos(a), cos(e) * sin(a), sin(e));
  float r = RB + uH, b = r * d.z, cg = uH * (2.0 * RB + uH), dg = b * b - cg, ct = (uH - ATM) * (2.0 * RB + uH + ATM);
  bool gnd = t < 0.0;
  float tm = gnd ? -b - sqrt(max(0.0, dg)) : -b + sqrt(b * b - ct);
  float cs = dot(d, uSun), cm = dot(d, uMoon);
  vec3 L = vec3(0.0), T = vec3(1.0); float pt = 0.0; const int N = 40;
  for (int i = 0; i < N; i++){
    float k = float(i + 1) / float(N), t1 = tm * k * k, tt = mix(pt, t1, 0.45), dt = t1 - pt; pt = t1;
    vec3 p = d * tt; p.z += r; float rr = length(p), h = max(0.0, rr - RB);
    vec3 de = dens(h), ex = extinct(de), st = exp(-ex * dt);
    L += T * (1.0 - st) / max(ex, vec3(1e-9)) * airLight(p / rr, h, de, cs, cm);
    T *= st;
  }
  o = vec4(L, 1.0);
}`;

// Average sky light from above and from the horizon for a row of Sun altitudes, read back once for exposure and ambient light
export const AMBIENT = HEAD + LUTS + LIGHTS + `
in vec2 vUv; out vec4 o;
void main(){
  float al = (floor(gl_FragCoord.x) / 63.0 * 45.0 - 20.0) * PI / 180.0; vec3 sun = vec3(cos(al), 0.0, sin(al));
  bool hor = gl_FragCoord.y > 1.0; vec3 S = vec3(0.0); float W = 0.0; float r = RB + uH;
  for (int j = 0; j < 6; j++) for (int k = 0; k < 8; k++){
    float z = hor ? -0.04 + 0.05 * float(j) : (float(j) + 0.5) / 6.0, sz = sqrt(1.0 - z * z), ph = (float(k) + 0.5) * PI / 4.0; vec3 d = vec3(sz * cos(ph), sz * sin(ph), z);
    float b = r * z, ct = (uH - ATM) * (2.0 * RB + uH + ATM), tm = -b + sqrt(b * b - ct), pt = 0.0; vec3 T = vec3(1.0); float cs = dot(d, sun);
    for (int i = 0; i < 24; i++){
      float q = float(i + 1) / 24.0, t1 = tm * q * q, tt = mix(pt, t1, 0.45), dt = t1 - pt; pt = t1;
      vec3 p = d * tt; p.z += r; float rr = length(p), h = max(0.0, rr - RB), ms = dot(p / rr, sun); vec3 de = dens(h), ex = extinct(de), st = exp(-ex * dt);
      vec3 sr = BR * de.x; float sm = BMS * de.y;
      S += (hor ? 1.0 : z) * T * (1.0 - st) / max(ex, vec3(1e-9)) * ((sr * phR(cs) + sm * phM(cs)) * toSun(h, ms) + (sr + sm) * multi(h, ms)); T *= st;
    }
    W += hor ? 1.0 : z;
  }
  o = vec4(S / W * 4096.0, 1.0);
}`;

// ---- noise volumes, made once

const HASH = `
uvec3 h3(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 hash3(ivec3 p, int m, int s){ p = ((p % m) + m) % m; return vec3(h3(uvec3(p) + uvec3(s * 17, s * 59, s * 83))) / 4294967295.0; }
float hash1(vec2 p){ uvec3 v = h3(uvec3(ivec3(ivec2(floor(p)) + 32768, 7))); return float(v.x) / 4294967295.0; }
float worley(vec3 p, int m, int s){
  ivec3 c = ivec3(floor(p)); vec3 f = fract(p); float d = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++){
    ivec3 o = ivec3(x, y, z); vec3 q = vec3(o) + hash3(c + o, m, s) - f; d = min(d, dot(q, q)); }
  return 1.0 - clamp(sqrt(d), 0.0, 1.0);
}
float grad(ivec3 c, vec3 f, int m, int s){ return dot(normalize(hash3(c, m, s) * 2.0 - 1.0 + 1e-4), f); }
float perlin(vec3 p, int m, int s){
  ivec3 c = ivec3(floor(p)); vec3 f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define G(a,b,c0) grad(c + ivec3(a,b,c0), f - vec3(a,b,c0), m, s)
  return mix(mix(mix(G(0,0,0), G(1,0,0), u.x), mix(G(0,1,0), G(1,1,0), u.x), u.y), mix(mix(G(0,0,1), G(1,0,1), u.x), mix(G(0,1,1), G(1,1,1), u.x), u.y), u.z);
}
`;
export const NOISE3D = HEAD + HASH + `
uniform float uZ; in vec2 vUv; out vec4 o;
void main(){
  vec3 p = vec3(vUv, uZ);
  float a = 0.0, w = 0.55; int m = 4;
  for (int i = 0; i < 4; i++){ a += w * perlin(p * float(m), m, i); w *= 0.5; m *= 2; }
  float pe = clamp(a * 0.95 + 0.5, 0.0, 1.0);
  float w1 = worley(p * 5.0, 5, 11) * 0.625 + worley(p * 10.0, 10, 12) * 0.25 + worley(p * 20.0, 20, 13) * 0.125;
  float pw = clamp((pe - (w1 - 1.0) * 0.9) / (1.0 + 0.9 * (1.0 - w1)) , 0.0, 1.0);
  pw = clamp(mix(pw, w1, 0.38), 0.0, 1.0);
  float d = worley(p * 8.0, 8, 21) * 0.55 + worley(p * 16.0, 16, 22) * 0.28 + worley(p * 32.0, 32, 23) * 0.17;
  o = vec4(clamp((pw - 0.3) * 1.75, 0.0, 1.0), d, 0.0, 1.0);
}`;
export const WEATHER = HEAD + HASH + `
in vec2 vUv; out vec4 o;
float fbm(vec2 p, int m, int s, int n){ float a = 0.0, w = 0.5; for (int i = 0; i < n; i++){ a += w * perlin(vec3(p * float(m), 0.37 + float(i)), m, s + i); w *= 0.52; m *= 2; } return a; }
void main(){
  vec2 q = vUv + 0.012 * vec2(fbm(vUv, 8, 71, 3), fbm(vUv, 8, 75, 3));
  float big = fbm(q, 3, 31, 5), cell = worley(vec3(q * 22.0, 0.5), 22, 41) , cell2 = worley(vec3(q * 47.0, 0.5), 47, 43);
  float cov = 0.5 + big * 0.95 + (cell - 0.5) * 0.42 + (cell2 - 0.5) * 0.16;
  float hi = 0.5 + fbm(q + 0.31, 4, 51, 4) * 1.5;
  float ci = 0.5 + fbm(vec2(q.x * 1.0, q.y), 5, 61, 6) * 1.3;
  o = vec4(clamp(cov, 0.0, 1.0), clamp(hi, 0.0, 1.0), clamp(ci, 0.0, 1.0), clamp(cell, 0.0, 1.0));
}`;

// ---- clouds

const CAMERA = `
uniform mat3 uCam;      // columns: right, up, out, in the track frame
uniform vec4 uProj;     // buffer origin and size in pixels of focal length 1: x0, y0, w, h
vec3 rayDir(vec2 uv){ return normalize(uCam * vec3(uProj.xy + uv * uProj.zw, 1.0)); }
vec2 projUv(vec3 p){ vec3 c = p * uCam; return (c.xy / c.z - uProj.xy) / uProj.zw; }
`;
const FIELD = `
uniform sampler3D uN;
uniform sampler2D uW;
uniform vec2 uDrift;
uniform vec4 uSkyCfg; // base, top, cover, cirrus
const float WS = 170.0;
vec3 weather(vec2 xy){
  vec2 q = xy + uDrift;
  vec4 a = textureLod(uW, q / WS, 0.0);
  vec4 b = textureLod(uW, q.yx / (WS * 3.7) + 0.37, 0.0);
  float cov = clamp(a.r + (b.r - 0.5) * 0.7 + uSkyCfg.z, 0.0, 1.0);
  float hi = clamp(a.g * 0.65 + b.g * 0.35, 0.0, 1.0);
  float tower = smoothstep(0.54, 0.80, hi) * smoothstep(0.48, 0.72, cov);
  float top = mix(1.95 + a.a * 1.35 + hi * 0.8, uSkyCfg.y, tower);
  return vec3(cov, top, tower);
}
float heightOf(vec3 p){ return p.z + dot(p.xy, p.xy) / (2.0 * (RB + p.z)); }
float field(vec3 p, float h, vec3 w, float lod, bool fine){
  float hn = (h - uSkyCfg.x) / (w.y - uSkyCfg.x);
  if (hn <= 0.0 || hn >= 1.0) return 0.0;
  float prof = smoothstep(0.0, 0.1, hn) * (1.0 - smoothstep(0.35, 1.0, hn) * 0.85);
  vec3 q = vec3(p.xy + uDrift, h * 1.25);
  float s = textureLod(uN, q / 10.3, lod).r;
  float s2 = textureLod(uN, q.yzx / 3.9 + 0.2, max(0.0, lod + 1.2)).r;
  float d = (s * 0.72 + s2 * 0.28) * (0.55 + 0.45 * prof) - (1.0 - w.x * prof) ;
  d = clamp(d * 2.1, 0.0, 1.0);
  if (fine && d > 0.0 && d < 0.85){
    float e = textureLod(uN, q.zxy / 1.55 + 0.4, max(0.0, lod + 1.7)).g;
    d = clamp((d - (1.0 - e) * 0.55 * (1.0 - d)) / (1.0 - 0.55 * (1.0 - e) * (1.0 - d)), 0.0, 1.0);
  }
  return d;
}
`;
export const CLOUDS = HEAD + LUTS + LIGHTS + CAMERA + FIELD + `
uniform vec2 uJit; uniform vec2 uRes; uniform float uFrame; uniform int uSteps; uniform float uKeyMoon;
uniform vec3 uAmbT, uAmbH, uGlowE;
uniform vec4 uCity[12];
uniform vec4 uFlash; uniform vec3 uFlashE;
layout(location=0) out vec4 o; layout(location=1) out vec4 oD;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
vec3 droplet(float c){
  // forward lobe for the silver edges, a soft body, and the coloured rings of the glory opposite the Sun
  float base = mix(hg(c, 0.82), hg(c, 0.12), 0.42) + 0.04 * hg(c, 0.955);
  float th = acos(clamp(-c, -1.0, 1.0)) * 57.2958;
  vec3 x = th / vec3(2.75, 2.35, 1.95);
  vec3 ring = exp(-pow((x - 1.0) * 4.2, vec3(2.0))) + 0.35 * exp(-pow((x - 1.95) * 4.5, vec3(2.0))) + 0.6 * exp(-x * x * 4.0);
  return vec3(base) + 0.055 * ring;
}
void main(){
  vec2 px = gl_FragCoord.xy;
  vec3 d = rayDir((px + uJit) / uRes);
  o = vec4(0.0, 0.0, 0.0, 1.0); oD = vec4(9.0, 0.0, 0.0, 1.0);
  float base = uSkyCfg.x, topH = uSkyCfg.y, r = RB + uH, b = r * d.z;
  float ct = (uH - topH) * (2.0 * RB + uH + topH), dt0 = b * b - ct;
  if (d.z > 0.0 || dt0 <= 0.0) return;
  float t0 = -b - sqrt(dt0);
  float cb = (uH - base) * (2.0 * RB + uH + base), db = b * b - cb;
  float t1 = db > 0.0 ? -b - sqrt(db) : -b + sqrt(dt0);
  t1 = min(t1, 480.0); if (t1 <= t0) return;
  float n = fract(ign(px) + uFrame * 0.61803399);
  float span = t1 - t0, fineDs = clamp(span / float(uSteps) * 0.62, 0.11, max(0.3, t0 * 0.0075));
  float t = t0 + n * fineDs * 2.5;
  vec3 key = uKeyMoon > 0.5 ? uMoon : uSun, keyE = uKeyMoon > 0.5 ? uMoonE : uSunE;
  float cs = dot(d, key);
  vec3 ph = droplet(cs), ph2 = vec3(mix(hg(cs, 0.42), hg(cs, 0.05), 0.4)), ph3 = vec3(1.0 / (4.0 * PI));
  float T = 1.0, wD = 0.0, sD = 0.0; vec3 L = vec3(0.0);
  bool inCloud = false;
  for (int i = 0; i < 128; i++){
    if (t > t1 || T < 0.012 || i > uSteps + 24) break;
    vec3 p = vec3(d.xy * t, uH + d.z * t); float h = heightOf(p);
    vec3 w = weather(p.xy);
    float over = h - w.y;
    if (over > 0.12){ t += clamp(over / max(0.03, -d.z - t / RB) * 0.55, fineDs * 1.5, max(1.5, t * 0.05)); inCloud = false; continue; }
    float lod = log2(max(1.0, t * 0.0012 / 0.08));
    float de = field(p, h, w, lod, true);
    if (de > 0.002){
      if (!inCloud){ inCloud = true; t -= fineDs * 0.8; continue; }
      float hn = clamp((h - base) / (w.y - base), 0.0, 1.0);
      float sig = de * 17.0;
      // how much cloud lies between here and the light
      float od = 0.0, ls = 0.09, lt = 0.0;
      for (int k = 0; k < 6; k++){
        float st = lt + ls * (0.35 + 0.5 * n); lt += ls;
        vec3 q = p + key * st; float hh = heightOf(q);
        if (hh > topH) break;
        vec3 ww = weather(q.xy);
        if (hh < ww.y) od += field(q, hh, ww, lod + float(k) * 0.55, k < 2) * ls;
        ls *= 2.05;
      }
      od *= 17.0;
      vec3 up = normalize(vec3(p.xy, RB + p.z));
      vec3 sunHere = keyE * toSun(h, dot(up, key));
      float powder = 1.0 - exp(-sig * 0.55 - od * 1.2) * 0.75;
      vec3 sc = sunHere * (ph * exp(-od) + ph2 * 0.62 * exp(-od * 0.32) + ph3 * 0.55 * exp(-od * 0.09)) * powder * 2.1;
      float open = 0.22 + 0.78 * hn * hn;
      sc += (uAmbT * open * 1.1 + uAmbH * (0.16 + 0.20 * hn)) * (1.0 - 0.45 * de);
      float ds = fineDs, a = 1.0 - exp(-sig * ds);
      L += T * a * sc; wD += T * a * t; sD += T * a;
      T *= 1.0 - a; t += ds;
    } else { inCloud = false; t += fineDs * 1.9; }
  }
  float alpha = 1.0 - T; if (alpha < 0.002) return;
  float dist = wD / max(sD, 1e-5);
  vec3 P = vec3(d.xy * dist, uH + d.z * dist);
  // light from towns under the cloud, and lightning inside it
  vec3 g = vec3(0.0); float hp = heightOf(P);
  for (int i = 0; i < 12; i++){ vec2 e = P.xy - uCity[i].xy; g += uCity[i].w / (1.0 + dot(e, e) / (uCity[i].z * uCity[i].z)); }
  L += alpha * uGlowE * g * exp(-(hp - base) * 0.75) ;
  vec3 fe = P - uFlash.xyz; L += alpha * uFlashE * uFlash.w / (1.0 + dot(fe, fe) / 14.0);
  // the air in front of it
  vec3 A = vec3(0.0), TA = vec3(1.0); float pt = 0.0; float c1 = dot(d, uSun), c2 = dot(d, uMoon);
  for (int i = 0; i < 10; i++){
    float k = float(i + 1) / 10.0, te = dist * k, tt = mix(pt, te, 0.5), dt = te - pt; pt = te;
    vec3 p = vec3(d.xy * tt, uH + d.z * tt); float h = max(0.0, heightOf(p)); vec3 de = dens(h), ex = extinct(de), st = exp(-ex * dt);
    A += TA * (1.0 - st) / max(ex, vec3(1e-9)) * airLight(normalize(vec3(p.xy, RB + p.z)), h, de, c1, c2); TA *= st;
  }
  o = vec4(min(L * TA + A * alpha, vec3(400.0)), T); oD = vec4(dist * 0.01, 0.0, 0.0, 1.0);
}`;

export const RESOLVE = HEAD + CAMERA + `
uniform sampler2D uCur, uCurD, uHist, uHistD; uniform vec2 uLow, uFull, uJit; uniform vec3 uMove; uniform mat3 uCamP; uniform vec4 uProjP; uniform float uReset, uFast;
layout(location=0) out vec4 o; layout(location=1) out vec4 oD;
void main(){
  vec2 uv = gl_FragCoord.xy / uFull, lp = uv * uLow - uJit;
  ivec2 c = ivec2(floor(lp)), mx = ivec2(uLow) - 1;
  vec4 m = vec4(0.0), v = vec4(0.0), s = vec4(0.0); float ws = 0.0, dm = 9.0, best = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    ivec2 q = clamp(c + ivec2(x, y), ivec2(0), mx); vec4 a = texelFetch(uCur, q, 0);
    vec2 e = (vec2(c + ivec2(x, y)) + 0.5 - lp) ; float w = exp(-dot(e, e) * 2.2);
    s += a * w; ws += w; vec4 k = vec4(a.rgb / (1.0 + dot(a.rgb, vec3(0.333))), a.a); m += k; v += k * k; dm = min(dm, texelFetch(uCurD, q, 0).r); best = max(best, exp(-dot(e, e) * 5.0));
  }
  s /= ws; m /= 9.0; vec4 sd = sqrt(max(v / 9.0 - m * m, 0.0));
  vec3 d = rayDir(uv); float dist = min(dm * 100.0, 420.0);
  vec3 P = d * dist + uMove; vec3 cp = P * uCamP; vec2 pu = (cp.xy / cp.z - uProjP.xy) / uProjP.zw;
  oD = vec4(dm, 0.0, 0.0, 1.0);
  if (uReset > 0.5 || any(lessThan(pu, vec2(0.0))) || any(greaterThan(pu, vec2(1.0)))){ o = s; return; }
  vec4 h = texture(uHist, pu); vec4 hk = vec4(h.rgb / (1.0 + dot(h.rgb, vec3(0.333))), h.a);
  float g = mix(1.9, 1.1, uFast);
  hk = clamp(hk, m - sd * g - 0.002, m + sd * g + 0.002);
  h = vec4(hk.rgb / max(1e-3, 1.0 - dot(hk.rgb, vec3(0.333))), hk.a);
  o = mix(h, s, mix(0.035, 0.12, best) * mix(1.0, 2.2, uFast));
}`;

// ---- everything beyond the glass except the clouds, then the clouds and the wing over it

export const OUTSIDE = HEAD + LUTS + LIGHTS + SKYMAP + CAMERA + FIELD + HASH + `
uniform sampler2D uSky, uEnv, uCloud, uWing, uLand; uniform mat3 uEcef; uniform mat3 uEq; uniform vec3 uAmbT, uAmbH, uGlowE, uSunTrue;
uniform vec4 uCity[12]; uniform float uNight, uTime, uPix; uniform vec4 uTip; uniform vec3 uTipC; uniform vec4 uTip2; uniform vec3 uTip2C; uniform vec2 uRes;
in vec2 vUv; out vec4 o;
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p){ return vn(p) * 0.5 + vn(p * 2.03 + 7.1) * 0.27 + vn(p * 4.1 + 3.7) * 0.15 + vn(p * 8.3 + 1.3) * 0.08; }
vec3 skyL(vec3 d){ return texture(uSky, skyUv(d, uMap)).rgb; }
vec4 bicubic(sampler2D s, vec2 uv){
  vec2 sz = vec2(textureSize(s, 0)), p = uv * sz - 0.5, f = fract(p); p -= f;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w12 = w1 + w2, o12 = w2 / w12, a = (p - 0.5) / sz, b = (p + 0.5 + o12) / sz, c = (p + 2.5) / sz;
  vec4 r = texture(s, vec2(b.x, a.y)) * w12.x * w0.y + texture(s, vec2(a.x, b.y)) * w0.x * w12.y + texture(s, b) * w12.x * w12.y + texture(s, vec2(c.x, b.y)) * w3.x * w12.y + texture(s, vec2(b.x, c.y)) * w12.x * w3.y;
  return max(r / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0);
}
vec3 groundAt(vec3 d, float t){
  vec3 p = vec3(d.xy * t, uH + d.z * t), up = normalize(vec3(p.xy, RB + p.z));
  vec3 e = uEcef * vec3(p.xy / 6371.0, sqrt(max(0.0, 1.0 - dot(p.xy, p.xy) / (6371.0 * 6371.0))));
  vec2 ll = vec2(atan(e.y, e.x) / (2.0 * PI) + 0.5, asin(clamp(e.z, -1.0, 1.0)) / PI + 0.5);
  vec2 g = p.xy + uDrift; float foot = t * uPix / max(0.02, -d.z);
  float coast = (fb(g / 27.0) - 0.5) * 0.5 + (fb(g / 5.0) - 0.5) * 0.16 * exp(-foot / 3.0);
  vec4 ld = texture(uLand, ll);
  float land = smoothstep(-0.03, 0.03, ld.r - 0.5 + coast * 0.55);
  float ms = dot(up, uSun); vec3 key = uKeyL > 0.5 ? uMoon : uSun, kE = uKeyL > 0.5 ? uMoonE : uSunE; float mk = dot(up, key);
  vec3 sunHere = kE * toSun(0.0, mk);
  // cloud shadow: sample the cover where the light came through
  float sh = 1.0; { vec2 s = key.xy / max(0.06, key.z + 0.03); float w = weather(p.xy + s * 1.6).x; sh = 1.0 - smoothstep(0.42, 0.62, w) * 0.85; }
  vec3 amb = uAmbT * 0.8 + uAmbH * 0.5;
  // sea: light from the sky by reflection off many small slopes, and the glitter path
  float cv = max(0.02, dot(-d, up)); float s2 = 0.022 + 0.012 * vn(g / 14.0);
  float ce = sqrt(cv * cv + s2 * 0.6); float F = 0.02 + 0.98 * pow(1.0 - min(1.0, ce), 5.0);
  vec3 rd = normalize(d + up * (2.0 * ce + 0.12)); vec3 sky = texture(uEnv, skyUv(rd, vec4(uMap.x, PI, PI * 0.5 + 0.06, PI * 0.5))).rgb;
  vec3 hv = normalize(key - d); float hz = max(0.05, dot(hv, up)), tn = (1.0 - hz * hz) / (hz * hz);
  float D = exp(-tn / s2) / (PI * s2 * hz * hz * hz * hz); float Fh = 0.02 + 0.98 * pow(1.0 - max(0.0, dot(hv, -d)), 5.0);
  float rip = 0.75 + 0.5 * vn(vec2(g.x * 1.3, g.y * 3.1));
  vec3 sea = sky * F * 0.85 * rip + amb * vec3(0.006, 0.016, 0.022) + sunHere * sh * min(D * Fh / (4.0 * ce), 40.0) * (0.45 + 1.1 * mix(vn(g * vec2(7.0, 3.0)) * vn(g * 1.9 + 4.0) * 2.0, 0.5, clamp(foot * 1.2, 0.0, 1.0)));
  // land: fields, woods, hills lit from one side
  float hgt = fb(g / 9.0), hx = fb((g + key.xy * 0.7) / 9.0);
  vec3 alb = mix(vec3(0.045, 0.06, 0.03), vec3(0.13, 0.115, 0.07), smoothstep(0.35, 0.7, fb(g / 13.0 + 5.0)));
  alb = mix(alb, vec3(0.30, 0.22, 0.14), ld.g * 0.8);
  vec2 fc = floor(g * 0.9 + fb(g / 4.0) * 1.5); alb *= mix(1.0, 0.75 + 0.5 * hash1(fc), exp(-foot * 1.2));
  vec3 lnd = alb * (amb * 0.9 + sunHere * sh * max(0.0, mk + (hgt - hx) * 1.2) / PI * 2.0);
  vec3 c = mix(sea, lnd, land);
  // towns
  if (uNight > 0.001){
    float pop = 0.0;
    for (int i = 0; i < 12; i++){ vec2 q = p.xy - uCity[i].xy; float r = uCity[i].z; float k = dot(q, q) / (r * r); pop += uCity[i].w * (exp(-k * 2.6) * 1.5 + 0.22 * exp(-k * 0.35)); }
    float rural = (1.0 - ld.g) * smoothstep(0.55, 0.8, fb(g / 21.0 + 3.0)) * 0.22 + (1.0 - ld.g) * 0.018;
    float P = min(1.6, pop + rural);
    vec2 a = g * 3.1, b = g * 0.74 + 0.3, ia = floor(a), ib = floor(b); vec3 ja = vec3(hash1(ia), hash1(ia + 31.0), hash1(ia + 63.0)), jb = vec3(hash1(ib + 77.0), hash1(ib + 11.0), hash1(ib + 23.0));
    vec2 ra = fract(a) - 0.2 - 0.6 * ja.yz, rb = fract(b) - 0.2 - 0.6 * jb.yz;
    float soft = clamp(foot * 2.4, 0.0, 1.0), wa = 70.0 / (1.0 + foot * foot * 160.0), wb = 330.0 / (1.0 + foot * foot * 500.0);
    float cl = 0.35 + 1.3 * fb(g / 3.4 + 9.0); P *= cl;
    float l1 = mix(step(1.0 - P * 0.62, ja.x) * exp(-dot(ra, ra) * wa) * 7.0 * (0.3 + ja.y), P * 0.34, soft * 0.72);
    float road = exp(-pow(abs(vn(g / 6.0) - 0.5) * 22.0, 2.0)) * 0.13 * (P + 0.03);
    float l2 = step(1.0 - P * 0.42 - 0.012 * (1.0 - ld.g), jb.x) * exp(-dot(rb, rb) * wb) * 26.0 * jb.y * jb.y * (1.0 - soft * 0.6);
    vec3 lamp = mix(vec3(1.0, 0.52, 0.18), vec3(1.0, 0.78, 0.5), jb.z);
    c += land * uGlowE * lamp * (l1 * (0.35 + P) + l2 + road) * 3.2 * uNight;
  }
  vec3 Ta = toSpace(0.0, max(0.0, dot(-d, up))) / max(toSpace(uH, -d.z), vec3(1e-4));
  return c * min(Ta, vec3(1.0)) + skyL(d);
}
`.replace("uniform vec2 uRes;", "uniform vec2 uRes; uniform float uKeyL, uExp;") + `
void main(){
  vec3 d = rayDir(vUv);
  float r = RB + uH, b = r * d.z, cg = uH * (2.0 * RB + uH), dg = b * b - cg;
  vec3 c; bool gnd = d.z < 0.0 && dg > 0.0;
  if (gnd) c = groundAt(d, -b - sqrt(dg));
  else {
    c = skyL(d);
    vec3 Ts = toSpace(uH, d.z);
    // stars that have no name here, only a glow: the band of the galaxy
    if (uNight > 0.001){
      vec3 q = d * uEq; float gl = dot(q, vec3(-0.8677, -0.1981, 0.4560)), gc = dot(q, vec3(-0.0549, -0.8734, -0.4839));
      vec2 st = vec2(atan(dot(q, vec3(0.4941, -0.4448, 0.7470)), gc) * 3.0, gl * 9.0);
      float n = fb(st * 2.0 + 20.0), dust = smoothstep(0.35, 0.65, fb(st * 3.3 + 50.0)) * exp(-gl * gl * 90.0);
      float mw = exp(-gl * gl * 34.0) * (0.45 + 0.9 * n) * (1.0 + 0.9 * max(0.0, gc)) * (1.0 - 0.65 * dust);
      c += (vec3(0.70, 0.76, 0.86) * mw * 8.0e-9 + vec3(0.38, 0.55, 0.78) * 3.6e-9 * (1.0 + 3.2 * exp(-max(d.z, 0.0) * 9.0))) * uExp * mix(Ts, vec3(dot(Ts, vec3(0.2, 0.6, 0.2))), 0.85) * uNight; // too faint for the eye to see it redden
    }
    // Moon
    float cm = dot(d, uMoon); const float RM = 0.00452;
    if (cm > 0.9999){
      vec3 e1 = normalize(cross(vec3(0, 0, 1), uMoon)), e2 = cross(uMoon, e1); vec2 q = vec2(dot(d, e1), dot(d, e2)) / RM; float rr = dot(q, q);
      if (rr < 1.2){ vec3 nn = normalize(e1 * q.x + e2 * q.y - uMoon * sqrt(max(0.0, 1.0 - rr)));
        float lit = smoothstep(0.0, 0.16, dot(nn, uSunTrue)); float mare = 0.72 + 0.5 * smoothstep(0.4, 0.62, fb(q * 1.6 + 9.0));
        float edge = smoothstep(1.0, 1.0 - 3.0 * uPix / RM, sqrt(rr));
        c = mix(c, c + min(uSunE * 0.036 * mare * (lit + 0.0012), vec3(30.0)) * Ts, edge); }
    }
    // Sun, squashed by refraction when it touches the horizon
    float el = asin(d.z), se = asin(uSun.z), fl = mix(0.86, 1.0, smoothstep(-uDip, -uDip + 0.05, se));
    float da = acos(clamp(dot(normalize(vec3(d.xy, 0.0)), normalize(vec3(uSun.xy, 0.0))), -1.0, 1.0)) * cos(el), dv = (el - se) / fl;
    float sr = sqrt(da * da + dv * dv) / 0.00465;
    if (sr < 1.6){ float disc = smoothstep(1.0 + uPix / 0.00465, 1.0 - uPix / 0.00465, sr); float ld = 1.0 - 0.55 * (1.0 - sqrt(max(0.0, 1.0 - min(1.0, sr * sr))));
      c += min(uSunE * 14700.0 * Ts * ld, vec3(900.0)) * disc; }
    // thin ice cloud above
    if (d.z > 0.004 && uSkyCfg.w > 0.0){
      float hc = 12.9 - uH, tc = -b + sqrt(b * b + hc * (2.0 * RB + uH + 12.9)); vec2 q = d.xy * tc + uDrift;
      mat2 R = mat2(0.94, 0.34, -0.34, 0.94); q = R * q;
      vec4 w0 = texture(uW, q / 240.0 + 0.2), w1 = texture(uW, (q + w0.rg * 26.0) * vec2(1.0, 1.7) / 290.0), w2 = texture(uW, (q * vec2(1.0, 2.3) + w0.gb * 34.0) / 61.0);
      float a = smoothstep(0.52, 1.02, w1.b * 0.62 + w2.b * 0.44 - 0.02) * uSkyCfg.w; a = 1.0 - exp(-a * min(3.0, 0.22 / d.z));
      a *= smoothstep(0.004, 0.03, d.z);
      vec3 up = normalize(vec3(d.xy * tc, RB + 12.9)); vec3 k = uKeyL > 0.5 ? uMoon : uSun, kE = uKeyL > 0.5 ? uMoonE : uSunE; float cc = dot(d, k);
      vec3 ci = kE * toSun(12.9, dot(up, k)) * (hg(cc, 0.62) * 0.42 + 0.045) + uAmbT * 0.45 + uAmbH * 0.35;
      c = mix(c, ci, a * 0.6);
    }
  }
  vec4 cl = bicubic(uCloud, vUv); c = c * cl.a + cl.rgb;
  vec4 w = texture(uWing, vUv); c = c * (1.0 - w.a) + w.rgb;
  // the lamps at the wing tip
  vec2 q1 = (vUv - uTip.xy) * uRes, q2 = (vUv - uTip2.xy) * uRes; float r1 = dot(q1, q1), r2 = dot(q2, q2), s = uTip.z * uTip.z;
  c += uTipC * (exp(-r1 / (s * 1.3)) + 0.10 / (1.0 + r1 / (s * 9.0)) * exp(-r1 / (s * 900.0)));
  c += uTip2C * (exp(-r2 / (s * 1.6)) + 0.12 / (1.0 + r2 / (s * 12.0)) * exp(-r2 / (s * 2600.0)));
  o = vec4(min(c, vec3(900.0)), 1.0);
}`;

export const STARV = HEAD + LUTS + CAMERA + `
uniform mat3 uEq; uniform float uH, uStarE, uSize, uTime, uBlind;
layout(location=0) in vec4 aS; layout(location=1) in float aC; out vec3 vC; out vec2 vP;
void main(){
  vec3 d = uEq * aS.xyz; vec3 c = d * uCam; vec2 p = (c.xy / c.z - uProj.xy) / uProj.zw; vP = p;
  float tw = 1.0 + 0.10 * sin(uTime * (5.0 + fract(aS.x * 91.0) * 6.0) + aS.y * 700.0) * smoothstep(0.35, -0.05, d.z);
  vec3 col = mix(vec3(0.72, 0.84, 1.0), vec3(1.0, 0.9, 0.76), smoothstep(-0.1, 0.9, aC)); col = mix(col, vec3(1.0, 0.72, 0.45), smoothstep(0.9, 1.8, aC));
  vC = col * uStarE * pow(10.0, -0.4 * aS.w + uBlind * (0.15 * aS.w - 0.42)) * mix(toSpace(uH, d.z), vec3(dot(toSpace(uH, d.z), vec3(0.2, 0.6, 0.2))), 0.6) * tw * smoothstep(-0.0535, -0.045, d.z);
  float big = 1.0 + 0.30 * clamp(2.6 - aS.w, 0.0, 4.5); gl_PointSize = uSize * big * (1.0 - 0.18 * uBlind); vC /= big; gl_Position = c.z > 0.0 ? vec4(p * 2.0 - 1.0, 0.0, 1.0) : vec4(9.0);
}`;
export const STARF = HEAD + `
uniform sampler2D uCloud, uWing; in vec3 vC; in vec2 vP; out vec4 o;
void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float g = exp(-dot(q, q) * 4.5) - 0.011; if (g <= 0.0) discard;
  o = vec4(min(vC * g, vec3(6.0)) * texture(uCloud, vP).a * (1.0 - texture(uWing, vP).a), 0.0); }`;

// ---- the wing

export const WINGV = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aU;
uniform mat3 uBody, uCam; uniform vec3 uEye; uniform vec4 uProj; uniform float uSide, uFlex;
centroid out vec3 vN, vD, vU, vB;
void main(){
  vec3 p = aP; float s = clamp((p.y - 2.0) / 15.0, 0.0, 1.15), k = uFlex * pow(s, 2.1); p.z += k;
  vec3 n = aN; n.y -= n.z * uFlex * 2.1 * pow(s, 1.1) / 15.0; vB = p;
  p.y *= uSide; n.y *= uSide; vec3 e = uEye; e.y *= uSide;
  vec3 v = uBody * (p - e); vN = uBody * n; vD = v; vU = aU;
  vec3 c = v * uCam; vec2 q = (c.xy - uProj.xy * c.z) / uProj.zw * 2.0 - c.z;
  gl_Position = vec4(q, (c.z - 1.0) * 0.98, c.z);
}`;
export const WINGF = HEAD + LUTS + LIGHTS + SKYMAP + `
uniform sampler2D uEnv; uniform vec3 uAmbT, uAmbH, uTipB, uTipC, uStrobeC, uBeacon; uniform vec4 uEnvMap; uniform float uKeyL;
centroid in vec3 vN, vD, vU, vB; out vec4 o;
vec3 env(vec3 d){ return texture(uEnv, skyUv(d, uEnvMap)).rgb; }
float ln(float x, float c, float w){ float f = fwidth(x); return 1.0 - smoothstep(w, w + f * 1.2, abs(x - c)); }
float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
void main(){
  vec3 N = normalize(vN), V = normalize(-vD); if (dot(N, V) < 0.0) N = -N;
  float s = vU.x, c = vU.y, wl = vU.z; // span in metres from the root, chord fraction, how far up the winglet
  bool top = vN.z > 0.0 || wl > 0.02;
  vec3 alb = vec3(0.50, 0.51, 0.52); float rough = 0.34, f0 = 0.045, metal = 0.0;
  // polished leading edge, then painted panels
  float le = smoothstep(0.135, 0.125, c) * step(wl, 0.03); metal = le * 0.8; alb = mix(alb, vec3(0.62, 0.62, 0.63), le); rough = mix(rough, 0.3, le);
  alb = mix(alb, vec3(0.42, 0.43, 0.445), smoothstep(0.135, 0.145, c) * smoothstep(0.60, 0.59, c) * (1.0 - step(0.02, wl)));
  float pan = hs(vec2(floor(s / 1.35), floor(c * 6.0))); alb *= 0.965 + 0.07 * pan;
  float g = 0.0, w = 0.006;
  if (wl < 0.02){
    g = max(g, ln(c, 0.13, 0.0022)); g = max(g, ln(c, 0.60, 0.003) * step(s, 13.2)); g = max(g, ln(c, 0.745, 0.0045));
    float m = step(0.60, c) * step(c, 0.745) * step(s, 12.6); g = max(g, ln(mod(s - 0.4, 2.05), 1.0, 0.018) * m);
    g = max(g, ln(mod(s, 3.1), 1.4, 0.012) * step(c, 0.13)); g = max(g, ln(s, 11.4, 0.028) * step(0.745, c)); g = max(g, ln(s, 4.6, 0.03) * step(0.745, c)); g = max(g, ln(s, 14.5, 0.028) * step(0.745, c));
    g = max(g, 0.35 * ln(mod(s, 1.35), 0.6, 0.008) * step(0.14, c) * step(c, 0.6)); g = max(g, 0.3 * ln(c, 0.37, 0.0016));
    float ri = smoothstep(0.35, 0.1, length(vec2(fract(s * 14.0) - 0.5, (fract(c * 5.4) - 0.92) * 9.0))); g = max(g, ri * 0.18 * step(0.14, c) * exp(-fwidth(s) * 22.0));
    alb = mix(alb, vec3(0.09), ln(c, 0.175, 0.0022) * step(s, 10.5) * 0.6); // walk line
    float cb = step(0.745, c) ; alb *= 1.0 + 0.05 * cb;
    float dirt = 0.5 + 0.5 * sin(s * 9.0 + sin(s * 23.0) * 1.4); alb *= 1.0 - 0.035 * dirt * smoothstep(0.3, 0.95, c);
  } else {
    alb = mix(vec3(0.66), vec3(0.045, 0.095, 0.16), smoothstep(0.36, 0.375, wl + (c - 0.5) * 0.16)); rough = 0.22;
    alb = mix(alb, vec3(0.62, 0.36, 0.14), smoothstep(0.012, 0.0, abs(wl + (c - 0.5) * 0.16 - 0.345) - 0.009));
    float l2 = smoothstep(0.09, 0.075, c); metal = l2 * 0.75; alb = mix(alb, vec3(0.6), l2);
  }
  alb *= 1.0 - 0.72 * g; rough += g * 0.3;
  vec3 k = uKeyL > 0.5 ? uMoon : uSun, kE = uKeyL > 0.5 ? uMoonE : uSunE;
  vec3 sun = kE * toSun(uH, k.z);
  vec3 hz = env(normalize(vec3(N.xy + vec2(1e-4), 0.05))), opp = env(normalize(vec3(-V.xy, 0.06)));
  vec3 amb = mix(uAmbH * 0.55 + uAmbT * 0.35, uAmbT, clamp(N.z * 0.5 + 0.5, 0.0, 1.0)) + hz * 0.35 * (1.0 - abs(N.z));
  float nl = max(0.0, dot(N, k)), nv = max(0.03, dot(N, V));
  vec3 F0 = mix(vec3(f0), alb, metal), F = F0 + (1.0 - F0) * pow(1.0 - nv, 5.0) * (1.0 - rough * 0.75);
  vec3 R = reflect(-V, N); R.z = abs(R.z) + 0.01 ; vec3 rs = (env(normalize(R)) * 2.0 + env(normalize(R + vec3(0, 0, rough * 0.7))) + env(normalize(R + vec3(0.12, 0, rough * 0.3))) + env(normalize(R - vec3(0.12, 0, -rough * 0.3)))) / 5.0;
  vec3 h = normalize(k + V); float nh = max(0.0, dot(N, h)), a2 = rough * rough * rough * rough * 2.0 + 0.002, dd = nh * nh * (a2 - 1.0) + 1.0;
  float D = min(a2 / (PI * dd * dd), 60.0) * step(-0.5, wl);
  vec3 col = alb * (1.0 - metal) * (amb * 0.9 + sun * nl / PI) + F * rs + sun * nl * D * F * 0.25 / max(0.12, nv + nl);
  vec3 lt = uTipB - vB; float d2 = dot(lt, lt) + 0.05; float wrapL = 0.35 + 0.65 * max(0.0, dot(normalize(aN2(vN)), vec3(0.0)));
  col = mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))) * vec3(1.04, 1.0, 1.0), col, 0.84);
  col += alb * (uTipC * exp(-d2 * 1.1) * 1.3 + uStrobeC * (0.10 / d2 + 0.02) ) ;
  col += alb * uBeacon * (0.35 + 0.65 * smoothstep(12.0, 2.0, s)) * max(0.0, N.z);
  o = vec4(min(col, vec3(5.0)), 1.0);
}`.replace("float wrapL = 0.35 + 0.65 * max(0.0, dot(normalize(aN2(vN)), vec3(0.0)));", "");

// ---- light through the window, spread by the glass and by the lens

const WINDOW = `
uniform vec4 uWin;   // centre x, y and height in pixels, shade opening 0 to 1
uniform float uAsp;
float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
float pane(vec2 q){ q.x /= 1.0 + 0.030 * (1.0 - 4.0 * q.y * q.y); return rbox(q, vec2(uAsp, 0.5), 0.155); }
float shadeY(){ return mix(-0.5, 0.468, uWin.w); }
float shadeEdge(vec2 q){ float x = abs(q.x); return shadeY() - 0.012 * smoothstep(0.105, 0.075, x); }
`;
export const GATHER = HEAD + WINDOW + `
uniform sampler2D uOut; uniform vec4 uOutR; uniform vec2 uView; in vec2 vUv; out vec4 o;
void main(){
  vec2 px = vUv * uView, q = (px - uWin.xy) / uWin.z; float d = pane(q); vec2 uv = (px - uOutR.xy) / uOutR.zw, e = 1.1 / vec2(textureSize(uOut, 0));
  float f = 2.0 / uWin.z; float m = smoothstep(f, -f, d) * smoothstep(-f, f, shadeEdge(q) - q.y);
  if (m <= 0.0 || any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))){ o = vec4(0, 0, 0, 1); return; }
  vec3 c = (texture(uOut, uv + e * vec2(-1, -1)).rgb + texture(uOut, uv + e * vec2(1, -1)).rgb + texture(uOut, uv + e * vec2(-1, 1)).rgb + texture(uOut, uv + e * vec2(1, 1)).rgb) * 0.25;
  o = vec4(min(c, vec3(700.0)) * m, 1.0);
}`;
export const DOWN = HEAD + `
uniform sampler2D uS; in vec2 vUv; out vec4 o;
void main(){ vec2 e = 1.0 / vec2(textureSize(uS, 0)); vec4 c = texture(uS, vUv) * 0.25;
  c += (texture(uS, vUv + e * vec2(1.5, 0.5)) + texture(uS, vUv + e * vec2(-1.5, -0.5)) + texture(uS, vUv + e * vec2(-0.5, 1.5)) + texture(uS, vUv + e * vec2(0.5, -1.5))) * 0.1875; o = c; }`;
export const UP = HEAD + `
uniform sampler2D uS, uB; uniform float uK; in vec2 vUv; out vec4 o;
void main(){ vec2 e = 1.0 / vec2(textureSize(uS, 0)); vec4 c = texture(uS, vUv) * 4.0;
  c += (texture(uS, vUv + e * vec2(1, 0)) + texture(uS, vUv - e * vec2(1, 0)) + texture(uS, vUv + e * vec2(0, 1)) + texture(uS, vUv - e * vec2(0, 1))) * 2.0;
  c += texture(uS, vUv + e) + texture(uS, vUv - e) + texture(uS, vUv + e * vec2(1, -1)) + texture(uS, vUv + e * vec2(-1, 1));
  o = mix(texture(uB, vUv), c / 16.0, uK); }`;

export const COMPOSITE = HEAD + HASH + WINDOW + `
uniform sampler2D uOut, uBloom, uWide, uScratch, uFrost; uniform vec4 uOutR; uniform vec2 uView, uGlassOff; uniform vec3 uSunQ; uniform float uAdapt, uFrame, uCabin, uNight, uPxr, uFade, uRead; uniform vec2 uSquash;
in vec2 vUv; out vec4 o;
vec3 aces(vec3 v){
  v = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * v;
  v = (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.4329510) + 0.238081);
  return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * v, 0.0, 1.0);
}
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash1(i), hash1(i + vec2(1, 0)), f.x), mix(hash1(i + vec2(0, 1)), hash1(i + vec2(1, 1)), f.x), f.y); }
vec3 knee(vec3 c){ return c / (1.0 + 0.45 * max(c.r, max(c.g, c.b))); }
vec3 wide(vec2 px){
  vec2 u = px / uView, e = 0.85 / vec2(textureSize(uWide, 0));
  return (texture(uWide, u + e * vec2(1, 0.4)).rgb + texture(uWide, u + e * vec2(-0.4, 1)).rgb + texture(uWide, u - e * vec2(1, 0.4)).rgb + texture(uWide, u - e * vec2(-0.4, 1)).rgb) * 0.25;
}
vec3 glowThru(vec2 u){ vec3 a = vec3(0.0); float w = 0.0; for (int i = 0; i < 20; i++){ float k = float(i) * 2.39996, r = sqrt((float(i) + 0.5) / 20.0); float g = exp(-r * r * 1.6); a += g * min(textureLod(uOut, clamp(u + vec2(cos(k), sin(k)) * r * 0.13, 0.0, 1.0), 5.0).rgb, vec3(1.6)); w += g; } return a / w; }
void main(){
  vec2 px = vUv * uView, q = (px - uWin.xy) / uWin.z; float f = 1.0 / uWin.z;
  float d = pane(q); vec2 g = normalize(vec2(pane(q + vec2(0.002, 0)) - d, pane(q + vec2(0, 0.002)) - d) + 1e-6);
  vec3 bloom = texture(uBloom, vUv).rgb, wl = wide(px);
  vec3 cab = vec3(1.0, 0.89, 0.77) * uCabin;
  vec3 c;
  vec3 ghost = vec3(0.0);
  vec3 room = textureLod(uOut, vec2(0.5), 6.0).rgb * uWin.w;
  // the glass
  vec2 ouv = (px - uOutR.xy) / uOutR.zw;
  vec3 view = texture(uOut, clamp(ouv, 0.0, 1.0)).rgb;
  {
    vec2 qs = q + uGlassOff; vec2 qm = q + uGlassOff * 2.2;
    vec3 sc = texture(uScratch, qs + 0.5).rgb; vec2 ax = sc.rg * 2.0 - 1.0; vec2 ts = uSunQ.xy - q; float r = length(ts) + 1e-4; ts /= r;
    vec2 t2 = vec2(ts.x * ts.x - ts.y * ts.y, 2.0 * ts.x * ts.y); // twice the angle to the Sun
    float al = max(0.0, -dot(ax, t2)); // a scratch shines when it runs across the direction to the Sun
    float gl = pow(al, 4.0) * sc.b * 2.6;
    view += (bloom * 0.8 + wl * 0.6) * gl * (0.55 + 2.2 * exp(-r * 5.0));
    view += (bloom + wl) * sc.b * 0.03;
    vec3 sg = min(textureLod(uBloom, (uSunQ.xy * uWin.z + uWin.xy) / uView, 0.0).rgb, vec3(14.0));
    view += sg * vec3(1.0, 0.66, 0.36) * (0.040 * exp(-r * 12.0) + 0.021 * exp(-r * 4.2));
    // breather hole in the middle pane, with the frost that grows round it
    vec2 h = qm - vec2(0.0, -0.375); float hr = length(h), ho = 0.0062;
    float fr = texture(uFrost, clamp(h / 0.26 + 0.5, 0.0, 1.0)).r * smoothstep(0.128, 0.07, hr);
    float haze = exp(-hr * hr * 900.0);
    vec3 lit = wl * 1.5 + bloom * 0.55 + cab * 0.6;
    view = mix(view, lit, clamp(fr * 0.85 + haze * 0.26, 0.0, 0.85));
    float ring = smoothstep(0.0032, 0.0, abs(hr - ho) - 0.0004);
    view = mix(view, view * 0.34 + lit * 0.12, ring * 0.85); view += bloom * 0.4 * smoothstep(0.0018, 0.0, abs(hr - ho * 0.72)) * smoothstep(0.0, 0.006, h.y);
    // the inner pane gives back a little of the cabin
    float refl = exp(-pow(length((q - vec2(-0.13, 0.21)) * vec2(1.0, 2.6)) * 9.0, 2.0)) + 0.6 * exp(-pow(length((q - vec2(0.21, 0.31)) * vec2(1.0, 2.6)) * 12.0, 2.0));
    view += cab * (0.05 * refl + 0.008) ;
    // and, by night, the reading light over the seat: once from each pane
    vec2 l1 = q - uGlassOff * 9.0 - vec2(0.225, 0.345), l2 = l1 - vec2(0.013, -0.010);
    float lampR = smoothstep(0.0110, 0.0075, length(l1)) + 0.30 * smoothstep(0.0110, 0.0070, length(l2)) + 0.10 * exp(-length(l1) * 26.0) + 0.02 * refl;
    ghost = vec3(1.0, 0.66, 0.34) * uRead * lampR * 5.0;
    view += bloom * 0.085 + wl * 0.03;
  }
  // the shade: a sheet of ivory plastic in its own slot
  float ey = shadeEdge(q), sd = q.y - ey;
  {
    float lip = smoothstep(0.034, 0.030, sd), face = 0.5 + 0.5 * n2(vec2(q.x * 900.0, q.y * 40.0));
    float grip = smoothstep(0.085, 0.080, abs(q.x)) * smoothstep(0.0225, 0.0205, sd) * smoothstep(0.0075, 0.0095, sd);
    float bev = smoothstep(0.004, 0.0, abs(sd - 0.032)), under = smoothstep(0.007, 0.0, sd);
    vec3 thru = wide(px) * 0.05 + glowThru(ouv) * vec3(0.075, 0.041, 0.018);
    vec3 s = vec3(0.80, 0.76, 0.69) * (cab * (0.62 + 0.26 * q.y + 0.035 * face) + wl * (0.075 + 0.42 * exp(-max(sd, 0.0) * 26.0))) + thru * (1.0 - 0.75 * lip);
    s *= 1.0 + 0.16 * bev - 0.32 * grip + 0.10 * lip; s += bloom * under * 0.35;
    s *= mix(0.45, 1.0, smoothstep(0.0, -0.03, d)) * mix(0.75, 1.0, smoothstep(0.53, 0.40, q.y));
    float leak = smoothstep(0.0042, 0.0012, abs(d + 0.0052)) * smoothstep(-0.02, 0.06, sd) * (0.55 + 0.45 * n2(vec2(q.y * 23.0, sign(q.x) * 4.0)));
    s += glowThru(ouv + vec2(sign(q.x) * 0.02, 0.0)) * vec3(1.0, 0.72, 0.42) * leak * 0.55 * (1.0 - smoothstep(0.5, 0.95, uWin.w));
    view = mix(view * mix(0.55, 1.0, smoothstep(0.0, -0.012, sd)), s, smoothstep(-f * 1.5, f * 1.5, sd));
  }
  // the reveal and the wall, lit by whatever comes through
  {
    float e = clamp((d - 0.012) / 0.098, 0.0, 1.0);          // across the reveal
    float slope = mix(0.93, 0.62, e) * (1.0 - smoothstep(0.80, 1.0, e)); // how much it faces the middle
    vec2 mir = px - g * (d * 2.0 + 0.16) * uWin.z;
    vec3 src = knee(wide(mir)) * 1.2 + knee(wide(px - g * (d + 0.02) * uWin.z)) * 1.1 + knee(bloom) * 0.35; src = mix(src, room * 1.6, 0.30);
    float grain = n2(px * 0.62 * uPxr) - 0.5, grain2 = n2(px * 0.21 * uPxr + 40.0) - 0.5;
    vec3 rev = vec3(0.70, 0.665, 0.61) * (src * (0.26 * slope + 0.02) * mix(1.15, 0.62, e) + cab * (0.40 + 0.55 * (1.0 - slope) + 0.32 * g.y * -slope));
    // wall: curved with the fuselage, one seam between windows
    float seam = abs(abs(q.x) - 0.80), ax = abs(q.x), over = max(0.0, ax - 0.80);
    // the wall leans in overhead, where the cabin light washes it, and each panel bows a little toward its seams
    float curve = (0.52 + 1.05 * smoothstep(-0.62, 0.78, q.y)) * (1.0 - 0.34 * smoothstep(0.42, 0.80, ax) * step(ax, 0.80)) * (1.0 + 0.25 * exp(-over * 40.0) * step(0.80, ax));
    float next = exp(-pow((ax - 1.12) / 0.20, 2.0)) * (0.75 + 0.25 * q.y);   // light from the windows of the rows in front and behind
    float cw = 0.17 + 0.34 * max(0.0, 0.62 - q.y), cone = exp(-pow((q.x - 0.70 + 0.10 * q.y) / cw, 2.0)) * (0.17 / cw) * smoothstep(-0.75, 0.35, q.y);
    vec3 lampW = vec3(1.0, 0.74, 0.45) * uRead * cone;
    vec3 wal = vec3(0.60, 0.572, 0.53) * (cab * curve + wl * 0.22 + room * 0.065 * (0.7 + 0.6 * exp(-dot(q, q) * 1.4)) + wide(px - g * d * uWin.z) * 0.055 * exp(-max(d - 0.1, 0.0) * 5.0));
    wal += vec3(0.60, 0.572, 0.53) * (lampW + room * vec3(0.10) * next);
    wal *= 1.0 + 0.075 * grain + 0.06 * grain2;
    wal *= 1.0 - 0.6 * smoothstep(0.0032, 0.0008, seam); wal *= 1.0 + 0.14 * smoothstep(0.012, 0.004, abs(seam - 0.007));
    wal *= 1.0 - 0.30 * exp(-max(d - 0.125, 0.0) * 34.0);                                       // soft shadow under the lip
    rev += vec3(0.70, 0.665, 0.61) * lampW * 0.5 * (0.35 + 0.65 * max(0.0, -g.x)); rev *= 1.0 + 0.03 * grain;
    float lip = exp(-pow((d - 0.112) / 0.0085, 2.0));
    vec3 w = mix(rev, wal, smoothstep(0.108, 0.130, d));
    w += vec3(0.8, 0.76, 0.70) * lip * (cab * (0.30 + 0.25 * g.y) + src * 0.045);
    // the seal at the glass, and the slot the shade runs in
    float seal = smoothstep(0.0125, 0.0095, d); w = mix(w, vec3(0.05) * (cab + src * 0.55), seal);
    w *= 1.0 - 0.5 * exp(-pow((d - 0.0155) / 0.0032, 2.0));
    w += bloom * 0.020;
    float soft = f * 1.6 + 0.0016; c = mix(view, w, smoothstep(-soft, soft, d));
  }
  c += bloom * 0.035 * smoothstep(-0.01, 0.01, d);
  vec2 v = (vUv - 0.5) * vec2(1.0, 0.8); c *= 1.0 - 0.55 * dot(v, v);
  c *= uAdapt;
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= pow(max(lum, 2e-5) / 0.22, -mix(uSquash.x, uSquash.y, smoothstep(0.004, -0.004, d) * smoothstep(0.004, -0.002, sd))); lum = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, lum * vec3(0.80, 0.98, 1.28), 0.42 * uNight * smoothstep(0.42, 0.0, lum) * smoothstep(0.004, -0.004, d)); // eyes lose colour in the dark
  c += ghost * smoothstep(0.002, -0.004, d) * smoothstep(0.002, -0.002, sd);
  float warm = clamp((c.r - c.b) / (c.r + c.b + 1e-4), 0.0, 1.0); c *= vec3(1.0 + 0.07 * warm, 1.0 - 0.10 * warm, 1.0 - 0.10 * warm);
  c = aces(c * 1.12); lum = clamp(dot(c, vec3(0.333)), 0.0, 1.0);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.12);
  c = mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float g1 = hash1(gl_FragCoord.xy + mod(uFrame, 61.0) * 13.0) + hash1(gl_FragCoord.xy + 9000.0 + mod(uFrame, 53.0) * 7.0) - 1.0;
  c += g1 * (0.005 + 0.016 * lum * (1.0 - lum) * 4.0 * 0.8) ;
  o = vec4(clamp(c, 0.0, 1.0) * uFade, 1.0);
}`;
