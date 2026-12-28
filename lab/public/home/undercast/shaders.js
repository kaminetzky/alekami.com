// All the GLSL. Metres, x east, y north, z up, zero at the mean height of the cloud tops. Positions are relative to the aircraft.

export const FULL = `
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;

const HASH = `
uvec2 pcg(uvec2 v){ v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v = v ^ (v >> 16u); v.x += v.y * 1664525u; v.y += v.x * 1664525u; return v ^ (v >> 16u); }
vec2 h2(vec2 c, int s){ return vec2(pcg(uvec2(ivec2(c) + ivec2(32768 + s * 1031, 32768 - s * 619)))) * (1.0 / 4294967296.0); }
`;

const WAVE = HASH + `
float gn(vec2 p, int s){
  vec2 i = floor(p), f = p - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); float a[4];
  for (int k = 0; k < 4; k++){ vec2 e = vec2(float(k & 1), float(k >> 1)); float t = h2(i + e, s).x * 6.2831853; a[k] = dot(vec2(cos(t), sin(t)), f - e); }
  return mix(mix(a[0], a[1], u.x), mix(a[2], a[3], u.x), u.y) * 1.45;
}
`;

// ---- a small tile of three dimensional noise: puffs in red, finer puffs in green, soft waves in blue
export const NOISE = `
uniform float uZ; uniform float uN; out vec4 o;
uvec3 h3(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v = v ^ (v >> 16u); v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 hash3(vec3 p, float m, int s){ p = p - m * floor(p / m); return vec3(h3(uvec3(ivec3(p)) + uvec3(s * 17, s * 59, s * 83))) / 4294967295.0; }
float puff(vec3 p, float m, int s){
  p *= m; vec3 c = floor(p), f = p - c; float d = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++){
    vec3 o = vec3(float(x), float(y), float(z)), q = o + hash3(c + o, m, s) - f; d = min(d, dot(q, q)); }
  return 1.0 - clamp(d, 0.0, 1.0);
}
float grad(vec3 c, vec3 f, float m, int s){ return dot(normalize(hash3(c, m, s) * 2.0 - 0.9999), f); }
float wave(vec3 p, float m, int s){
  p *= m; vec3 c = floor(p), f = p - c, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = mix(grad(c, f, m, s), grad(c + vec3(1, 0, 0), f - vec3(1, 0, 0), m, s), u.x), b = mix(grad(c + vec3(0, 1, 0), f - vec3(0, 1, 0), m, s), grad(c + vec3(1, 1, 0), f - vec3(1, 1, 0), m, s), u.x);
  float d = mix(grad(c + vec3(0, 0, 1), f - vec3(0, 0, 1), m, s), grad(c + vec3(1, 0, 1), f - vec3(1, 0, 1), m, s), u.x), e = mix(grad(c + vec3(0, 1, 1), f - vec3(0, 1, 1), m, s), grad(c + vec3(1, 1, 1), f - vec3(1, 1, 1), m, s), u.x);
  return mix(mix(a, b, u.y), mix(d, e, u.y), u.z);
}
void main(){
  vec3 p = vec3(gl_FragCoord.xy / uN, uZ);
  float w = wave(p, 4.0, 1) + wave(p, 8.0, 2) * 0.5 + wave(p, 16.0, 3) * 0.25;
  float r = puff(p, 5.0, 11) * 0.6 + puff(p, 10.0, 12) * 0.27 + puff(p, 20.0, 13) * 0.13;
  float g = puff(p, 9.0, 21) * 0.55 + puff(p, 18.0, 22) * 0.29 + puff(p, 32.0, 23) * 0.16;
  o = vec4(clamp((r - 0.32) * 1.72, 0.0, 1.0), clamp((g - 0.3) * 1.7, 0.0, 1.0), clamp(w * 0.62 + 0.5, 0.0, 1.0), 1.0);
}`;

// ---- the top of the cloud as a map: height, height of the shadow, height of the wide forms alone, roughness
export const DECK = WAVE + `
uniform vec2 uOrg; uniform float uTexel; uniform vec2 uWind; uniform vec4 uForm; out vec4 o;
// round tops that meet in soft creases, each with its own size
float dome(vec2 p, int s){
  vec2 i = floor(p), f = p - i; float k = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 e = vec2(float(x), float(y)), h = h2(i + e, s), g = h2(i + e, s + 57), r = e + 0.5 + (h - 0.5) * 0.92 - f;
    float w = 0.62 + 0.40 * g.x, d = dot(r, r) / (w * w);
    k += exp(7.0 * (0.62 + 0.38 * g.y) * (1.0 - d));
  }
  return log(k + 1.0) / 7.0;
}
float cap(float h){ return h < 58.0 ? h : 58.0 + 40.0 * (1.0 - exp((58.0 - h) / 40.0)); }             // tops stay well below us, who fly at 175 m: closer ones are a blur
float fade(float wave){ return smoothstep(2.6, 6.0, wave / uTexel); }
void main(){
  vec2 p = uOrg + (gl_FragCoord.xy - 0.5) * uTexel;
  vec2 q = vec2(dot(p, uWind), dot(p, vec2(-uWind.y, uWind.x)) * 0.66);     // longer across the wind than along it
  float swell = gn(q / 7900.0, 1) * 26.0 + gn(q / 3300.0, 2) * 26.0;
  float bank = smoothstep(-0.22, 0.42, 0.75 * gn(q / 3700.0 + 7.3, 3) + 0.75 * gn(q / 1500.0, 4));   // banks of billows, and silk between them
  vec2 w = vec2(gn(q / 1250.0, 5), gn(q / 1250.0, 6)) * 260.0 + vec2(gn(q / 420.0, 7), gn(q / 420.0, 8)) * 70.0;
  float a0 = dome((q + w) / 1750.0, 15), a = dome((q + w) / 860.0, 9), b = dome((q + w * 0.8) / 400.0, 10);
  float c = dome((q + w * 0.55) / 185.0, 11), d = dome((q + w * 0.4) / 88.0, 12), e = dome((q + w * 0.3) / 40.0, 13);
  float big = smoothstep(0.62, 0.95, a) * smoothstep(0.15, 0.6, gn(q / 2600.0, 14));                    // now and then a tall one
  float lum = 0.30 + 0.70 * bank;
  float wide = swell + (bank - 0.6) * 46.0 + (a0 - 0.5) * 90.0 * uForm.x * (0.6 + 0.4 * bank) + lum * (a - 0.5) * 46.0 * uForm.x + big * bank * 50.0 * uForm.w;
  float h = wide + lum * ((b - 0.45) * 52.0 * (0.4 + 0.8 * a) * uForm.y * fade(400.0)
    + ((c - 0.45) * 28.0 * fade(185.0) + (d - 0.45) * 15.0 * fade(88.0) + (e - 0.45) * 7.0 * fade(40.0)) * (0.35 + 0.8 * b) * uForm.z);
  h = cap(h); wide = cap(wide);
  o = vec4(h, h, wide, 0.22 + 0.78 * lum * (0.35 + 0.75 * b));
}`;
// Where the sunlight ends: each pass looks twice as far towards the Sun as the one before.
export const SHADE = `
uniform sampler2D uMap; uniform vec2 uStep; uniform float uFall; uniform float uSize; out vec4 o;
void main(){ vec2 u = gl_FragCoord.xy / uSize; vec4 m = texelFetch(uMap, ivec2(gl_FragCoord.xy), 0); m.g = max(m.g, texture(uMap, u + uStep).g - uFall); o = m; }`;
// The first of those passes takes the shadows of far hills from the wider map.
export const SHADE0 = `
uniform sampler2D uMap; uniform sampler2DArray uWider; uniform vec4 uTo; uniform vec2 uFar; uniform float uFall; uniform float uSize; out vec4 o;
void main(){ vec2 u = gl_FragCoord.xy / uSize; vec4 m = texelFetch(uMap, ivec2(gl_FragCoord.xy), 0); m.g = max(m.g, textureLod(uWider, vec3(u * uTo.x + uTo.yz + uFar, uTo.w), 0.0).g - uFall); o = m; }`;

// ---- mountains that stand out of the cloud: first their height, then each one seen from far away
export const PEAK = WAVE + `
uniform float uSeed; out vec4 o;
void main(){
  vec2 p = gl_FragCoord.xy / 128.0 - 1.0; int s = int(uSeed) * 40 + 100;
  vec2 q = p + 0.11 * vec2(gn(p * 2.1, s), gn(p * 2.1, s + 1)) + 0.03 * vec2(gn(p * 7.0, s + 2), gn(p * 7.0, s + 3));
  vec2 t = (h2(vec2(1.0), s + 6) - 0.5) * vec2(0.62, 0.3); float c = max(0.0, 1.0 - length((q - t) * vec2(1.12, 1.25)) / 0.98), h = c * (0.60 + 0.40 * c);
  for (int k = 0; k < 4; k++){ vec2 e = h2(vec2(float(k), 3.0), s + 4), g = h2(vec2(float(k), 9.0), s + 5);
    float a = 0.32 + 0.42 * g.x; h = max(h, a * (1.0 - length((q - (e - 0.5) * vec2(1.35, 0.7)) * vec2(1.0, 1.2)) / (0.34 + 0.4 * g.y))); }
  float w = 1.0, f = 2.6, a = 0.5, r = 0.0;
  for (int k = 0; k < 6; k++){ float n = 1.0 - abs(gn(q * f, s + 10 + k)) * 1.7; n = max(n, 0.0); n *= n * w; w = clamp(n * 1.7, 0.0, 1.0); r += n * a; a *= 0.52; f *= 2.05; }
  h = h * 0.93 + (r - 0.62) * 0.36 * sqrt(clamp(h, 0.0, 1.0)) * (1.0 - 0.62 * h); vec2 m = abs(p); h *= smoothstep(1.0, 0.72, max(m.x, m.y));
  o = vec4(h, 0.0, 0.0, 1.0);
}`;
export const RIDGE = `
uniform sampler2D uH; uniform vec3 uTo; uniform vec2 uRes; uniform float uWide; uniform vec3 uRock0, uRock1, uSnow0, uSnow1; out vec4 o;
float H(vec2 p){ return textureLod(uH, p * 0.5 + 0.5, 0.0).r; }
void main(){
  vec2 v = gl_FragCoord.xy / uRes; float x = v.x * 2.0 - 1.0, z = v.y, y = -1.0; o = vec4(0.0);
  for (int i = 0; i < 90; i++){ if (H(vec2(x, y)) > z) break; y += 0.0222; }
  if (y > 0.98) return;
  float a = y - 0.0222, b = y; for (int i = 0; i < 6; i++){ float c = 0.5 * (a + b); if (H(vec2(x, c)) > z) b = c; else a = c; }
  vec2 p = vec2(x, b); float e = 0.012, h = H(p);
  vec3 n = normalize(vec3(H(p - vec2(e, 0.0)) - H(p + vec2(e, 0.0)), H(p - vec2(0.0, e)) - H(p + vec2(0.0, e)), 2.0 * e * uWide));
  vec3 l = normalize(vec3(uTo.xy, uTo.z)); float lit = max(0.0, dot(n, l)), t = 0.015, sh = 1.0;
  for (int i = 0; i < 26; i++){ sh = min(sh, 0.5 + (h + uTo.z / uWide * t - H(p + uTo.xy * t)) * 30.0); t += 0.012 + t * 0.09; }
  lit = smoothstep(0.02, 0.55, lit) * clamp(sh, 0.0, 1.0);
  float snow = smoothstep(0.20, 0.42, h + (n.z - 0.62) * 0.75);
  vec3 c = mix(mix(uRock0, uSnow0, snow), mix(uRock1, uSnow1, snow), lit) * (0.72 + 0.28 * n.z + 0.10 * n.x);
  o = vec4(c, 1.0);
}`;

const CAMERA = `
uniform mat3 uCam;       // columns: right, up, ahead
uniform vec4 uProj;      // picture coordinates to the plane one metre ahead: scale x, y, offset x, y
vec3 ray(vec2 uv){ return normalize(uCam * vec3(uv * uProj.xy + uProj.zw, 1.0)); }
`;
const SKY = `
uniform sampler2D uSky; uniform vec3 uSun;
vec3 sky(vec3 d){ vec2 h = d.xy / max(1e-4, length(d.xy)), s = uSun.xy / length(uSun.xy); float e = asin(clamp(d.z, -1.0, 1.0)) / 1.5707963;
  return texture(uSky, vec2(sqrt(max(0.0, 0.5 - 0.5 * dot(h, s))), 0.5 + 0.5 * sign(e) * sqrt(abs(e)))).rgb; }
`;
const FIELD = `
const int LEVELS = 5;
const float RB = 7323000.0;   // the Earth, a little larger than it is, so that straight rays do what bent ones do
uniform sampler2DArray uMap; uniform sampler3D uN; uniform vec4 uLev[LEVELS]; uniform vec4 uNo, uTune; uniform float uZc, uTop; uniform vec3 uPuff;
float edge = 0.47; int coarse = 0;   // coarse: the finest map worth reading; far away one pixel covers a long strip of cloud
vec4 deck(vec2 p){
  vec3 u = vec3(0.0);
  for (int l = coarse; l < LEVELS; l++){ u = vec3(p * uLev[l].z + uLev[l].xy, float(l)); vec2 a = abs(u.xy - 0.5); if (max(a.x, a.y) < edge) break; }
  vec4 m = textureLod(uMap, u, 0.0); m.rgb *= 1.0 - smoothstep(18000.0, 52000.0, length(p)); return m; // the horizon is a line
}
// how dense the cloud is, 0 to 1, z metres above the mean top
float dens(vec3 p, float z, vec4 m, float lod, float soft){
  float up = m.a * uPuff.x; if (z > m.r + up) return 0.0;
  vec3 q = vec3(p.xy, z * 1.2);
  vec4 n = textureLod(uN, q / 560.0 + uNo.xyz, lod);
  float d = m.r + (n.r - 0.5) * 2.0 * up - z;
  if (d < -uPuff.y * 0.5) return 0.0;
  float e = textureLod(uN, q.yzx / 151.0 + uNo.yzx * (560.0 / 151.0), lod + uTune.z).g;
  d = (d + (e - 0.62) * uPuff.y * m.a) / soft;
  return clamp(d, 0.0, 1.0);
}
`;

// ---- the light of the lamps as the cloud sees it: a small map of the plane they fly in, across and up
export const GLOW_V = `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform vec4 uPlane; uniform vec2 uRes; uniform float uReach; out vec4 vC;
void main(){ vec2 g = aP.xy * uPlane.xy + uPlane.zw; gl_Position = vec4(g * 2.0 - 1.0, 0.0, 1.0); gl_PointSize = 6.0 * uReach * uPlane.x * uRes.x; vC = vec4(aC.rgb * aP.w * step(g.y, 0.96), 1.0); }`;
export const GLOW = `
in vec4 vC; out vec4 o;
void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); o = vec4(vC.rgb * (exp(-r * 32.0) + 0.16 * exp(-r * 6.0)) * max(0.0, 1.0 - r), 1.0); }`;

// ---- light through the cloud
export const CLOUD = CAMERA + SKY + FIELD + `
uniform vec2 uRes, uJit; uniform float uFrame, uSteps; uniform vec3 uKey, uSun1, uSun2, uSun3, uAmb0, uAmb1, uAmb2; uniform vec4 uAir; uniform vec2 uOpen; uniform float uFine, uKeen; uniform sampler2D uGlow; uniform mat3 uBoard; uniform vec3 uFrom, uLamp, uMilk; uniform vec4 uPlane; uniform float uReach; uniform vec4 uPool; uniform vec3 uDusk, uFarK;
layout(location=0) out vec4 o; layout(location=1) out vec4 oD;
// what one pixel covers at distance t, seen from a height of z: little across, a lot in depth; this is the middle of the two, in metres
float foot(float t, float z){ return t * sqrt(t / max(z, 70.0)) * uFine; }
float which(float ft){ return clamp(log(ft * uKeen + 1.0) * 0.91, 0.0, 3.999); }                 // the map with that much detail

vec4 smoothDeck(vec2 p, float l){ coarse = int(l); vec4 a = deck(p); coarse++; return mix(a, deck(p), fract(l)); }
float form(vec4 m, float k){ return mix(m.r, m.b, k); }                                       // the height, more and more of the wide forms alone
const vec3 DEEP = vec3(1.9, 0.48, 0.13);                         // the most light that many lamps can give to one place: amber, never yellow
float hg(float c, float g){ float k = 1.0 + g * g - 2.0 * g * c; return (1.0 - g * g) / (k * sqrt(k)); } // 1 is even in all directions
void main(){
  vec2 px = gl_FragCoord.xy; vec3 d = ray((px + uJit) / uRes);
  o = vec4(0.0, 0.0, 0.0, 1.0); oD = vec4(65.0, 0.0, 0.0, 1.0);
  // noise without a pattern: a regular one falls into step with the flight now and then and shows as a mesh on the slopes
  uvec2 h2 = uvec2(px) * uvec2(1597334677u, 3812015801u); uint h1 = (h2.x ^ h2.y) * 1597334677u; h1 ^= h1 >> 16;
  float n = fract(float(h1 & 65535u) / 65536.0 + uFrame * 0.61803399);
  edge = 0.485 - 0.05 * fract(n * 7.31);
  // where the ray enters the layer that can hold cloud, and where it leaves it
  float t0 = 0.0, t1 = 90000.0, gap = uZc - uTop, disc = d.z * d.z - 2.0 * gap / RB;
  if (gap > 0.0){ if (d.z >= 0.0 || disc <= 0.0) return; t0 = RB * (-d.z - sqrt(disc)); t1 = min(t1, RB * (-d.z + sqrt(disc))); }
  else t1 = min(t1, RB * (-d.z + sqrt(disc)));
  float cs = dot(d, uKey);
  vec3 ph = vec3(mix(hg(cs, 0.80), hg(cs, 0.25), uTune.x), mix(hg(cs, 0.45), 1.0, 0.45), 1.0);
  float t = t0 + n * max(8.0, t0 * 0.012), T = 1.0, last = 0.0;
  float wD = 0.0, wS = 0.0; vec3 L = vec3(0.0); bool in_ = false;
  vec4 here = deck(vec2(0.0)); float within = smoothstep(18.0, -14.0, uZc - here.r);       // is the aircraft in the cloud itself
  vec2 kh = normalize(uKey.xy);
  int N = int(uSteps); float far0 = mix(3400.0, 5600.0, fract(n * 3.71));
  for (int i = 0; i < 110; i++){
    if (i >= N || t > t1 || T < 0.015 || t > far0) break;
    vec3 p = d * t; float z = uZc + p.z + t * t / (2.0 * RB), least = max(4.5, t * 0.0062), soft = uPuff.z * clamp(t / 1500.0, 0.4, 1.0), ext = uTune.y / clamp(t / 1500.0, 0.5, 1.0);
    float ft = foot(t, z); coarse = int(which(ft) + fract(n * 5.37) * 0.99);
    vec4 m = deck(p.xy);
    float over = z - (m.r + m.a * uPuff.x), lod = clamp(log2(ft * uKeen), 0.0, 5.0), step_ = min(least, max(0.75 / ext, t * 0.0045));
    if (over > 0.0){ in_ = false; last = t; t += max(least * 1.5, over * mix(0.75, 2.6, smoothstep(900.0, 7000.0, t))); continue; }
    float de = dens(p, z, m, lod, soft);
    if (de <= 0.004){ in_ = false; last = t; t += least; continue; }
    if (!in_ && t > t0 + 1.0){ // the edge, found exactly: a guess with noise in it would show as a mesh
      in_ = true; float a = max(last, t0), b = t;
      for (int k = 0; k < 4; k++){ float c = 0.5 * (a + b); vec3 q = d * c; if (dens(q, uZc + q.z + c * c / (2.0 * RB), deck(q.xy), lod, soft) > 0.004) b = c; else a = c; }
      t = b + step_ * (0.2 + 0.6 * n); continue;
    }
    float sig = de * ext, ds = step_;
    // four samples towards the Sun; beyond the last one the map knows
    float od = 0.0, lt = 0.0, ls = 9.0, sun = 1.0;
    for (int k = 0; k < 4; k++){
      float s = lt + ls * (0.55 + 0.25 * fract(n + float(k) * 0.618)); lt += ls;
      vec3 q = p + uKey * s; float zq = z + uKey.z * s; vec4 mq = deck(q.xy);
      od += dens(q, zq, mq, lod + float(k), uPuff.z * (1.0 + float(k))) * ls;         // wider steps see softer cloud, or their edges would show as grain
      ls *= 2.3;
    }
    sun = smoothstep(-34.0, 20.0, z + uKey.z * lt - deck(p.xy + uKey.xy * lt).g);
    od = od * uTune.y; float far = -log(sun + 0.0025) * 0.8;
    vec3 k = vec3(exp(-od - far), exp(-od * 0.36 - far * 0.75), exp(-od * 0.12 - far * 0.6));
    float rim = 1.0 - 0.72 * exp(-sig * 14.0 - od * 1.1);                          // thin edges scatter light on instead of back
    vec3 S = (uSun1 * ph.x * k.x + uSun2 * ph.y * k.y + uSun3 * ph.z * k.z) * rim * mix(uDusk.z, 1.0, smoothstep(uDusk.x, uDusk.y, t));
    // light from the sky: blue in the valleys, violet on the tops, rose on the slopes that see the glow round the Sun
    float open = smoothstep(uOpen.x, uOpen.y, z - m.b), deep = exp(-max(0.0, m.r - z) * 0.03);
    float side = clamp(0.5 + (m.r - deck(p.xy + kh * 55.0).r) * 0.022, 0.0, 1.0);
    S += mix(uAmb0, mix(uAmb1, uAmb2, side), open) * ((0.4 + 0.6 * deep) * (0.74 + 0.52 * side));
    S = mix(S, uMilk * (0.72 + 0.5 * d.z) * exp(-max(0.0, here.r - uZc) * 0.006), within * exp(-t / 260.0));
    vec3 fp = (p - uFrom) * uBoard;                                                 // where in the frame of the lamps
    if (abs(fp.z) < 150.0) S += DEEP * (1.0 - exp(-uLamp / DEEP * textureLod(uGlow, fp.xy * uPlane.xy + uPlane.zw, 0.0).rgb * exp(-fp.z * fp.z / (2.0 * uReach * uReach))));
    S += uPool.rgb * ((1.0 - k.y) * (0.35 + 0.65 * open) * deep * exp(-fp.z * fp.z / 130000.0) * smoothstep(uPool.w + 190.0, uPool.w - 190.0, abs(fp.x)));   // the name shines on the cloud below
    float a = 1.0 - exp(-sig * ds);
    L += T * a * S; wD += T * a * t; wS += T * a; T *= 1.0 - a; t += ds;
  }
  if (T > 0.015 && t < t1 && d.z < 0.0){
    vec4 m; float z = 0.0, l = 0.0, over = 9.0, q0 = d.z * d.z - 2.0 * (uZc - 140.0) / RB;
    if (uZc > 140.0) t = q0 > 0.0 ? max(t, RB * (-d.z - sqrt(q0))) : 64000.0;                       // down to where far tops can begin
    // very far the hills are only drawn on the surface, no longer in its height: rays that graze them would find a different one each time
    for (int i = 0; i < 30; i++){ z = uZc + d.z * t + t * t / (2.0 * RB); l = which(foot(t, z)); m = smoothDeck(d.xy * t, l); over = z - m.r * mix(1.0, 0.05, smoothstep(5500.0, 10500.0, t)); if (over < 0.5) break; t = min(t + over / max(mix(0.07, 0.006, smoothstep(5500.0, 10500.0, t)) - d.z - t / RB, 0.0025), 64000.0); }
    if (over < 7.0){
    vec2 p = d.xy * t; float e = 6.0 * pow(3.0, l) * 0.8;
    float w = 0.65 * smoothstep(2500.0, 6500.0, t), r0 = form(m, w);
    vec3 nn = normalize(vec3(r0 - form(smoothDeck(p + vec2(e, 0.0), l), w), r0 - form(smoothDeck(p + vec2(0.0, e), l), w), e));
    float mu = max(0.0, dot(nn, uKey) + 0.02), mv = max(0.02, -dot(nn, d)), dim = smoothstep(4500.0, 12000.0, t) * 0.88, lit = mix(smoothstep(mix(-26.0, -64.0, smoothstep(2500.0, 9000.0, t)), 10.0, m.r - m.g) * mu / (mu + mv * 0.5 + 0.02), 0.6, dim); // and the farther, the less contrast
    float glow = clamp(0.5 + 5.0 * dot(nn.xy, kh), 0.0, 1.0);                          // slopes that see the glow are lighter, so that nothing is flat in the shade
    vec3 S = (uSun1 * ph.x * uFarK.x + uSun2 * ph.y * uFarK.y + uSun3 * uFarK.z) * lit + mix(uAmb0, mix(uAmb1, uAmb2, glow), max(dim, smoothstep(uOpen.x, uOpen.y, m.r - m.b))) * (0.62 + 0.56 * glow);
    float hit = T * (1.0 - smoothstep(1.0, 7.0, over)); L += hit * S; wD += hit * t; wS += hit; T -= hit; }
  }
  if (wS < 0.002) return;
  if (T < 0.02) T = 0.0;
  float dist = wD / wS; vec3 at = d * dist;
  // the air in front of it, thin above, thicker just over the cloud
  float zz = max(uZc + at.z + dist * dist / (2.0 * RB), -30.0), dz = zz - uZc, H = uAir.z;
  float mist = abs(dz) < 1.0 ? dist * exp(-uZc / H) : dist * H * (exp(-zz / H) - exp(-uZc / H)) / -dz;
  float f = 1.0 - exp(-dist / uAir.x - max(mist, 0.0) / uAir.y);
  vec3 fog = sky(normalize(vec3(d.xy, 0.012)));
  fog = mix(mix(uAmb2, fog, 0.3), fog, smoothstep(300.0, 2200.0, dist));          // near us most of the haze lies in the shade too
  o = vec4(mix(L, fog * (1.0 - T), f), T); oD = vec4(dist * 0.001, 0.0, 0.0, 1.0);
}`;

// ---- a quarter of the pixels each time, put together over time. Every weight fades out at the edge of its window, so that nothing
// changes in steps from one of the coarse pixels to the next: steps would show as little squares along dark edges.
export const RESOLVE = CAMERA + `
uniform sampler2D uCur, uCurD, uHist; uniform vec2 uLow, uFull, uJit; uniform vec3 uMove; uniform mat3 uCamP; uniform vec4 uProjP; uniform float uReset, uKeep;
out vec4 o;
// the last picture, read with a sharp cubic filter: a plain one would blur a little more with every frame
vec4 before(vec2 uv){
  vec2 p = uv * uFull - 0.5, f = fract(p); p -= f;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w = w1 + w2, a = (p - 0.5) / uFull, b = (p + 0.5 + w2 / w) / uFull, c = (p + 2.5) / uFull;
  vec4 t0 = texture(uHist, vec2(b.x, a.y)), t1 = texture(uHist, vec2(a.x, b.y)), t2 = texture(uHist, b), t3 = texture(uHist, vec2(c.x, b.y)), t4 = texture(uHist, vec2(b.x, c.y));
  vec4 r = t0 * w.x * w0.y + t1 * w0.x * w.y + t2 * w.x * w.y + t3 * w3.x * w.y + t4 * w.x * w3.y;
  // never darker or lighter than what it is made of: a sharp filter draws thin dark lines along bright edges, and the past would keep them
  return clamp(r / (w.x * w0.y + w0.x * w.y + w.x * w.y + w3.x * w.y + w.x * w3.y), min(min(min(t0, t1), min(t2, t3)), t4), max(max(max(t0, t1), max(t2, t3)), t4));
}
void main(){
  vec2 uv = gl_FragCoord.xy / uFull, lp = uv * uLow - uJit; vec2 c = floor(lp);
  vec4 m = vec4(0.0), v = vec4(0.0), s = vec4(0.0); vec4 s1 = s; float ws1 = 0.0, ws = 0.0, wm = 0.0, inv = 0.0, best = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
    vec2 q = c + vec2(float(x), float(y)); ivec2 i = ivec2(clamp(q, vec2(0.0), uLow - 1.0)); vec4 a = texelFetch(uCur, i, 0);
    vec2 e = q + 0.5 - lp; float r = dot(e, e), k = max(0.0, 1.0 - r / 2.25), w = exp(-r * 2.6) * k; k *= k;
    s += a * w; ws += w; s1 += a * k * k; ws1 += k * k; m += a * k; v += a * a * k; wm += k; inv += k / pow(texelFetch(uCurD, i, 0).r, 4.0); best = max(best, exp(-r * 5.0));
  }
  s /= ws; m /= wm; vec4 sd = sqrt(max(v / wm - m * m, 0.0)); float far = pow(wm / inv, 0.25);
  vec3 P = ray(uv) * far * 1000.0 + uMove, cp = P * uCamP; vec2 pu = (cp.xy / cp.z - uProjP.zw) / uProjP.xy;
  if (uReset < 0.5 && cp.z > 0.0 && pu.x > 0.0 && pu.y > 0.0 && pu.x < 1.0 && pu.y < 1.0){
    // far away nothing moves, but thin hills are hit by one ray and missed by the next: there the past counts for more
    float still = smoothstep(3.0, 9.0, far); vec4 box = sd * mix(1.5, 5.0, still) + 0.004;
    s = mix(s, s1 / ws1, still); vec4 h = before(pu); s = mix(mix(h, clamp(h, m - box, m + box), 0.25), s, mix(0.02, 0.10, best) * mix(1.0, 0.35, still) * uKeep);
  }
  o = max(s, 0.0);
}`;

export const COPY = `
uniform sampler2D uIn; uniform vec2 uRes; out vec4 o;
void main(){ o = texture(uIn, gl_FragCoord.xy / uRes); }`;

// ---- sky, stars, Sun, clouds, film
export const PICTURE = CAMERA + SKY + HASH + `
uniform sampler2D uCloud; uniform sampler2DArray uPeaks; uniform vec4 uPk[12]; uniform vec2 uRes; uniform float uPix, uDisc; uniform vec3 uSunC;
out vec4 o;
vec4 smoothly(vec2 uv){
  vec2 sz = vec2(textureSize(uCloud, 0)), p = uv * sz - 0.5, f = fract(p); p -= f;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f);
  vec2 w = w1 + w2, a = (p - 0.5) / sz, b = (p + 0.5 + w2 / w) / sz, c = (p + 2.5) / sz;
  vec4 r = texture(uCloud, vec2(b.x, a.y)) * w.x * w0.y + texture(uCloud, vec2(a.x, b.y)) * w0.x * w.y + texture(uCloud, b) * w.x * w.y + texture(uCloud, vec2(c.x, b.y)) * w3.x * w.y + texture(uCloud, vec2(b.x, c.y)) * w.x * w3.y;
  return max(r / (w.x * w0.y + w0.x * w.y + w.x * w.y + w3.x * w.y + w.x * w3.y), 0.0);
}
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec3 d = ray(uv);
  vec3 c = sky(d);
  float g = length(d - uSun), r = length(vec2(g, (d.z - uSun.z) * 0.32)); // radians, nearly; the air near the horizon presses the disc flat by a twentieth
  c += uSunC * (1.5 * exp(-max(0.0, r - uDisc) / 0.0035) + 0.60 * exp(-g / 0.016) + 0.20 * exp(-g / 0.055) + 0.09 * exp(-g / 0.17));
  c = mix(c, mix(vec3(9.0, 3.3, 1.7), vec3(5.0, 1.6, 0.62), smoothstep(0.2, 1.0, r / uDisc)), smoothstep(uDisc + uPix * 0.7, uDisc - uPix * 0.7, r));
  if (d.z > -0.03 && d.z < 0.13) for (int i = 0; i < 6; i++){
    vec4 a = uPk[i * 2], b = uPk[i * 2 + 1]; float along = dot(d.xy, a.xy); if (along < 0.2) continue;
    vec2 q = vec2((d.x * a.y - d.y * a.x) / along * a.z, d.z / along * a.w + b.x); if (abs(q.x) > 1.0 || q.y > 1.0 || q.y < -0.2) continue;
    vec4 m = textureLod(uPeaks, vec3(q.x * 0.5 + 0.5, max(q.y, 0.01), b.y), log2(max(1.0, uPix * a.z * 256.0)));
    m *= smoothstep(-0.02, 0.03, q.y); c = c * (1.0 - m.a) + mix(m.rgb, sky(normalize(vec3(d.xy, 0.012))) * m.a, 1.0 - (1.0 - b.z) * (1.0 - 0.62 * exp(-max(q.y, 0.0) * 4.5)) * (1.0 - 0.8 * exp(-max(q.y, 0.0) * 22.0)));
  }
  vec4 k = smoothly(uv);
  c = c * k.a + k.rgb;
  o = vec4(c, 1.0);
}`;

// ---- lamps: a small hard light with a fine halo; in the cloud it loses the light and keeps a wide glow
export const LAMP_V = CAMERA + FIELD + `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aC;
uniform mat3 uBoard; uniform vec3 uFrom; uniform vec4 uSize; uniform float uLow;
out vec4 vC; out vec4 vS;
void main(){
  vec3 P = uFrom + uBoard * aP.xyz, c = P * uCam; float len = length(P), od = 0.0; vec3 d = P / len;
  // Who has left the cloud never goes back into it: with the nose down in a steep turn the name stands before the cloud, so near to us
  // that it is still over the tops. In the picture that is the same place.
  if (uLow < 0.0 && d.z < 0.0) len = mix(len, min(len, max(uZc - 112.0, 9.0) / -d.z), smoothstep(0.75 * uLow, 0.5 * uLow, aP.y) * smoothstep(100.0, 130.0, uZc));
  float back = min(len, 900.0), f0 = 0.0, us = 0.0;
  for (int i = 1; i <= 10; i++){ float f1 = float(i) / 10.0; f1 *= f1; float s = len - back * 0.5 * (f0 + f1); vec4 m = deck(d.xy * s);
    od += smoothstep(-8.0, 16.0, m.r + m.a * uPuff.x * 0.3 - (uZc + d.z * s + s * s / (2.0 * RB))) * back * (f1 - f0); f0 = f1; }
  if (uZc < 180.0) for (int i = 0; i < 5; i++){ float s = min(12.0 + float(i * i) * 22.0, len); vec4 m = deck(d.xy * s); us += smoothstep(-8.0, 16.0, m.r + m.a * uPuff.x * 0.3 - uZc - d.z * s) * (12.0 + float(i) * 44.0); }
  od *= uSize.w; us *= uSize.w * 0.5; float wide = uSize.y * (1.0 + 17.0 * (1.0 - exp(-us * 0.6)));
  gl_Position = c.z > 1.0 ? vec4((c.xy / c.z - uProj.zw) / uProj.xy * 2.0 - 1.0, 0.0, 1.0) : vec4(3.0, 3.0, 0.0, 1.0);
  gl_PointSize = min(6.0 * wide, 250.0);
  vC = vec4(aC.rgb * aP.w * mix(vec3(1.0, 0.5, 0.26), vec3(1.0), exp(-us)), 1.0); vS = vec4(uSize.x * aC.w, wide, uSize.z * exp(-od - us), 0.016 * uSize.z * exp(-od * 0.8 - us * 0.12) * uSize.y / wide);
}`;
export const LAMP = `
in vec4 vC; in vec4 vS; out vec4 o;
void main(){ vec2 p = (gl_PointCoord - 0.5) * 6.0 * vS.y; float r = dot(p, p);
  float cut = max(0.0, 1.0 - r / (9.0 * vS.y * vS.y));
  o = vec4(vC.rgb * (vS.z * exp(-r / (2.0 * vS.x * vS.x)) + vS.w * exp(-r / (2.0 * vS.y * vS.y)) * cut), 1.0); }`;

export const FILM = HASH + `
uniform sampler2D uIn; uniform vec2 uRes; uniform float uFrame; uniform vec2 uGrade; uniform vec3 uFoot; uniform vec2 uFootY; out vec4 o;
void main(){
  vec2 uv = gl_FragCoord.xy / uRes; vec3 c = texelFetch(uIn, ivec2(gl_FragCoord.xy), 0).rgb;
  c = 1.0 - exp(-c * uGrade.x);
  // night falls from below: the foot of the picture is darker, so that the words there can always be read
  float k = clamp((gl_FragCoord.y - uFootY.x) / (uFootY.y - uFootY.x), 0.0, 1.0); k *= k * (3.0 - 2.0 * k);
  // A filter would turn sunlit cloud into brown. The Sun has left there already: what is light becomes lilac, what is dark stays blue.
  const vec3 EYE = vec3(0.2126, 0.7152, 0.0722);
  float light = dot(c, EYE); c = mix(c, light * 0.63 / (1.0 + 3.4 * light) * mix(c / (light + 1e-4), uFoot, 0.85 * smoothstep(0.03, 0.22, light)), k);
  float Y = dot(c, EYE), most = 0.145 / max(k * k, 1e-3); c /= sqrt(sqrt(1.0 + pow(Y / most, 4.0)));   // and never brighter than 4.5 to 1 allows
  c = mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  vec2 n = h2(gl_FragCoord.xy, int(uFrame)); c += (n.x + n.y - 1.0) / 255.0 * uGrade.y;
  o = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;
