// The winter morning. Four things on top of each other, all in the same perspective:
//   the mountains   a height field with worn ridges, marched once into one wide picture before anybody gets here
//   the valley      snow combed by the wind, a frozen river, figures dyed into it, under a clear sky
//   the firs        cut outs on the valley floor, each with its long blue shadow
//   the cliff       a distance field, marched live, but only over the pixels it can cover
// One low sun, from the right and behind, lights them all.

import { QUAD, makeTexture, makeTarget, program, bind } from "./gl.js";

export const SUN = (() => { const v = [0.80, 0.205, 0.42], l = Math.hypot(...v); return v.map((a) => a / l); })();
export const NEAR = 0.55;          // the front of the cliff stands this far before the line of flight

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const vec3 SUN = vec3(${SUN.map((a) => a.toFixed(5)).join(",")});
const vec3 GOLD = vec3(1.0,0.775,0.52), BLUE = vec3(0.140,0.258,0.490);
const float NEAR = ${NEAR.toFixed(2)};
float hash(vec2 p){ vec3 a = fract(vec3(p.xyx)*0.1031); a += dot(a, a.yzx+33.33); return fract((a.x+a.y)*a.z); }
// the air between here and there: blue to the left, gold towards the sun
vec3 air(float x){ float k = smoothstep(-0.70, 0.90, x); return k < 0.5 ? mix(vec3(0.47,0.61,0.80), vec3(0.83,0.735,0.765), k*2.0) : mix(vec3(0.83,0.735,0.765), vec3(1.06,0.80,0.545), k*2.0-1.0); }
float veil(float t){ return 0.94*(1.0 - exp(-max(t-30.0,0.0)/760.0)); }
vec3 snow(float ndl, float up){ return 0.93*(GOLD*1.02*(1.0-exp(-max(ndl,0.0)*5.2)) + BLUE*(0.72+0.42*up)); }
vec3 print(vec3 c){ c = c*(1.0 + c*0.12)/(1.0 + c*0.22); return pow(max(c, 0.0), vec3(1.0/2.2)); }
vec3 grain(vec3 c, vec2 p){ return c + (hash(p + 0.7) + hash(p.yx + 9.1) - 1.0)/210.0; }
`;

// ---- the mountains, in kilometres. Each column of the map is one line of sight, so a ray stays in its column.
const LEFT = -0.66, WIDE = 1.44, TALL = 0.262, Z0 = 4.4, Z1 = 25;
const RANGE = `
const float LEFT = ${LEFT.toFixed(3)}, WIDE = ${WIDE.toFixed(3)}, TALL = ${TALL.toFixed(3)}, Z0 = ${Z0.toFixed(2)}, LZ = ${Math.log(Z1 / Z0).toFixed(5)};
`;
const MAP = COMMON + RANGE + `
uniform vec2 res; out vec4 o;
float h1(vec2 p){ ivec2 i = ivec2(p); int h = i.x*374761393 + i.y*668265263; h = (h ^ int(uint(h)>>13))*1274126177; return float(uint(h) ^ (uint(h)>>16))/2147483648.0 - 1.0; }
float noise(vec2 x){
  vec2 i = floor(x), f = fract(x), u = f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(h1(i), h1(i+vec2(1,0)), u.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), u.x), u.y);
}
void main(){
  vec2 uv = gl_FragCoord.xy/res;
  float z = Z0*exp(uv.y*LZ), s = LEFT + WIDE*uv.x, x = s*z;
  vec2 p = vec2(x, z)*0.27 + vec2(51.0, 8.8);
  float wx = noise(p*0.9 + vec2(7.0,0.0)), wz = noise(p*0.9 + vec2(0.0,9.0));
  p += 0.35*vec2(wx, wz);                                     // bend the ground so that the ridges wander
  // ridges on ridges: each finer set only where the one before it stands high
  float a = 0.0, b = 0.5, w = 1.0;
  for (int i=0;i<10;i++) {
    float n = noise(p), r = 1.0 - sqrt(n*n + 0.0008);
    r = r*r*w; w = clamp(r*1.5, 0.0, 1.0);
    a += r*b; b *= 0.5; p = mat2(1.6,-1.2,1.2,1.6)*p;
  }
  float broad = noise(vec2(x*0.23 + 4.0, 2.2)), gap = exp(-pow((s+0.13-0.26)/0.12, 2.0));
  float main_ = smoothstep(6.0, 10.5, z)*(1.0 - smoothstep(13.5, 16.5, z))*(2.9 + 0.7*broad)*(1.0 - 0.72*gap);
  float far = smoothstep(16.0, 21.0, z)*4.3, foot = smoothstep(Z0, 5.8, z)*(0.42 + 0.2*broad)*(1.0-0.4*gap);
  float h = max((foot + main_ + far)*max(a - 0.16, 0.0)*1.02, 0.0)*smoothstep(Z0, 5.0, z);
  float hi = floor(h*32.0)/32.0;
  o = vec4(hi, h-hi, a, 1.0);
}`;
const PANO = COMMON + RANGE + `
uniform sampler2D M; uniform vec2 res; out vec4 o;
float H(vec2 xz){ vec2 v = textureLod(M, vec2((xz.x/xz.y-LEFT)/WIDE, log(xz.y/Z0)/LZ), 0.0).xy; return v.x+v.y; }
void main(){
  vec2 uv = gl_FragCoord.xy/res;
  vec2 d = vec2(LEFT + WIDE*uv.x, TALL*uv.y);
  const int N = 220;
  float eye = 0.02, last = 0.0, hit = -1.0;
  for (int i=1;i<N;i++) {
    float v = float(i)/float(N), z = Z0*exp(v*LZ);
    vec2 m = textureLod(M, vec2(uv.x, v), 0.0).xy;
    if (m.x+m.y > eye + d.y*z) { hit = v; break; }
    last = v;
  }
  if (hit < 0.0) { o = vec4(sqrt(air(d.x)), 0.0); return; }
  float a = last, b = hit;
  for (int i=0;i<7;i++) { float m = 0.5*(a+b), z = Z0*exp(m*LZ); vec2 q = textureLod(M, vec2(uv.x, m), 0.0).xy; if (q.x+q.y > eye + d.y*z) b = m; else a = m; }
  float z = Z0*exp(b*LZ); vec2 p = vec2(d.x*z, z);
  float h = H(p), e = 0.0021*z;
  vec3 n = normalize(vec3(H(p-vec2(e,0.0))-H(p+vec2(e,0.0)), 2.0*e, H(p-vec2(0.0,e))-H(p+vec2(0.0,e))));
  // is the sun behind another mountain?
  float sh = 1.0, st = 0.05; vec2 sd = normalize(SUN.xz); float te = SUN.y/length(SUN.xz);
  for (int i=0;i<44;i++) { vec2 q = p + sd*st; if (q.y > ${Z1.toFixed(1)}) break; sh = min(sh, 0.5 + 16.0*(h + 0.012 + te*st - H(q))/st*0.5); if (sh < 0.0) break; st *= 1.10; }
  sh = clamp(sh, 0.0, 1.0); sh = sh*sh*(3.0-2.0*sh);
  float r1 = hash(floor(p*140.0)), r2 = textureLod(M, vec2(uv.x*0.31 + 0.4*b, 1.0 - b*0.9), 0.0).z;
  float steep = 1.0 - n.y;
  float rock = smoothstep(0.42, 0.66, steep + 0.25*(r2-0.45) + 0.05*(r1-0.5));
  float wood = smoothstep(0.24, 0.12, h + 0.2*(r2-0.45) + 0.04*r1)*smoothstep(0.02, 0.05, h)*(0.82+0.18*r1);
  vec3 alb = mix(vec3(0.93), vec3(0.165,0.165,0.195), rock*0.74);
  alb = mix(alb, vec3(0.055,0.075,0.085), wood*0.85);
  float ndl = max(dot(n, SUN), 0.0)*sh;
  vec3 c = alb*(GOLD*2.25*ndl + BLUE*(0.62 + 0.50*n.y) + GOLD*0.05*max(0.0,-n.x));
  float fog = 1.0 - exp(-z*(0.021 + 0.115*exp(-h*2.6)));
  c = mix(c, air(d.x), clamp(fog, 0.0, 0.97));
  o = vec4(sqrt(clamp(c, 0.0, 1.0)) + (r1-0.5)/255.0, 1.0);
}`;

// ---- sky, mountains and the valley floor
const FIELD = COMMON + RANGE + `
uniform sampler2D N, T, P; uniform vec2 res; uniform vec3 cam; uniform float f, rise, best, far, H; out vec4 o;
vec4 tex(vec2 p, float lod){ return textureLod(N, p, lod); }
vec3 sky(vec2 d){
  float e = max(d.y, 0.0);
  vec3 c = mix(air(d.x)*vec3(1.0,0.97,0.95), vec3(0.128,0.262,0.505), 1.0 - exp(-e*4.4));
  c += GOLD*0.30*exp(-length((d - vec2(1.0,0.10))*vec2(1.0,1.7))*2.6);
  // thin high cloud, drawn out along the horizon, its lower side in the sun
  vec2 q = vec2(d.x*0.55 + 0.13 + d.y*0.5, 0.30/(e+0.15));
  float cl = tex(q, 0.0).x*0.62 + tex(q*vec2(3.1,3.7) + 0.4, 0.0).x*0.38;
  float w = smoothstep(0.50, 0.78, cl)*smoothstep(0.03, 0.18, e);
  c = mix(c, mix(vec3(0.62,0.68,0.80), vec3(1.03,0.87,0.73), smoothstep(-0.7,0.5,d.x)), w*0.62);
  return c;
}
void main(){
  vec2 s = gl_FragCoord.xy - 0.5*res, d = vec2(s.x, s.y - rise)/f;
  float px1 = 1.0/f, D = -cam.z;
  vec3 c;
  if (d.y >= 0.0) {
    c = sky(d);
    vec2 u = vec2((d.x + cam.x*0.00045 - LEFT)/WIDE, d.y/TALL);
    if (u.y < 1.0) { vec4 m = texture(P, u); c = mix(c, m.rgb*m.rgb, m.a); }
  } else {
    float t = min(-cam.y/d.y, 9000.0), w = px1*t, grz = -d.y/sqrt(1.0+dot(d,d));
    vec3 p = cam + vec3(d, 1.0)*t;
    // drifts: long swells, dunes, ripples, each gone before it gets smaller than a pixel
    float l = w*inversesqrt(max(grz, 0.012));
    vec2 wnd = vec2(p.x*0.92 + p.z*0.39, p.z*0.92 - p.x*0.39);
    vec4 A = tex(p.xz*vec2(0.0062,0.0085)+0.2, log2(max(l*0.008*256.0, 1.0)));
    vec4 B = tex(wnd*vec2(0.022,0.040)+0.37, log2(max(l*0.034*256.0, 1.0)));
    vec4 C = tex(wnd*vec2(0.10,0.23)+0.11, log2(max(l*0.18*256.0, 1.0)));
    vec4 E = tex(wnd*vec2(0.55,1.25)+0.71, log2(max(l*0.95*256.0, 1.0)));
    vec4 Z = tex(p.xz*vec2(0.0019,0.0026)+0.6, 0.0);
    vec2 g = (Z.yz-0.5)*0.30 + (A.yz-0.5)*0.44 + (B.yz-0.5)*0.30 + (C.yz-0.5)*0.20 + (E.yz-0.5)*0.17;
    vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
    float ndl = dot(n, SUN);
    // the shadows of thin clouds wander over the far part of the valley
    float cloud = smoothstep(0.40, 0.57, Z.x*0.7 + A.x*0.3 + 0.10*smoothstep(130.0, 40.0, p.z));
    // and the long one of the cliff, thrown to the left and towards us
    float q = (-NEAR - p.z)/SUN.z, up = q*SUN.y, rim = 1.6*(tex(vec2(up*0.045, 0.2), 0.0).x-0.5) + 0.6;
    if (q > 0.0) cloud *= 1.0 - smoothstep(0.2+0.05*up, -0.2-0.05*up, p.x + SUN.x*q - rim)*smoothstep(H+0.6, H-0.6, up);
    c = snow(ndl*mix(p.z < 30.0 ? 0.03 : 0.16, 1.0, cloud), n.y);
    // the river, frozen, swept clear in places
    float zc = 250.0 + 60.0*sin(p.x*0.0105+0.8) + 24.0*sin(p.x*0.027+1.0), dz = abs(p.z - zc), hw = 15.0 + 5.0*sin(p.x*0.019), aa = w/max(grz,0.01);
    float ice = smoothstep(hw+aa, hw-aa, dz + 9.0*(B.x-0.5));
    vec3 icec = mix(vec3(0.27,0.42,0.58), air(d.x+0.25)*0.95, 0.42+0.4*smoothstep(0.35,0.7,C.x));
    c = mix(c, icec, ice*0.72);
    // crystals that happen to throw the sun at us; which ones changes as we move
    float cell = exp2(ceil(log2(max(w*2.2, 0.004))));
    vec2 cs = vec2(cell, cell*exp2(clamp(ceil(log2(0.7/max(grz,0.02))), 0.0, 5.0))), gi = floor(p.xz/cs);
    float r = hash(gi + 31.0*log2(cs)), tw = fract(r*57.0 + cam.x*0.9 + cam.y*0.6);
    vec3 gp = vec3((gi.x+0.25+0.5*fract(r*91.0))*cs.x, 0.0, (gi.y+0.25+0.5*fract(r*37.0))*cs.y) - cam;
    float px_ = distance(gp.xy/gp.z*f, d*f), big = max(1.0, f/1400.0);
    float gl = step(0.966, r)*smoothstep(1.7*big, 0.5*big, px_)*smoothstep(0.40, 0.0, abs(tw-0.5))*smoothstep(0.08,0.24,ndl*cloud)*(0.30+0.70*smoothstep(-0.3,0.6,d.x));
    c += vec3(1.0,0.94,0.84)*gl*2.6*(1.0-ice);
    // figures dyed into the snow every ten metres, stretched like the numbers on a runway.
    // One row beside the line of flight, one row far out for looking down from the air.
    float k = floor(p.x/10.0 + 0.5), dx = p.x - 10.0*k, dye = 0.0;
    if (k > 0.5 && k < 40.0) {
      float a2 = 1.3*w, zz = w/max(grz, 0.01);
      dye = smoothstep(0.10+a2, 0.10, abs(dx))*min(1.0, 0.2/a2)*smoothstep(-3.0-zz,-3.0,p.z)*smoothstep(3.4+zz,3.4,p.z)*0.8;
      for (int row=0; row<2; row++) {
        float z0 = row==0 ? 4.6 : 88.0, len = row==0 ? 13.0 : 46.0, wide = row==0 ? 2.5 : 3.6;
        float v = (p.z - z0)/len, num = k*10.0, cnt = num > 99.5 ? 3.0 : 2.0;
        if (row==1 && cnt > 2.5) wide = 2.7;
        float u = dx/wide + cnt*0.5;
        if (v > 0.0 && v < 1.0 && u > 0.0 && u < cnt) {
          float idx = floor(u), pw = cnt - 1.0 - idx, dg = mod(floor(num/pow(10.0, pw) + 0.001), 10.0);
          float m = 0.5*log2(max(1.0, w/wide*128.0)*max(1.0, zz/len*192.0)) - 0.3;
          dye = max(dye, textureLod(T, vec2((dg + fract(u))/10.0, 1.0 - v), clamp(m, 0.0, 3.5)).x*(row==0 ? 1.0 : far));
        }
      }
    }
    if (best > 1.0) {
      float bx = abs(p.x - best), a2 = 1.3*w;
      c = mix(c, vec3(1.0,0.16,0.02), 0.85*smoothstep(0.13+a2, 0.13, bx)*min(1.0,0.26/a2)*smoothstep(-6.0,-5.5,p.z)*smoothstep(4.0,3.5,p.z));
    }
    c = mix(c, c*vec3(0.115,0.165,0.25), dye*0.86);
    c = mix(c, air(d.x), veil(t));
  }
  o = vec4(grain(print(c), gl_FragCoord.xy), 1.0);
}`;

// ---- firs
const FIR = COMMON + `
uniform sampler2D I; uniform vec2 res; uniform vec3 cam; uniform float f, rise; uniform int shade; out vec2 q; flat out vec4 look;
void main(){
  vec4 a = texelFetch(I, ivec2(gl_InstanceID, 0), 0);
  float X = a.x + 900.0*floor((cam.x - a.x)/900.0 + 0.5);
  vec2 c = vec2(float(gl_VertexID&1), float(gl_VertexID>>1));
  vec3 p = vec3(X, 0.0, a.y);
  float w = a.z*0.5*(c.x-0.5);
  if (shade == 1) p += vec3(w, 0.0, 0.0) + vec3(-SUN.x/SUN.y, 0.0, -SUN.z/SUN.y)*a.z*0.96*c.y;
  else p += vec3(w, a.z*c.y - 0.02*a.z, 0.0);
  vec3 r = p - cam;
  q = vec2((mod(a.w, 4.0) + 0.02 + 0.96*c.x)/4.0, 1.0 - c.y);
  look = vec4(veil(a.y - cam.z), (X-cam.x)/(a.y - cam.z), hash(vec2(a.x, 3.0)), 0.0);
  gl_Position = vec4((r.x*f)/(0.5*res.x), (r.y*f + rise*r.z)/(0.5*res.y), 0.0, r.z);
}`;
const FIR_F = COMMON + `
uniform sampler2D S; uniform int shade; in vec2 q; flat in vec4 look; out vec4 o;
void main(){
  vec4 t = texture(S, q);
  if (shade == 1) { float a = smoothstep(0.1,0.75,t.a)*(1.0-look.x)*0.94; o = vec4(mix(vec3(1.0), vec3(0.545,0.675,0.86), a), 1.0); return; }
  if (t.a < 0.02) discard;
  vec3 c = t.rgb/max(t.a, 0.01); c = c*c*(0.72 + 0.42*look.z);
  c = mix(c, air(look.y), look.x);
  o = vec4(print(c), t.a);
}`;

// ---- the cliff
const CLIFF = COMMON + `
uniform sampler2D N; uniform vec2 res; uniform vec3 cam; uniform float f, rise, H; uniform int steps; out vec4 o;
float tx(vec2 p){ return textureLod(N, p, 0.0).x - 0.5; }
float smax(float a, float b, float k){ float h = max(k-abs(a-b), 0.0)/k; return max(a,b) + h*h*k*0.25; }
vec2 map(vec3 p){
  float dn = H - p.y, u = p.x - p.z*0.8, y = p.y + 1.2*tx(p.xz*0.021 + 0.3);
  float bed = tx(vec2(0.31 + u*0.004, y*0.052)), blk = tx(vec2(u*0.085 + 0.2*bed, y*0.034 + 0.5)), fine = tx(vec2(u*0.29, y*0.21));
  float seam = smoothstep(0.045, 0.0, abs(tx(vec2(u*0.11 + 0.3*blk, y*0.016 + 0.13)))) + 0.7*smoothstep(0.03, 0.0, abs(tx(vec2(0.7 + u*0.006, y*0.11))));
  float dis = (2.6*bed + 2.6*blk + 0.75*fine - 0.30*seam)*smoothstep(-0.2, 1.8, dn);
  float foot = max(dn - 18.5, 0.0);
  float front = -p.z - NEAR - 0.02 - dn*0.075 - foot*foot*0.085 - dis - 6.5*tx(vec2(u*0.021 + 0.3, y*0.006))*smoothstep(0.5, 7.0, dn);
  float side = p.x - 0.22 - 0.15*(p.z + NEAR) + 0.45*smoothstep(0.3, 2.5, dn) - dis*0.75;
  float back = p.z - 9.0;
  float rock = max(max(smax(front, side, 0.35), back), p.y - H + 0.16);
  float e = 0.34*tx(vec2(u*0.16, y*0.12)) + 0.10*tx(vec2(u*0.6, y*0.9));
  float cap = smax(smax(smax(-p.z - NEAR - 0.10 - e, p.x - 0.30 - 0.15*(p.z+NEAR) - e, 0.5), back, 0.4), p.y - H - 0.02 - 0.12*tx(p.xz*0.22) - 0.03*tx(p.xz*0.9), 0.24);
  cap = smax(cap, H - 0.34 - 0.55*tx(vec2(u*0.19, 0.2)) - p.y, 0.14);
  return vec2(min(rock, cap), cap < rock ? 1.0 : 0.0);
}
void main(){
  vec2 s = gl_FragCoord.xy - 0.5*res;
  vec3 d = vec3(s.x/f, (s.y - rise)/f, 1.0);
  float len = length(d), D = -cam.z, px = 1.0/f, end = D + 11.0;
  float t = max(0.3, D - NEAR - 7.5), best = 1e9, tb = t; bool hit = false;
  if (cam.y + d.y*t < 0.0) { float tt = -cam.y/d.y; t = min(t, tt); }
  for (int i=0;i<96;i++) {
    if (i >= steps || t > end) break;
    vec3 q = cam + d*t;
    float m = map(q).x/len, r = m/(t*px);
    if (r < best) { best = r; tb = t; }
    if (r < 0.35) { hit = true; break; }
    t += m*0.62;
  }
  float a = hit ? 1.0 : clamp(1.35 - best, 0.0, 1.0);
  vec3 p = cam + d*tb;
  if (a <= 0.0 || p.y < -0.02) discard;
  float e = max(0.012, tb*px*2.4), wide = clamp(tb*px*4.0, 0.0, 0.3);
  vec2 k = vec2(1.0,-1.0);
  vec3 n = normalize(k.xyy*map(p+k.xyy*e).x + k.yyx*map(p+k.yyx*e).x + k.yxy*map(p+k.yxy*e).x + k.xxx*map(p+k.xxx*e).x);
  float sh = 1.0, st = 0.05;
  for (int i=0;i<16;i++) { float m = map(p + n*e*2.0 + SUN*st).x; sh = min(sh, 9.0*m/st); if (sh < 0.01) break; st += clamp(m, 0.06, 1.2); }
  sh = clamp(sh, 0.0, 1.0);
  float ao = clamp(0.35 + 1.1*map(p + n*0.6).x/0.6*0.65, 0.25, 1.0);
  float u = p.x - p.z*0.8, dn = H - p.y;
  float g1 = tx(vec2(u*0.7, p.y*0.55)), g2 = tx(vec2(u*0.05, p.y*0.31));
  float mat = map(p).y;
  float lie = tx(vec2(u*0.027 + 0.4, p.y*0.043 + 0.2));                      // where the wind lets it lie
  float white = max(mat, smoothstep(0.42 - wide*0.4, 0.66 + wide, n.y + 0.35*g1 + 0.9*lie*smoothstep(1.0, 6.0, dn)));
  white = max(white, smoothstep(2.2, 0.4, p.y + 2.0*g1)*0.9);
  white = max(white, smoothstep(0.16, 0.30, g1 + 0.35*g2)*0.35*step(0.0, n.y));                 // blown into the cracks
  vec3 rock = mix(vec3(0.090,0.092,0.110), vec3(0.255,0.232,0.222), smoothstep(-0.2,0.25,g2 + 0.5*g1 + 0.6*lie))*(0.85 + 1.1*g1);
  float ndl = max(dot(n, SUN), 0.0)*sh;
  vec3 amb = BLUE*(0.80 + 0.45*n.y)*ao + vec3(0.10,0.09,0.085)*ao*smoothstep(0.2,-0.5,n.y);
  vec3 lr = rock*(GOLD*1.95*ndl + amb*1.35), ls = 0.93*(GOLD*1.02*(1.0-exp(-ndl*5.2)) + amb*1.02);
  vec3 c = mix(lr, ls, white);
  c = mix(c, vec3(0.30,0.42,0.62), 0.13*smoothstep(3.0, 24.0, dn) + 0.4*veil(tb+10.0));
  o = vec4(grain(print(c), gl_FragCoord.xy), a);
}`;

export class Winter {
  constructor(ctx, phone) {
    const { gl } = ctx;
    this.ctx = ctx; this.phone = phone;
    this.map = program(ctx, QUAD, MAP, "map"); this.pano = program(ctx, QUAD, PANO, "pano");
    this.field = program(ctx, QUAD, FIELD, "field"); this.fir = program(ctx, FIR, FIR_F, "fir"); this.rock = program(ctx, QUAD, CLIFF, "cliff");
    this.noise = noiseTexture(gl);
    this.digits = null;
    this.setDigits(null);
    this.firs = firPicture(gl);
    this.plant();
    this.baked = 0; this.tiles = phone ? 40 : 60;
  }
  ready() { return [this.field, this.fir, this.rock, this.map, this.pano].every((p) => p.ready()); }

  // The mountains, one upright strip at a time while the tunnel is on show.
  bake(all) {
    if (this.baked > this.tiles || (!all && !(this.map.ready() && this.pano.ready()))) return;
    const { gl } = this.ctx, big = this.phone ? 0.5 : 1;
    gl.disable(gl.BLEND);
    do {
      if (!this.baked) {
        this.m = makeTarget(gl, 2048 * big, 1024 * big, 1, gl.RGBA16F, gl.HALF_FLOAT, gl.LINEAR);
        gl.bindTexture(gl.TEXTURE_2D, this.m.tex[0]);
        this.pw = this.phone ? 3072 : 4096; this.ph = this.phone ? 560 : 768;
        this.view = makeTarget(gl, this.pw, this.ph, 1, gl.RGBA8, gl.UNSIGNED_BYTE, gl.LINEAR);
        const u = this.map.use();
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.m.fbo); gl.viewport(0, 0, this.m.w, this.m.h);
        gl.uniform2f(u.res, this.m.w, this.m.h);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } else {
        const u = this.pano.use(), i = this.baked - 1, x0 = Math.floor(this.pw * i / this.tiles), x1 = Math.floor(this.pw * (i + 1) / this.tiles);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.view.fbo); gl.viewport(0, 0, this.pw, this.ph);
        gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, 0, x1 - x0, this.ph);
        bind(gl, 0, this.m.tex[0], u.M); gl.uniform2f(u.res, this.pw, this.ph);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.SCISSOR_TEST);
        if (this.baked === this.tiles) { this.m.dispose(); this.m = null; }
      }
      this.baked++;
    } while (all && this.baked <= this.tiles);
  }

  // Where the firs stand: a few on their own below the cliff, then woods on both sides of the river.
  plant() {
    const { gl } = this.ctx, list = [];
    let seed = 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const river = (x) => 250 + 60 * Math.sin(x * 0.0105 + 0.8) + 24 * Math.sin(x * 0.027 + 1);
    for (let i = 0; i < 26; i++) list.push([-450 + 900 * (i + rnd() * 0.8) / 26, 46 + 34 * rnd(), 5 + 4.5 * rnd(), i]);
    const want = this.phone ? 700 : 1500;
    for (let k = 0; list.length < want && k < 40000; k++) {
      const x = -450 + 900 * rnd(), z = 146 + 590 * rnd() ** 1.25;
      const c = Math.sin(x * 0.02094 + z * 0.011) + Math.sin(x * 0.0349 - z * 0.017 + 2) + 0.7 * Math.sin(x * 0.0698 + z * 0.031 + 1);
      if (c < 0.55 + 0.9 * rnd() - z * 0.0011 || Math.abs(z - river(x)) < 26) continue;
      list.push([x, z, 7 + 9 * rnd() * rnd() + 2 * rnd(), k]);
    }
    list.sort((a, b) => b[1] - a[1]);
    this.trees = list.length;
    this.spots = makeTexture(gl, list.length, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, new Float32Array(list.flat()));
  }

  // Figures for the snow, set in whatever stencil the page has.
  setDigits(font) {
    const { gl } = this.ctx;
    const c = document.createElement("canvas");
    c.width = 1280; c.height = 192;
    const g = c.getContext("2d");
    g.fillStyle = "#000"; g.fillRect(0, 0, 1280, 192);
    g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.scale(2, 2);
    g.font = `400 100px ${font || "Impact, sans-serif"}`;
    for (let i = 0; i < 10; i++) {
      const w = g.measureText(String(i)).width;
      g.save(); g.translate(i * 64 + 32, 86); g.scale(54 / w, 1.05); g.fillText(String(i), 0, 0); g.restore();
    }
    if (this.digits) gl.deleteTexture(this.digits);
    this.digits = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.digits);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  // v: camera { x, y, d (distance), f (pixels), rise (pixels) }, W x H in pixels
  draw(v, W, H, cliff, best) {
    this.bake(true);
    const { gl } = this.ctx;
    let u = this.field.use();
    const cam = (q) => { gl.uniform2f(q.res, W, H); gl.uniform3f(q.cam, v.x, v.y, -v.d); gl.uniform1f(q.f, v.f); gl.uniform1f(q.rise, v.rise); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.BLEND);
    gl.viewport(0, 0, W, H);
    bind(gl, 0, this.noise, u.N); bind(gl, 1, this.digits, u.T); bind(gl, 2, this.view.tex[0], u.P);
    cam(u);
    gl.uniform1f(u.best, best || 0); gl.uniform1f(u.H, cliff); gl.uniform1f(u.far, Math.max(0, Math.min(1, (v.y - 5) / 9)) * Math.max(0, Math.min(1, (26 - v.d) / 8)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND);
    u = this.fir.use(); cam(u);
    bind(gl, 0, this.spots, u.I); bind(gl, 1, this.firs, u.S);
    gl.blendFunc(gl.DST_COLOR, gl.ZERO); gl.uniform1i(u.shade, 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.trees);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1i(u.shade, 0);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.trees);

    // the cliff, only where it can be seen
    const at = (x, y, z) => { const k = v.f / (z + v.d); return [W / 2 + k * (x - v.x), H / 2 + v.rise + k * (y - v.y)]; };
    const right = Math.max(at(1.1, 0, -NEAR)[0], at(2.6, 0, 9)[0], at(1.1, 0, -Math.min(7, v.d - 0.6))[0]), top = Math.max(at(0, cliff + 0.4, -NEAR - 0.2)[1], at(0, cliff + 0.4, 9)[1]);
    const x1 = Math.min(W, Math.ceil(right)), y1 = Math.min(H, Math.ceil(top));
    if (x1 > 0 && y1 > 0) {
      u = this.rock.use(); cam(u);
      bind(gl, 0, this.noise, u.N); gl.uniform1f(u.H, cliff); gl.uniform1i(u.steps, this.phone ? 60 : 96);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, x1, y1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
    }
    gl.disable(gl.BLEND);
  }
}

// Four firs with snow on their branches, sun from the right. Drawn from the back to the front, twig by twig.
function firPicture(gl) {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512;
  const g = c.getContext("2d");
  let seed = 77;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.lineCap = "round";
  for (let k = 0; k < 4; k++) {
    const x0 = 256 * k + 128, foot = 504, tip = 12 + 30 * rnd(), tall = foot - 26 - tip, tiers = 11 + 2 * k, fat = 78 + 26 * rnd(), lean = (rnd() - 0.5) * 8;
    g.strokeStyle = "#3a363c"; g.lineWidth = 9; g.beginPath(); g.moveTo(x0, foot + 4); g.lineTo(x0 + lean * 0.3, foot - 70); g.stroke();
    g.strokeStyle = "#54686a"; g.lineWidth = 3; g.beginPath(); g.moveTo(x0 + lean, tip); g.lineTo(x0 + lean, tip + 40); g.stroke();
    for (let i = tiers; i >= 0; i--) {
      const u = (i + 0.35) / (tiers + 0.35), y = tip + tall * u ** 0.92, w = fat * u ** 0.82 * (0.84 + 0.32 * rnd()), n = Math.round(26 + 60 * u), cx = x0 + lean * (1 - u);
      const twigs = Array.from({ length: n }, () => 2 * rnd() - 1).sort((a, b) => Math.abs(b) - Math.abs(a));
      for (const q of twigs) {
        const reach = w * q * (0.8 + 0.3 * rnd()), drop = (0.20 + 0.30 * Math.abs(q)) * w * 0.62 + 7 + 7 * rnd(), lit = 0.5 + 0.5 * q, y0 = y - tall / tiers * 0.92 * (1 - 0.72 * Math.abs(q)) + 6 * rnd();
        const v = 0.62 + 0.75 * lit * rnd() + 0.2 * rnd();
        g.strokeStyle = `rgb(${50 * v + 26 * lit | 0},${78 * v + 18 * lit | 0},${92 * v | 0})`; g.lineWidth = 2.2 + 4.2 * u;
        g.beginPath(); g.moveTo(cx + reach * 0.35, y0); g.quadraticCurveTo(cx + reach * 0.8, y0 + drop * 0.35, cx + reach, y0 + drop); g.stroke();
        if (rnd() < 0.40 + 0.18 * lit) {        // what the last snowfall left on it
          g.strokeStyle = lit > 0.55 ? `rgba(255,${238 + 8 * rnd() | 0},${214 + 14 * rnd() | 0},.95)` : "rgba(150,180,216,.9)"; g.lineWidth = 1.6 + 4.4 * u;
          g.beginPath(); g.moveTo(cx + reach * 0.5, y0 - 3 * u); g.quadraticCurveTo(cx + reach * 0.8, y0 + drop * 0.28 - 3 * u, cx + reach * 0.94, y0 + drop * 0.78 - 3 * u); g.stroke();
        }
      }
    }
  }
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

// 256 x 256, repeats without a seam. Red: height. Green, blue: its slope. Alpha: grain.
function noiseTexture(gl) {
  const S = 256, h = new Float32Array(S * S);
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let o = 0, n = 4, a = 1; o < 6; o++, n *= 2, a *= 0.52) {
    const g = new Float32Array(n * n * 2);
    for (let i = 0; i < n * n; i++) { const t = rnd() * 6.2832; g[i * 2] = Math.cos(t); g[i * 2 + 1] = Math.sin(t); }
    for (let y = 0; y < S; y++) {
      const v = y / S * n, j = Math.floor(v), fy = v - j, sy = fy * fy * fy * (fy * (fy * 6 - 15) + 10), j1 = (j + 1) % n;
      for (let x = 0; x < S; x++) {
        const u = x / S * n, i = Math.floor(u), fx = u - i, sx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), i1 = (i + 1) % n;
        const q = (ii, jj, dx, dy) => { const k = (jj * n + ii) * 2; return g[k] * dx + g[k + 1] * dy; };
        const p = q(i, j, fx, fy) * (1 - sx) + q(i1, j, fx - 1, fy) * sx, r = q(i, j1, fx, fy - 1) * (1 - sx) + q(i1, j1, fx - 1, fy - 1) * sx;
        h[y * S + x] += a * (p * (1 - sy) + r * sy);
      }
    }
  }
  const d = new Uint8Array(S * S * 4), b = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const k = y * S + x, xp = y * S + (x + 1) % S, xm = y * S + (x + S - 1) % S, yp = ((y + 1) % S) * S + x, ym = ((y + S - 1) % S) * S + x;
    d[k * 4] = b(0.5 + h[k] * 0.62);
    d[k * 4 + 1] = b(0.5 + (h[xp] - h[xm]) * 3.4);
    d[k * 4 + 2] = b(0.5 + (h[yp] - h[ym]) * 3.4);
    d[k * 4 + 3] = b(rnd());
  }
  const t = makeTexture(gl, S, S, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, d, gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  return t;
}
