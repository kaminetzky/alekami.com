// Draws yarn. Everything woollen on screen is one ribbon shader: a strip that follows the centre line of the yarn,
// turned towards the viewer, wearing a baked cross section of two plies twisted together.
// The cloth is evaluated in the vertex shader from the stitch number alone, so 8,000 stitches cost no memory at all.
// Lengths are CSS pixels, y points down, z points at the viewer. Colours are linear until the last line of each shader.

export const SHAPE = { A: 0.205, H: 0.63, D: 0.17, R: 0.232 };      // loop shape in units of one stitch width
const VR = 1.9;                                                      // half width of the ribbon in yarn radii, room for fuzz
const TURNS = 12, PITCH = 6.4;                                       // turns of the ply in the texture, length of one turn in radii
export const PW = 256;                                               // width of the position texture

// length of yarn in one stitch, and an even walk along the loop
const TAB = (() => {
  const n = 720, { A, H, D } = SHAPE, s = new Float64Array(n + 1), p = t => [t / (2 * Math.PI) + A * Math.sin(2 * t), H * Math.cos(t), -D * Math.cos(2 * t)];
  let q = p(-Math.PI);
  for (let i = 1; i <= n; i++) { const r = p(-Math.PI + i / n * 2 * Math.PI); s[i] = s[i - 1] + Math.hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]); q = r; }
  return { n, s, L: s[n] };
})();
export const LOOP = TAB.L;                                           // yarn per stitch, in stitch widths
function even(segs) {
  const o = [];
  let j = 0;
  for (let i = 0; i <= segs; i++) {
    const want = TAB.L * i / segs;
    while (j < TAB.n - 1 && TAB.s[j + 1] < want) j++;
    const f = (want - TAB.s[j]) / (TAB.s[j + 1] - TAB.s[j]);
    o.push([-Math.PI + (j + Math.min(1, Math.max(0, f))) / TAB.n * 2 * Math.PI, i / segs]);
  }
  return o;
}

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec2 uRes; uniform float uW, uRh, uR, uTime;
const float PI = 3.14159265, VR = ${VR.toFixed(2)};
float hash(float n) { return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
float vn(float x) { float i = floor(x), f = x - i; f = f * f * (3. - 2. * f); return mix(hash(i), hash(i + 1.), f); }
`;
const PROJ = `
float window_(vec2 p) { vec2 q = p / uRes - vec2(.16, .06); return mix(1.17, .66, smoothstep(.05, 1.2, length(q * vec2(1., .82)))); }   // a north window, up and to the left
uniform sampler2D uChart; uniform ivec2 uSize; uniform vec3 uPal[5]; uniform float uPar;
vec4 proj(vec3 p) { return vec4(p.x / uRes.x * 2. - 1., 1. - (p.y + p.z * .3) / uRes.y * 2., -p.z / 1200., 1.); }
int chartAt(int i) {
  int r = i / uSize.x, k = i - r * uSize.x, c = ((r + int(uPar)) & 1) == 0 ? k : uSize.x - 1 - k;
  return int(texelFetch(uChart, ivec2(c, r), 0).r * 255. + .5);
}
vec3 dye(int i, float s) {
  vec3 c = uPal[min(chartAt(i), 4)];
  return c * (.86 + .28 * vn(s * .37)) * (.93 + .14 * hash(float(i)));   // hand dyed, never quite even
}
`;
const LIGHT = `
const vec3 KEY = vec3(-.52, -.62, .59);
vec3 shade(vec3 alb, vec3 n, float ao, float rim) {
  float d = dot(n, KEY), wrap = clamp((d + .38) / 1.38, 0., 1.);
  vec3 key = vec3(1.86, 1.86, 1.86) * wrap * wrap * mix(.45, 1., ao);
  vec3 sky = mix(vec3(.15, .145, .14), vec3(.42, .46, .52), .5 - .5 * n.y);
  vec3 c = alb * (key + sky * ao);
  c += (alb * .5 + .005) * rim * rim * ao * (.35 + .65 * wrap);          // light caught in the fuzz at the edge
  return c;
}
vec3 film(vec3 c) {
  c = pow(c * 1.62, vec3(1.16)); c = c * (1. + c / 4.) / (1. + c);
  c = clamp(c, 0., 1.);
  return mix(12.92 * c, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c));
}
float grain(vec2 p) { return (fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) - .5) / 255.; }
`;
const WARP = `
uniform float uYb, uNar, uFold; uniform vec4 uF; uniform vec2 uPull; uniform vec2 uTop, uBow;
// how the whole cloth gives: it narrows above the hem, leans after the hand, and puckers around the stitch that is going
vec2 warp(vec2 p) {
  float b = max(0., uYb - p.y), cx = uRes.x * .5;
  float e1 = exp(-b / (uW * 9.)), e2 = exp(-b / (uW * 30.));
  float g = exp(-(p.x - uF.x) * (p.x - uF.x) / (uF.z * uF.z) - b / uF.w);
  vec2 q = p;
  q.x = cx + (p.x - cx) * (1. - uNar * (e2 * .7 + e1 * .3));
  q.x += (uF.x - p.x) * g * .10 * min(1., length(uPull) / uW);
  q += uPull * (g * .75 + e2 * vec2(.45, .30));
  q.y -= uNar * uW * 9. * e2 * (1. - g);
  q.y += abs(p.x - uBow.x) * uBow.y * e1;                // the live row rides on two needles that meet at an angle
  return q;
}
vec2 folds(vec2 p) {                                   // slope of the hanging folds, for the light only
  float b = clamp(p.y / uRes.y, 0., 1.), k = uFold * (.35 + .65 * b), s = 900. / max(520., uRes.x * .8);
  float x = p.x * s + p.y * .06;
  float sx = cos(x * .0105 + .8) * .55 + cos(x * .0237 + 2.1 + p.y * .0013) * .35 + cos(x * .049 + 4. - p.y * .002) * .12;
  float sy = cos(p.y * .006 + x * .004) * .12;
  return vec2(sx, sy) * k;
}
`;

const CLOTH_VS = COMMON + PROJ + WARP + `
in vec2 aT; in float aSide;
uniform float uU, uTens, uWide, uLive;
out vec2 vUv; out vec3 vCol; out vec3 vT; out float vAO; out vec2 vM; out float vV; out float vEnd; out float vLit;
const float A = ${SHAPE.A}, HH = ${SHAPE.H}, D = ${SHAPE.D};
vec3 at(float t, int i, int row, float col, float dir, float k, float span, int kk) {
  float u = t / (2. * PI), cap = 1. + cos(t);
  float n = float(i) + u + .5;
  float hx = (vn(n * .9) - .5) * .13, hy = (vn(n * .7 + 91.) - .5) * .09;
  float tall = 1. + (hash(float(i) + .5) - .5) * .13, lean = (hash(float(i) + 7.7) - .5) * .10;
  float x = -.5 + (u + .5) * span + A * sin(2. * t) * k * (1. + (hash(float(i) + 3.1) - .5) * .16) + lean * cap * k;
  float y = -HH + HH * cap * k * tall;
  float z = -D * cos(2. * t) * k - (1. - k) * D;
  // the yarn turns the corner at the end of a row and starts back
  float turn = 0.;
  if (kk == uSize.x - 1) turn = smoothstep(.22, .5, u);
  if (kk == 0) turn = -smoothstep(-.22, -.5, u);
  y += turn * .5 * uRh / uW; x += (turn > 0. ? 1. : -1.) * turn * turn * .10;
  vec2 p = vec2((col + .5 + dir * x + hx) * uW + uTop.x, (float(row) + .5) * uRh + uTop.y + (y + hy) * uW);
  return vec3(warp(p), z * uW);
}
void main() {
  int i = gl_InstanceID, row = i / uSize.x, kk = i - row * uSize.x;
  float dir = ((row + int(uPar)) & 1) == 0 ? 1. : -1.;
  float col = dir > 0. ? float(kk) : float(uSize.x - 1 - kk);
  float left = uU - float(i);                                            // stitches between here and the loose end
  float k = left < 1. ? smoothstep(.3, 1., left) : 1. - .34 * uTens * exp(-(left - 1.) / 3.2);
  float span = left < 1. ? smoothstep(0., .35, left) : 1.;
  if (left > 1. && left < float(uSize.x) * 1.0 + 1.) k *= 1. + .0;
  // a loop whose neighbour below has gone hangs open
  float open = left > float(uSize.x) * 0. ? 0. : 0.; k += open;
  vec3 p = at(aT.x, i, row, col, dir, k, span, kk);
  vec3 q = at(aT.x + .035, i, row, col, dir, k, span, kk), o = at(aT.x - .035, i, row, col, dir, k, span, kk);
  vec3 T = q - o; vec2 d = T.xy + vec2(0., T.z * .3);
  float len = max(length(d), 1e-4); vec2 s = vec2(-d.y, d.x) / len;
  vT = normalize(T + 1e-5); vEnd = 1.;
  p.xy += s * aSide * uR * uWide; p.z += (uWide - 1.) * uLive;
  gl_Position = proj(p);
  float S = float(i) + aT.y;
  vUv = vec2(fract(float(i) * ${(LOOP / (SHAPE.R * PITCH * TURNS)).toFixed(6)}) + aT.y * ${(LOOP / (SHAPE.R * PITCH * TURNS)).toFixed(6)}, aSide * uWide / VR); vV = aSide * uWide;
  vCol = dye(i, S); vLit = window_(p.xy);
  float z = (p.z - (uWide - 1.) * uLive) / (uW * D);
  vAO = mix(.20, 1., smoothstep(-1., .75, z));
  float e = min(col + .5, float(uSize.x) - col - .5);                    // selvedges curl to the back
  vAO *= mix(.55, 1., smoothstep(0., 2.6, e));
  vM = folds(p.xy) + vec2(col < float(uSize.x) * .5 ? -.8 : .8, 0.) * exp(-e * .8);
}`;

const FREE_VS = COMMON + PROJ + `
in vec2 aT; in float aSide;
uniform sampler2D uPos, uHeap; uniform int uFirst, uCount, uStitches; uniform float uWide, uLive, uL; uniform vec4 uHp; uniform vec2 uHs; uniform vec4 uDrop; uniform float uKink;
out vec2 vUv; out vec3 vCol; out vec3 vT; out float vAO; out vec2 vM; out float vV; out float vEnd; out float vLit;
vec4 P(int i) { i = clamp(i, 0, uCount - 1); return texelFetch(uPos, ivec2(i & ${PW - 1}, i >> 8), 0); }
float amp(vec4 a, vec4 b) {                                              // how deep the kinks are, from how much slack there is
  float ds = max(abs(a.w - b.w), 1e-3), l = max(distance(a.xyz, b.xyz), .5) / ds, r = clamp(uL / l, 1., 2.6);
  return min(min(l / (2. * PI) * sqrt(2. * (r * r - 1.)), uW * .60), l * l / (28. * uR)) * uKink;   // never bent tighter than the yarn is thick
}
float heapAt(vec2 p) {                                                   // height of the pile under a point
  vec2 g = (p - uHp.xy) * uHp.zw - .5, f = fract(g); ivec2 b = ivec2(floor(g)), m = ivec2(uHs) - 1;
  float a = texelFetch(uHeap, clamp(b, ivec2(0), m), 0).r, c = texelFetch(uHeap, clamp(b + ivec2(1, 0), ivec2(0), m), 0).r;
  float d = texelFetch(uHeap, clamp(b + ivec2(0, 1), ivec2(0), m), 0).r, e = texelFetch(uHeap, clamp(b + ivec2(1, 1), ivec2(0), m), 0).r;
  return mix(mix(a, c, f.x), mix(d, e, f.x), f.y);
}
vec4 a0, a1, a2, a3; float A0, A1, A2;
vec3 centre(float t) {
  float t2 = t * t, t3 = t2 * t;
  return .5 * (2. * a1.xyz + (a2.xyz - a0.xyz) * t + (2. * a0.xyz - 5. * a1.xyz + 4. * a2.xyz - a3.xyz) * t2 + (3. * a1.xyz - a0.xyz - 3. * a2.xyz + a3.xyz) * t3);
}
vec3 at(float t) {
  vec3 c = centre(t), T = centre(t + .05) - centre(t - .05); T /= max(length(T), 1e-4);
  float s = mix(a1.w, a2.w, t), am = t < .5 ? mix((A0 + A1) * .5, A1, t * 2.) : mix(A1, (A1 + A2) * .5, t * 2. - 1.);
  float w = s > float(uStitches) ? .42 : 1.;
  am *= w * (.8 + .4 * vn(s * .8 + 5.));
  vec3 n1 = vec3(-T.y, T.x, 0.); float nl = length(n1); n1 = nl > .05 ? n1 / nl : vec3(1., 0., 0.);
  vec3 n2 = cross(T, n1);
  float roll = (vn(s * .11) - .5) * 5.5, ph = 2. * PI * s;
  vec3 n = n1 * cos(roll) + n2 * sin(roll);
  return c + n * am * cos(ph) - T * am * .42 * sin(2. * ph) + n2 * am * .22 * cos(2. * ph);
}
void main() {
  int i = uFirst + gl_InstanceID;
  a0 = P(i - 1); a1 = P(i); a2 = P(i + 1); a3 = P(i + 2);
  if (i == 0) a0 = a1 * 2. - a2; if (i + 2 > uCount - 1) a3 = a2 * 2. - a1;
  A0 = amp(a0, a1); A1 = amp(a1, a2); A2 = amp(a2, a3);
  float t = aT.y; vec3 p = at(t), T = at(t + .03) - at(t - .03);
  vec2 d = T.xy + vec2(0., T.z * .3); float len = max(length(d), 1e-4); vec2 sd = vec2(-d.y, d.x) / len;
  vT = normalize(T + 1e-5); vEnd = smoothstep(.25, .7, len / max(length(T), 1e-4));   // fuzz fades where the yarn points at the eye
  float s = mix(a1.w, a2.w, t), depth = uHp.y;
  float end = i == 0 ? smoothstep(0., .1, t) : 1.;
  p.xy += uDrop.xy;
  float under = 0.;
  if (uHs.x > 1.) { float h = heapAt(p.xz); under = p.y - (uDrop.z - h); }
  p.xy += sd * aSide * uR * uWide * mix(.55, 1., end) * uDrop.w; p.z += (uWide - 1.) * uLive;
  gl_Position = proj(p);
  float U = -s * ${(LOOP / (SHAPE.R * PITCH * TURNS)).toFixed(6)};
  float U1 = -a1.w * ${(LOOP / (SHAPE.R * PITCH * TURNS)).toFixed(6)};
  vUv = vec2(fract(U1) + (U - U1), aSide * uWide / VR); vV = aSide * uWide;
  vCol = dye(clamp(int(floor(s)), 0, uStitches - 1), s); vLit = mix(1., window_(p.xy), .75);
  vAO = clamp(exp(-max(0., under + uW * .2) / (uW * 1.15)), .035, 1.);
  float back = clamp((p.z - uHp.y) * uHp.w / uHs.y, 0., 1.);
  vAO *= mix(.62, 1., back);
  vM = vec2(0.);
}`;

const YARN_FS = COMMON + LIGHT + `
in vec2 vUv; in vec3 vCol; in vec3 vT; in float vAO; in vec2 vM; in float vV; in float vEnd; in float vLit;
uniform sampler2D uBody, uHair; uniform float uMode, uFuzz; out vec4 o;
void main() {
  vec2 uv = vec2(vUv.x, vUv.y * .5 + .5);
  if (uMode > 1.5) { float g = max(0., 1. - vV * vV / 6.25); o = vec4(0., 0., 0., .30 * g * g); return; }    // soft shadow of a strand
  vec2 S = normalize(vec2(-vT.y, vT.x) + 1e-5);
  float under = dot(vec2(vM), vec2(1.));
  if (uMode > .5) {
    vec4 h = texture(uHair, uv);
    vec3 n = normalize(vec3(S * clamp(vV * .8, -1., 1.) + vM * .6, .7));
    vec3 c = shade(vCol * 1.10 + .004, n, vAO, .8) * vLit;
    o = vec4(film(c), h.r * uFuzz * vEnd * mix(.35, 1., vAO)); return;
  }
  vec4 b = texture(uBody, uv);
  float a = smoothstep(.35, .75, b.a); if (a < .03) discard;
  vec2 ny = b.rg * 2. - 1.;
  float nz = sqrt(max(.04, 1. - dot(ny, ny)));
  vec3 T = normalize(vec3(vT.xy, vT.z * .5));
  vec3 n = normalize(vec3(S * ny.x, nz) + T * ny.y + vec3(vM, 0.));
  float f = b.b * 2.;
  float fib = texture(uHair, vec2(uv.x * 1.37 + .31, uv.y * .82 + .09)).r;                                   // undyed fleece is never one colour
  vec3 alb = vCol * mix(.22, 1.55, f * .72); alb = mix(alb, alb * vec3(.42, .40, .40), smoothstep(.45, .85, fib) * .55);
  alb = mix(alb, vec3(dot(alb, vec3(.3, .6, .1))) * 1.1, .12 * smoothstep(.5, 1.2, f));
  float ao = vAO * mix(.35, 1., smoothstep(.0, .75, nz));
  vec3 c = shade(alb, n, ao, 1. - nz) * vLit;
  o = vec4(film(c) + grain(gl_FragCoord.xy), a);
}`;

const QUAD_VS = `#version 300 es
in vec2 aQ; void main() { gl_Position = vec4(aQ, .9999, 1.); }`;
const BACK_FS = COMMON + LIGHT + WARP + `
uniform vec4 uEdge; uniform float uStep, uDir, uFloor, uHas, uDpr; uniform sampler2D uHeap; uniform vec4 uHp; uniform vec2 uHs; out vec4 o;
float h2(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y); }
float n2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float box(vec2 p, vec2 a, vec2 b, float s) {
  vec2 l = 1. / (1. + exp(-(p - a) / s * 2.4)), h = 1. / (1. + exp((p - b) / s * 2.4)); return l.x * l.y * h.x * h.y;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
  // a wall of dark felted cloth that rolls forward into a floor
  float fl = smoothstep(uFloor - 70., uRes.y + 10., p.y);
  vec2 q = p / uRes; float fall = mix(1.25, .42, smoothstep(0., 1.2, length((q - vec2(.12, .1)) * vec2(1., .8))));
  vec2 w = p * vec2(1., mix(1., 1.8, fl));
  mat2 rt = mat2(.8, .6, -.6, .8); vec2 a = rt * w;
  float fz = n2(a * vec2(.22, 1.1)) * .4 + n2(rt * a * vec2(1.2, .26) + 40.) * .4 + n2(w * 1.7) * .35;      // felt: short fibres lying every way
  float m = n2(p * .006 + 3.) * .6 + n2(p * .017 + 9.) * .4;
  vec3 c = vec3(.0135, .0145, .0180) * fall * (.35 + 1.15 * fz) * (.7 + .6 * m) * (1. + fl * 1.3);
  float b = uYb;
  float sh = box(p - vec2(22., 20.), uEdge.xy, vec2(uEdge.z, b), 26.) * .86;
  sh = max(sh, .6 * box(p - vec2(5., 6.), uEdge.xy, vec2(uEdge.z, b), 7.));
  if (uHas > .5) {
    float h = 0.; for (int i = 0; i < 6; i++) { float z = mix(uHp.y, uHp.y + uHs.y / uHp.w, (float(i) + .5) / 6.);
      vec2 g = vec2((p.x - 16. - uHp.x) * uHp.z, float(i) / 6. * uHs.y); ivec2 k = clamp(ivec2(g), ivec2(0), ivec2(uHs) - 1);
      float t = texelFetch(uHeap, k, 0).r, y = uFloor + z * .3; h = max(h, smoothstep(34., -6., abs(p.y - y + t * .5) - t * .5) * smoothstep(1., 14., t)); }
    sh = max(sh, h * .72);
  }
  c *= 1. - sh;
  o = vec4(film(c) + grain(gl_FragCoord.xy) * 1.5, 1.);
}`;

const WOOD_VS = COMMON + `
in vec2 aQ; uniform vec4 uA; uniform vec4 uB; out vec2 v; out vec2 dirv; out float ln;
// uA tip x,y, tail x,y; uB radius, z, shadow, alpha
void main() {
  vec2 d = uA.zw - uA.xy; float l = length(d); d /= l; vec2 s = vec2(-d.y, d.x);
  float r = uB.x * (uB.z > .5 ? 3. : 1.25), t = aQ.x * .5 + .5;
  vec2 p = uA.xy + d * (t * (l + 2. * r) - r) + s * aQ.y * r + (uB.z > .5 ? vec2(12., 18.) : vec2(0.));
  v = vec2(t * (l + 2. * r) - r, aQ.y * r); dirv = s; ln = l;
  gl_Position = vec4(p.x / uRes.x * 2. - 1., 1. - p.y / uRes.y * 2., -uB.y / 1200., 1.);
}`;
const WOOD_FS = COMMON + LIGHT + `
in vec2 v; in vec2 dirv; in float ln; uniform vec4 uB; uniform float uSeed; out vec4 o;
void main() {
  float R = uB.x, x = v.x, taper = R * 7.;
  float r = x < taper ? R * sqrt(max(0., mix(.0, 1., pow(clamp((x + R * .15) / taper, 0., 1.), .95)))) : R;
  if (uB.z > .5) { float g = max(0., 1. - abs(v.y) / (r * 2.6 + .01)) * smoothstep(-R, R * 2., x); o = vec4(0., 0., 0., .42 * g * g * uB.w); return; }
  float e = fwidth(v.y) * .75, a = smoothstep(e, -e, abs(v.y) - r) * step(-R, x); if (a < .02) discard;
  float t = clamp(v.y / max(r, .01), -1., 1.), nz = sqrt(max(.03, 1. - t * t));
  float ang = asin(t) * R;
  float g1 = vn(ang * 1.6 / R * 3. + vn(x * .012 + uSeed) * 6. + uSeed * 31.), g2 = vn(x * .05 + 40. * vn(ang * .9 + uSeed)), g3 = vn(ang * 9. / R + vn(x * .03) * 2.);
  vec3 alb = mix(vec3(.50, .29, .13), vec3(.30, .145, .055), g1 * .75); alb *= .78 + .3 * g2 * g3 + .1;
  vec3 n = normalize(vec3(dirv * t, nz));
  vec3 c = shade(alb, n, mix(.55, 1., nz), 0.);
  vec3 h = normalize(KEY + vec3(0., 0., 1.)); float sp = max(0., dot(n, h));
  c += vec3(.9, .95, 1.) * (pow(sp, 60.) * .42 + pow(sp, 9.) * .055);
  o = vec4(film(c) + grain(gl_FragCoord.xy), a * uB.w);
}`;

// Cross section of the yarn: r,g normal across and along, b fibre shade, a coverage. The second texture holds the loose hairs.
function bake() {
  const W = 1024, H = 96, body = new Uint8Array(W * H * 4), hair = new Float32Array(W * H);
  let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const NX = 64, NY = 32, lat = new Float32Array(NX * NY).map(rnd);
  const noise = (x, y) => {                                  // repeats in x every NX, in y every NY
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = (i, j) => lat[(((iy + j) % NY + NY) % NY) * NX + ((ix + i) % NX + NX) % NX];
    return (a(0, 0) * (1 - sx) + a(1, 0) * sx) * (1 - sy) + (a(0, 1) * (1 - sx) + a(1, 1) * sx) * sy;
  };
  const off = 0.46, rp = 0.57, slope = off * 2 * Math.PI / PITCH;
  for (let i = 0; i < W; i++) {
    const X = i / W, ph = X * TURNS * 2 * Math.PI, wob = 1 + (noise(X * 64, 3.3) - 0.5) * 0.16;
    for (let j = 0; j < H; j++) {
      const v = ((j + 0.5) / H * 2 - 1) * VR; let best = -9, ny = 0, nx = 0, nz = 0, q = 0, which = 0, second = -9;
      for (let k = 0; k < 2; k++) {
        const p = ph + k * Math.PI, c = off * Math.sin(p) * wob, z = off * Math.cos(p), r = rp * wob, d = (v - c) / r;
        if (Math.abs(d) >= 1) continue;
        const up = Math.sqrt(1 - d * d), h = z + up * r;
        if (h > best) { second = best; best = h; which = k; q = Math.asin(d); ny = d; nz = up; nx = -(slope * Math.cos(p) * d - slope * Math.sin(p) * up); } else second = Math.max(second, h);
      }
      const o = (j * W + i) * 4;
      if (best < -8) { body[o] = body[o + 1] = 128; body[o + 2] = 90; body[o + 3] = 0; continue; }
      // fibres lie almost along the yarn: they lean against the ply
      const u1 = q * 5.2 + X * 32 + which * 13, l = X * 64, f1 = noise(l * 1, u1 * 1), f2 = noise(l * 3 + 11, u1 * 2 + 5), f3 = noise(l * 2 + 31, u1 * 4 + 9);
      const g = 0.1, d1 = noise(l, u1 + g) - noise(l, u1 - g), d2 = noise(l * 3 + 11, (u1 + g) * 2 + 5) - noise(l * 3 + 11, (u1 - g) * 2 + 5);
      const groove = second > -8 ? Math.min(1, (best - second) / 0.32) : 1, f = (f1 * 0.45 + f2 * 0.35 + f3 * 0.35) * (0.42 + 0.58 * groove);
      let a = ny * 0.86 - (d1 * 0.55 + d2 * 0.4) * nz, b = nx * 0.9; const m = Math.hypot(a, b); if (m > 0.97) { a *= 0.97 / m; b *= 0.97 / m; }
      body[o] = 127.5 + a * 127; body[o + 1] = 127.5 + b * 127; body[o + 2] = Math.min(255, Math.max(0, f * 250)); body[o + 3] = 255 * Math.min(1, (1 - Math.abs(Math.sin(q))) * 14);
    }
  }
  const sx = W / (TURNS * PITCH), sy = H / (2 * VR);           // texels per yarn radius
  for (let n = 0; n < 2600; n++) {
    let x = rnd() * W / sx, y = (rnd() * 2 - 1) * 0.95, side = y < 0 ? -1 : 1, an = (rnd() - 0.5) * 0.9, cur = (rnd() - 0.5) * 1.6 + side * 0.25;
    const len = 0.8 + rnd() * rnd() * 4.6, str = 0.35 + rnd() * 0.65, st = 0.03, sg = rnd() < 0.5 ? -1 : 1;
    for (let l = 0; l < len; l += st) {
      an += cur * st; x += Math.cos(an) * st * sg; y += Math.sin(an) * st;
      const fade = str * Math.min(1, (len - l) * 2.2) * Math.min(1, l * 5) * Math.max(0, 1 - Math.max(0, Math.abs(y) - 1.45) / 0.4);
      const px = x * sx, py = (y + VR) * sy, ix = Math.floor(px), iy = Math.floor(py);
      for (let b = -1; b < 3; b++) for (let a = 0; a < 2; a++) {
        const Y = iy + b; if (Y < 1 || Y >= H - 1) continue;
        const k = Y * W + (((ix + a) % W) + W) % W, c = (a ? px - ix : 1 - px + ix) * Math.max(0, 1 - Math.abs(py - iy - b) / 1.5) * fade;
        if (c > hair[k]) hair[k] = c;
      }
    }
  }
  const hb = new Uint8Array(W * H);
  for (let i = 0; i < hb.length; i++) { const v = Math.abs(((i / W | 0) + 0.5) / H * 2 - 1) * VR; hb[i] = Math.min(255, hair[i] * 235 * (0.42 + 0.58 * Math.min(1, Math.max(0, (v - 0.55) / 0.4))) + 110 * Math.min(1, Math.max(0.12, (v - 0.6) / 0.35)) * Math.exp(-Math.max(0, v - 0.9) * 4.6) * (0.35 + noise((i % W) / 8, v * 3))); }
  return { W, H, body, hair: hb };
}

export class Yarn {
  constructor(canvas) {
    this.c = canvas;
    const gl = this.gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    if (!gl) throw new Error("no webgl2");
    this.pal = new Float32Array(15);
    this.init();
  }
  init() {
    const gl = this.gl;
    const build = (vs, fs) => {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p["s" + t] = h; }
      gl.bindAttribLocation(p, 0, "aT"); gl.bindAttribLocation(p, 1, "aSide"); gl.bindAttribLocation(p, 2, "aQ"); gl.linkProgram(p); return p;
    };
    const P = this.P = { cloth: build(CLOTH_VS, YARN_FS), free: build(FREE_VS, YARN_FS), back: build(QUAD_VS, BACK_FS), wood: build(WOOD_VS, WOOD_FS) };
    this.L = {};
    for (const k in P) {
      if (!gl.getProgramParameter(P[k], gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(k + ": " + gl.getProgramInfoLog(P[k]) + gl.getShaderInfoLog(P[k]["s" + gl.VERTEX_SHADER]) + gl.getShaderInfoLog(P[k]["s" + gl.FRAGMENT_SHADER]));
      const l = this.L[k] = {}, n = gl.getProgramParameter(P[k], gl.ACTIVE_UNIFORMS) || 0;
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P[k], i).name.replace("[0]", ""); l[a] = gl.getUniformLocation(P[k], a); }
      gl.useProgram(P[k]);
      for (const [s, u] of [["uBody", 0], ["uHair", 1], ["uChart", 2], ["uPos", 3], ["uHeap", 4]]) if (l[s]) gl.uniform1i(l[s], u);
    }
    const strip = segs => {
      const d = [];
      for (const [t, s] of even(segs)) d.push(t, s, -1, t, s, 1);
      const va = gl.createVertexArray(); gl.bindVertexArray(va);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 12, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 12, 8);
      return { va, n: (segs + 1) * 2 };
    };
    this.strips = { fine: strip(18), mid: strip(13), low: strip(10) };
    this.quad = gl.createVertexArray(); gl.bindVertexArray(this.quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
    this.baked ||= bake();
    const { W, H, body, hair } = this.baked, tex = (u, f) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); f(); return t; };
    const par = (min, mag, s) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    const an = gl.getExtension("EXT_texture_filter_anisotropic");
    const mips = () => { par(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); gl.generateMipmap(gl.TEXTURE_2D); };
    tex(0, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, body); mips(); });
    tex(1, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, hair); mips(); });
    tex(2, () => par(gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE));
    tex(3, () => par(gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE));
    tex(4, () => par(gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE));
    this.posRows = 0; this.heapSize = "";
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  resize(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr;
    const W = Math.round(w * dpr), H = Math.round(h * dpr);
    if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
  }
  palette(list) { list.forEach((c, i) => this.pal.set(c, i * 3)); }
  chart(data, cols, rows) { const gl = this.gl; gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, data); }
  positions(data, from, to, rows) {                           // data: Float32Array of x,y,z,s
    const gl = this.gl; gl.activeTexture(gl.TEXTURE3);
    if (rows !== this.posRows) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, PW, rows, 0, gl.RGBA, gl.FLOAT, null); this.posRows = rows; from = 0; }
    const a = from >> 8, b = Math.min(rows, (to >> 8) + 1);
    if (b > a) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, a, PW, b - a, gl.RGBA, gl.FLOAT, data.subarray(a * PW * 4, b * PW * 4));
  }
  heap(H, nx, nz) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE4); const k = nx + "x" + nz;
    if (k !== this.heapSize) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, nx, nz, 0, gl.RED, gl.FLOAT, H); this.heapSize = k; } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, nx, nz, gl.RED, gl.FLOAT, H);
  }
  draw(s) {
    const gl = this.gl, g = s.g, R = g.w * SHAPE.R;
    if (gl.isContextLost()) return;
    gl.viewport(0, 0, this.c.width, this.c.height); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT);
    const use = k => {
      const l = this.L[k]; gl.useProgram(this.P[k]);
      gl.uniform2f(l.uRes, this.w, this.h); gl.uniform1f(l.uW, g.w); gl.uniform1f(l.uRh, g.rh); gl.uniform1f(l.uR, R);
      if (l.uYb) { gl.uniform1f(l.uYb, s.yb); gl.uniform1f(l.uNar, s.narrow); gl.uniform1f(l.uFold, 1.05); gl.uniform4f(l.uF, s.fx, s.fy, s.sig, g.w * 5); gl.uniform2f(l.uPull, s.pullX, s.pullY); gl.uniform2f(l.uTop, g.x0, g.top); gl.uniform2f(l.uBow, s.bowX, s.bow); }
      if (l.uSize) { gl.uniform2i(l.uSize, g.cols, g.rows); gl.uniform1f(l.uPar, s.par); gl.uniform3fv(l.uPal, this.pal); }
      if (l.uHp) { gl.uniform4f(l.uHp, s.hx0, s.hz0, 1 / s.hc, 1 / s.hc); gl.uniform2f(l.uHs, s.hnx, s.hnz); }
      return l;
    };
    gl.disable(gl.BLEND); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    let l = use("back"); gl.bindVertexArray(this.quad); gl.depthMask(false);
    gl.uniform4f(l.uEdge, g.x0 + s.narrow * g.W * 0.25, -200, g.x0 + g.cols * g.w - s.narrow * g.W * 0.25, 0); gl.uniform1f(l.uFloor, s.floor); gl.uniform1f(l.uHas, s.heapN > 0 ? 1 : 0); gl.uniform1f(l.uDpr, this.dpr);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true);

    const phonePx = g.w * this.dpr, cs = this.strips[s.lite ? "low" : phonePx > 22 ? "fine" : "mid"], fs = this.strips[s.lite ? "low" : "mid"];
    const needles = pass => {
      if (!s.needles) return;
      const w = use("wood"); gl.bindVertexArray(this.quad);
      for (const n of s.needles) { gl.uniform4f(w.uA, n.x, n.y, n.X, n.Y); gl.uniform4f(w.uB, n.r, n.z, pass, 1); gl.uniform1f(w.uSeed, n.seed); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    };
    const nCloth = Math.ceil(s.U - 1e-4), nFree = s.count - 1;
    const cloth = mode => {
      if (nCloth <= 0) return; const l = use("cloth"); gl.bindVertexArray(cs.va);
      gl.uniform1f(l.uU, s.U); gl.uniform1f(l.uTens, s.tens); gl.uniform1f(l.uWide, mode ? VR : 1.12); gl.uniform1f(l.uLive, mode ? g.w * 0.1 : 0); gl.uniform1f(l.uMode, mode); gl.uniform1f(l.uFuzz, s.fuzz);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, cs.n, nCloth);
    };
    const free = (mode, first) => {
      if (nFree - first <= 0) return; const l = use("free"); gl.bindVertexArray(fs.va);
      gl.uniform1i(l.uFirst, first); gl.uniform1i(l.uCount, s.count); gl.uniform1i(l.uStitches, g.cols * g.rows); gl.uniform1f(l.uL, LOOP * g.w); gl.uniform1f(l.uKink, mode === 2 ? 0.9 : 1);
      gl.uniform1f(l.uWide, mode === 2 ? 2.5 : mode ? VR : 1.12); gl.uniform1f(l.uLive, mode === 1 ? g.w * 0.1 : 0); gl.uniform1f(l.uMode, mode); gl.uniform1f(l.uFuzz, s.fuzz);
      if (mode === 2) gl.uniform4f(l.uDrop, 11, 15, s.floor, 1); else gl.uniform4f(l.uDrop, 0, 0, s.floor, 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, fs.n, nFree - first);
    };
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    cloth(0);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.DEPTH_TEST);
    needles(1); free(2, Math.max(0, s.soft));
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    needles(0); free(0, 0);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    if (s.fuzz > 0) { gl.enable(gl.BLEND); gl.depthMask(false); cloth(1); free(1, s.lite ? Math.max(0, s.soft) : 0); gl.depthMask(true); gl.disable(gl.BLEND); }
  }
}
