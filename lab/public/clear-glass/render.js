// Draws the table, the light and the glass. The light is a mesh of sun rays bent by Snell's law through the block as it is
// now, landed on the table and added up by area. It has never heard of the picture.
import { A, H, SUN, IOR, ABSORB, CURL, under, frame } from "./optics.js";

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
`;

// Shared by the light mesh and by the view through the glass.
const GLASS = `
const float A = ${A.toFixed(1)}, H = ${H.toFixed(2)}, RIM = .16, CURL = ${CURL[0]}, SOON = ${CURL[1]};
const vec3 IRON = vec3(${ABSORB.join(",")});
uniform mat3 uR; uniform vec3 uC, uSun; uniform vec4 uArea; uniform sampler2D uTop, uBot;
// Edges of both faces are rounded off a little, like on any real piece.
vec3 rim(vec2 p){ vec2 e = max(RIM - (A - abs(p)), 0.), s = sign(p); return vec3(-dot(e,e)/(2.*RIM), -s*e/RIM); }
vec3 top(vec2 p){ vec2 q = clamp(p, uArea.xy, uArea.zw), d = p - q; vec3 s = textureLod(uTop, (q - uArea.xy)/(uArea.zw - uArea.xy), 0.).xyz; s.x += dot(s.yz, d) ;
  vec2 e = abs(d); s.x += CURL*dot(e - SOON*log(1. + e/SOON), vec2(1)); s.yz += CURL*d/(SOON + e); return s + rim(p); }
vec3 bot(vec2 p){ return textureLod(uBot, p/(2.*A) + .5, 0.).xyz - rim(p); }
float fresnel(float ci, float ct, float n1, float n2){ float a = (n1*ci - n2*ct)/(n1*ci + n2*ct), b = (n2*ci - n1*ct)/(n2*ci + n1*ct); return .5*(a*a + b*b); }
// From a point inside, along d: the next face, and its outward normal. id 0 top, 1 bottom, 2 and 3 the walls.
float hit(vec3 p, vec3 d, out vec3 n, out int id){
  vec2 s = vec2(d.x < 0. ? -1. : 1., d.y < 0. ? -1. : 1.), t2 = (s*A - p.xy)/(s*max(abs(d.xy), 1e-5));
  float t; if (t2.x < t2.y) { t = t2.x; n = vec3(s.x,0,0); id = 2; } else { t = t2.y; n = vec3(0,s.y,0); id = 3; }
  t = max(t, 0.);
  if (abs(d.z) > 1e-4) {
    bool up = d.z > 0.; float b = up ? H : -H, z = clamp((b - p.z)/d.z, 0., t); vec3 f;
    for (int i = 0; i < 3; i++) { vec2 q = p.xy + d.xy*z; f = up ? top(q) : bot(q); z = clamp((b + f.x - p.z)/d.z, 0., t + .001); }
    if (z < t) { t = z; n = up ? normalize(vec3(-f.yz, 1.)) : normalize(vec3(f.yz, -1.)); id = up ? 0 : 1; }
  }
  return t;
}
`;

const RAY_VS = HEAD + GLASS + `
layout(location=0) in vec3 aS;
uniform vec3 uMap; uniform float uN, uIron; uniform int uStraight;
out vec2 vS; out float vW, vId;
void main(){
  vec3 d = uSun*uR, p, n; vec2 s = aS.xy; float w; bool round = false;
  if (aS.z < .5) { p.xy = (s*2. - 1.)*A; vec3 f = top(p.xy); p.z = H + f.x; n = vec3(-f.yz, 1.); w = -dot(d, n); n = normalize(n); vS = p.xy; round = max(abs(p.x), abs(p.y)) > A - RIM; }
  else {
    bool x = aS.z < 1.5; float g = (x ? d.x : d.y) > 0. ? -1. : 1., a = (s.x*2. - 1.)*A;
    p.xy = x ? vec2(g*A, a) : vec2(a, g*A); n = x ? vec3(g,0,0) : vec3(0,g,0);
    float lo = -H + bot(p.xy).x, hi = H + top(p.xy).x; p.z = mix(lo, hi, s.y); w = -dot(d, n); vS = vec2(a, p.z);
  }
  vId = aS.z*64.; float T = 1.; bool ok = w > 0.;
  vec3 q = p, v = d;
  if (uStraight == 0) {
    float ci = -dot(d, n), ct = sqrt(1. - (1. - ci*ci)/(uN*uN)); T = 1. - fresnel(ci, ct, 1., uN);
    v = d/uN + (ci/uN - ct)*n; bool outside = false;
    for (int i = 0; i < 8; i++) {
      int id; vec3 m; float t = hit(q, v, m, id); q += v*t; T *= exp(-t*uIron);
      float c = dot(v, m), k = 1. - uN*uN*(1. - c*c);
      if (k > 0.) { float e = sqrt(k); T *= 1. - fresnel(c, e, uN, 1.); v = uN*v + (e - uN*c)*m; vId += float(id); outside = true; round = round || (id == 1 && max(abs(q.x), abs(q.y)) > A - RIM); break; }
      v -= 2.*c*m; vId += 8.;
    }
    // The rounded edges are ground, not polished: they scatter, and that is too thin to see.
    // Light that came in at the top and met a wall is left out as well: a few stray threads across the picture.
    ok = ok && outside && !round && (aS.z > .5 || vId < 8.);
  }
  vec3 W = uC + uR*q, D = uR*v; ok = ok && D.z < -.03;
  vec2 g = W.xy - D.xy*(W.z/D.z); vW = w*T/-uSun.z;
  gl_Position = ok ? vec4((g - uMap.xy)/uMap.z, 0., 1.) : vec4(9., 9., 9., 1.);
  if (!ok) vId = 1e5;
}`;
const RAY_FS = HEAD + `
in vec2 vS; in float vW, vId; out vec4 o; uniform float uPx;
void main(){
  vec2 a = dFdx(vS), b = dFdy(vS); if (fwidth(vId) > .0001) discard;
  o = vec4(min(vId < 7.5 ? 18. : 1.2, abs(a.x*b.y - a.y*b.x)/(uPx*uPx)*vW));
}`;

const QUAD_VS = HEAD + `out vec2 vP; void main(){ vP = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(vP, 0., 1.); }`;

// The sun is a disc, half a degree wide, so every point of light on the table is a small ellipse.
const SUN_FS = HEAD + `
in vec2 vP; out vec4 o; uniform sampler2D uT; uniform vec2 uA, uB;
void main(){
  vec2 u = vP*.5 + .5; vec4 s = vec4(0); float w = 0.;
  for (int i = 0; i < 44; i++) { float r = sqrt((float(i) + .5)/44.), a = float(i)*2.39996323, k = .4 + .6*sqrt(1. - r*r); s += k*texture(uT, u + uA*(r*cos(a)) + uB*(r*sin(a))); w += k; }
  o = s/w;
}`;

const ROOM = `
uniform sampler2D uLight; uniform vec3 uMap, uSun, uEye; uniform vec4 uWin; uniform vec2 uPicC; uniform float uTime, uWarm;
const vec3 SUNLIGHT = vec3(1.045, .995, .862), SKY = vec3(.82, .94, 1.10);
float down(float a, float b, float x){ return 1. - smoothstep(a, b, x); }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }
// Sunlight comes through a window, and one edge of it falls across the table, soft from the distance.
float window(vec2 p){ vec2 q = p - uPicC; float x = dot(q, uWin.xy) + uWin.z, w = uWin.w; return smoothstep(-w, w, x)*down(64., 70., length(q)); }
vec3 tableAt(vec2 p){
  vec2 u = (p - uMap.xy)/(2.*uMap.z) + .5, e = min(u, 1. - u); float in1 = smoothstep(0., .03, min(e.x, e.y));
  vec4 k = in1 > 0. ? textureLod(uLight, u, 0.) : vec4(0);
  // Bright light bleeds a little, in the table and in the eye.
  vec3 glow = vec3(0); if (in1 > 0.) for (int i = 0; i < 12; i++) { float r = sqrt((float(i) + .5)/12.), a = float(i)*2.39996; glow += textureLod(uLight, u + vec2(cos(a), sin(a))*r*r*1.5/uMap.z, 3.5).rgb/12.; }
  float sun = window(p)*(1. - min(k.a*in1, 1.));
  vec2 h = normalize(uSun.xy); float side = dot(p - uPicC, h);
  vec3 amb = mix(vec3(.148, .172, .197), vec3(.128, .147, .169), smoothstep(-40., 40., side));
  vec3 c = amb + SUNLIGHT*(sun + k.rgb*in1) + SUNLIGHT*vec3(1.05, .97, .80)*glow*in1*.062;
  float g = vnoise(p*vec2(.35, .6))*.45 + vnoise(p*vec2(9., 13.))*.2 + vnoise(p*41.)*.35;
  // A white top is never evenly lit: it fades a little away from the window.
  return c*(.915 + .022*(g - .5) - .10*smoothstep(-22., 46., dot(p - uPicC, h) - .35*(p.y - uPicC.y)));
}
// The room above the table, only ever seen in the glass.
vec3 roomAt(vec3 d){
  vec2 h = normalize(uSun.xy); float up = d.z, along = dot(d.xy, -h), across = dot(d.xy, vec2(h.y, -h.x)), l = max(length(d.xy), 1e-3);
  float az = atan(across, along), el = atan(up, l);
  vec3 c = mix(vec3(.30, .30, .29), vec3(.52, .52, .50), smoothstep(.2, 1.1, el));
  c = mix(c, vec3(.085, .09, .1), smoothstep(.1, .8, -along)*down(.5, 1., el));
  float win = down(.53, .56, abs(az - .05))*smoothstep(.16, .19, el)*down(1.09, 1.12, el);
  win *= 1. - .85*down(.02, .035, abs(az - .05)); win *= 1. - .85*down(.017, .03, abs(el - .66));
  c = mix(c, SKY*2.3, win);
  float s = max(0., dot(d, -uSun)); c += SUNLIGHT*(90.*smoothstep(.99985, .99996, s)*3. + 24.*pow(s, 1500.) + .5*pow(s, 90.));
  return c;
}
// Bright light keeps its warmth on the way to white.
vec3 develop(vec3 c){
  c = max(c, 0.)*1.22; float l = max(c.r, max(c.g, c.b)); vec3 a = 1. - exp(-c), b = c/max(l, 1e-4)*(1. - exp(-l));
  c = mix(a, b, .35); c = c*mix(vec3(1), vec3(1.0, .985, .955), smoothstep(.3, .9, c.g));
  return mix(12.92*c, 1.055*pow(max(c, 1e-5), vec3(1./2.4)) - .055, step(.0031308, c));
}
`;
const CAM = `
uniform vec3 uCr, uCu, uCf; uniform vec4 uView; uniform vec2 uRes;
vec3 ray(vec2 px){ vec2 n = px/uRes*2. - 1.; return normalize(uCf + uCr*(n.x*uView.x + uView.z) + uCu*(n.y*uView.y + uView.w)); }
vec3 grain(vec3 c){ vec2 p = gl_FragCoord.xy; float a = hash(p + fract(uTime)*91.7), b = hash(p*1.31 + 17. + fract(uTime)*53.1); return c + (a + b - 1.)*(1.6/255.); }
`;
const TABLE_FS = HEAD + ROOM + CAM + `
out vec4 o; void main(){ vec3 d = ray(gl_FragCoord.xy); o = vec4(grain(develop(tableAt(uEye.xy - d.xy*(uEye.z/d.z)))), 1.); }`;

const GLASS_FS = HEAD + GLASS.replace("uniform mat3 uR; uniform vec3 uC, uSun;", "uniform mat3 uR; uniform vec3 uC;") .replace("const float A", ROOM + CAM + "const float A") + `
uniform int uSS; uniform float uHi; const float N = ${IOR[1].toFixed(4)}; out vec4 o;
vec3 see(vec3 p, vec3 d){ vec3 P = uC + uR*p, D = uR*d; return D.z < -.004 ? tableAt(P.xy - D.xy*(P.z/D.z)) : roomAt(D); }
vec3 look(vec3 d, out bool on){
  vec3 p = (uEye - uC)*uR, v = d*uR, n; on = false;
  vec3 lo = vec3(-A, -A, -H - .4), hi = vec3(A, A, H + uHi), a = (lo - p)/v, b = (hi - p)/v, m = min(a, b), M = max(a, b);
  float t0 = max(m.x, max(m.y, m.z)), t1 = min(M.x, min(M.y, M.z)); if (t0 > t1) return vec3(0);
  // Walk to the first place that is inside the glass.
  vec3 q = p + v*t0; float dt = (t1 - t0)/26., t = t0; vec3 f = top(q.xy), g = bot(q.xy); float s = q.z - H - f.x, r = -H + g.x - q.z;
  if (s > 0. || r > 0.) {
    float past = max(s, r), ta = t0, tb = t0, eb = 0.;
    for (int i = 0; i < 26; i++) { tb += dt; q = p + v*tb; eb = max(q.z - H - top(q.xy).x, -H + bot(q.xy).x - q.z); if (eb < 0.) break; past = eb; ta = tb; }
    if (eb >= 0.) return vec3(0);
    for (int i = 0; i < 6; i++) { t = i < 3 ? mix(ta, tb, clamp(past/(past - eb), .05, .95)) : .5*(ta + tb); q = p + v*t; float e = max(q.z - H - top(q.xy).x, -H + bot(q.xy).x - q.z); if (e < 0.) { tb = t; eb = e; } else { ta = t; past = e; } }
    q = p + v*tb; f = top(q.xy); g = bot(q.xy);
    n = q.z - H - f.x > -H + g.x - q.z ? normalize(vec3(-f.yz, 1.)) : normalize(vec3(g.yz, -1.));
  } else n = m.x > m.y ? vec3(-sign(v.x),0,0) : vec3(0,-sign(v.y),0);
  on = true; q = clamp(q, vec3(-A,-A,-9.), vec3(A,A,9.));
  float ci = -dot(v, n); if (ci < .001) { n = normalize(n - v*(dot(v,n) + .002)); ci = max(.001, -dot(v, n)); }
  float ct = sqrt(1. - (1. - ci*ci)/(N*N)), F = fresnel(ci, ct, 1., N);
  vec3 c = F*see(q, reflect(v, n)), w = vec3(1. - F); v = v/N + (ci/N - ct)*n;
  for (int i = 0; i < 7; i++) {
    int id; vec3 k; float l = hit(q, v, k, id); q += v*l; w *= exp(-IRON*l);
    float e = dot(v, k), z = 1. - N*N*(1. - e*e);
    if (z > 0.) { float y = sqrt(z), R = fresnel(e, y, N, 1.); c += w*(1. - R)*see(q, normalize(N*v + (y - N*e)*k)); w *= R; if (w.g < .012) break; }
    v -= 2.*e*k;
  }
  return c + w*.12;
}
void main(){
  vec3 c = vec3(0); int k = 0;
  for (int i = 0; i < 7; i++) {
    if (i >= uSS) break; vec2 j = uSS == 1 ? vec2(0) : fract(vec2(.5) + float(i + 1)*vec2(.7548777, .5698403)) - .5;
    vec3 d = ray(gl_FragCoord.xy + j); bool on; vec3 s = look(d, on); if (on) k++; else s = tableAt(uEye.xy - d.xy*(uEye.z/d.z));
    c += develop(s);
  }
  if (k == 0) discard; o = vec4(grain(c/float(uSS)), 1.);
}`;

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("no WebGL2");
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no float targets");
    this.canvas = canvas; this.par = gl.getExtension("KHR_parallel_shader_compile"); this.topN = 0; this.rays = 0; this.mapN = 0;
    this.progs = { ray: this.start(RAY_VS, RAY_FS), sun: this.start(QUAD_VS, SUN_FS), table: this.start(QUAD_VS, TABLE_FS), glass: this.start(QUAD_VS, GLASS_FS) };
    this.none = gl.createVertexArray();
    const n = 256, a = new Float32Array(n * n * 4), o = [0, 0, 0];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { under(((i + .5) / n * 2 - 1) * A, ((j + .5) / n * 2 - 1) * A, o); a.set(o, (j * n + i) * 4); }
    this.bot = this.tex(n, n, gl.LINEAR, a);
  }
  start(vs, fs) {
    const { gl } = this, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
    gl.linkProgram(p); return { p };
  }
  ready() {
    const { gl, par } = this;
    for (const k in this.progs) { const q = this.progs[k]; if (q.u) continue; if (par && !gl.getProgramParameter(q.p, par.COMPLETION_STATUS_KHR)) return false; }
    for (const k in this.progs) {
      const q = this.progs[k]; if (q.u) continue;
      if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(k + ": " + gl.getProgramInfoLog(q.p) + gl.getAttachedShaders(q.p).map(s => gl.getShaderInfoLog(s)).join("\n"));
      q.u = {}; for (let i = 0, m = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); i < m; i++) { const f = gl.getActiveUniform(q.p, i); q.u[f.name] = gl.getUniformLocation(q.p, f.name); }
    }
    return true;
  }
  tex(w, h, filter, data) {
    const { gl } = this, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, data ? gl.FLOAT : gl.HALF_FLOAT, data || null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  // The shape of the top face: heights on an n by n grid over the working area.
  setTop(h, n, area) {
    const { gl } = this, a = this.buf?.length === n * n * 4 ? this.buf : (this.buf = new Float32Array(n * n * 4)), du = 2 * (area.u1 - area.u0) / n, dv = 2 * (area.v1 - area.v0) / n; let hi = 0;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const q = j * n + i, o = q * 4; a[o] = h[q]; if (h[q] > hi) hi = h[q];
      a[o + 1] = i && i < n - 1 ? (h[q + 1] - h[q - 1]) / du : i ? (3 * h[q] - 4 * h[q - 1] + h[q - 2]) / du : (-3 * h[q] + 4 * h[q + 1] - h[q + 2]) / du;
      a[o + 2] = j && j < n - 1 ? (h[q + n] - h[q - n]) / dv : j ? (3 * h[q] - 4 * h[q - n] + h[q - 2 * n]) / dv : (-3 * h[q] + 4 * h[q + n] - h[q + 2 * n]) / dv;
    }
    if (this.topN !== n) { if (this.top) gl.deleteTexture(this.top); this.top = this.tex(n, n, gl.LINEAR, a); this.topN = n; }
    else { gl.bindTexture(gl.TEXTURE_2D, this.top); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, gl.FLOAT, a); }
    this.hi = hi + .12; this.area = [area.u0, area.v0, area.u1, area.v1];
  }
  setQuality({ rays, map }) {
    const { gl } = this;
    if (rays !== this.rays) {
      this.rays = rays; const v = [], ix = []; let base = 0;
      const patch = (nx, ny, k) => { for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(i / nx, j / ny, k); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = base + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (i + j & 1) ix.push(a, b, c, b, d, c); else ix.push(a, b, d, a, d, c); } base += (nx + 1) * (ny + 1); };
      patch(rays, rays, 0); patch(rays >> 1, 10, 1); patch(rays >> 1, 10, 2);
      if (this.mesh) { gl.deleteVertexArray(this.mesh.a); gl.deleteBuffer(this.mesh.v); gl.deleteBuffer(this.mesh.i); }
      const m = this.mesh = { a: gl.createVertexArray(), v: gl.createBuffer(), i: gl.createBuffer(), n: ix.length };
      gl.bindVertexArray(m.a); gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null);
    }
    if (map !== this.mapN) {
      this.mapN = map; for (const t of this.maps || []) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.f); }
      this.maps = [gl.LINEAR, gl.LINEAR_MIPMAP_LINEAR].map((f, i) => { const t = this.tex(map, map, f); if (i) gl.generateMipmap(gl.TEXTURE_2D); const b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("no half float target"); return { t, f: b }; });
    }
  }
  use(name, s) {
    const { gl } = this, q = this.progs[name], u = q.u; gl.useProgram(q.p); this.unit = 0;
    const g = s.g; if (u.uR) gl.uniformMatrix3fv(u.uR, false, [...g.u, ...g.v, ...g.n]);
    if (u.uC) gl.uniform3fv(u.uC, s.C); if (u.uSun) gl.uniform3fv(u.uSun, s.sun); if (u.uArea) gl.uniform4fv(u.uArea, this.area); if (u.uMap) gl.uniform3fv(u.uMap, s.map);
    const t = (n, x) => { if (u[n]) { gl.activeTexture(gl.TEXTURE0 + this.unit); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u[n], this.unit++); } };
    t("uTop", this.top); t("uBot", this.bot); if (name === "sun") t("uT", this.maps[0].t); else if (name !== "ray") t("uLight", this.maps[1].t);
    if (u.uEye) { const c = s.cam; gl.uniform3fv(u.uEye, c.eye); gl.uniform3fv(u.uCr, c.r); gl.uniform3fv(u.uCu, c.u); gl.uniform3fv(u.uCf, c.f); gl.uniform4fv(u.uView, c.view); gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height); gl.uniform4fv(u.uWin, s.win); gl.uniform2fv(u.uPicC, s.pic); gl.uniform1f(u.uTime, s.time); }
    gl.activeTexture(gl.TEXTURE0); return u;
  }
  // s: g (glass axes), C, sun, map (cx, cy, half), throw, cam, win, pic, time, box (screen bounds of the glass, -1 to 1)
  light(s, color = true) {
    const { gl, mapN: n, maps } = this; let u = this.use("ray", s);
    gl.bindFramebuffer(gl.FRAMEBUFFER, maps[0].f); gl.viewport(0, 0, n, n); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.mesh.a);
    gl.uniform1f(u.uPx, 2 * s.map[2] / n); gl.uniform1i(u.uStraight, 0);
    const go = (r, g, b, a) => { gl.colorMask(r, g, b, a); gl.drawElements(gl.TRIANGLES, this.mesh.n, gl.UNSIGNED_INT, 0); };
    if (color) for (let k = 0; k < 3; k++) { gl.uniform1f(u.uN, IOR[k]); gl.uniform1f(u.uIron, ABSORB[k]); go(k === 0, k === 1, k === 2, false); }
    else { gl.uniform1f(u.uN, IOR[1]); gl.uniform1f(u.uIron, ABSORB[1]); go(true, true, true, false); }
    gl.uniform1i(u.uStraight, 1); go(false, false, false, true);
    gl.colorMask(true, true, true, true); gl.disable(gl.BLEND); gl.bindVertexArray(this.none);
    u = this.use("sun", s); gl.bindFramebuffer(gl.FRAMEBUFFER, maps[1].f);
    const R = Math.tan(SUN / 2) * s.throw / (2 * s.map[2]), h = Math.hypot(s.sun[0], s.sun[1]), c = s.sun[0] / h, d = s.sun[1] / h, L = R / -s.sun[2];
    gl.uniform2f(u.uA, c * L, d * L); gl.uniform2f(u.uB, -d * R, c * R); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindTexture(gl.TEXTURE_2D, maps[1].t); gl.generateMipmap(gl.TEXTURE_2D);
  }
  view(s, ss) {
    const { gl, canvas: c } = this; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, c.width, c.height); gl.bindVertexArray(this.none);
    this.use("table", s); gl.drawArrays(gl.TRIANGLES, 0, 3);
    const u = this.use("glass", s), b = s.box, x0 = Math.floor((b[0] * .5 + .5) * c.width) - 2, y0 = Math.floor((b[1] * .5 + .5) * c.height) - 2, x1 = Math.ceil((b[2] * .5 + .5) * c.width) + 2, y1 = Math.ceil((b[3] * .5 + .5) * c.height) + 2;
    gl.uniform1i(u.uSS, ss); gl.uniform1f(u.uHi, this.hi); gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.max(0, x0), Math.max(0, y0), Math.max(0, Math.min(c.width, x1) - Math.max(0, x0)), Math.max(0, Math.min(c.height, y1) - Math.max(0, y0))); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.SCISSOR_TEST);
  }
  // Adds up what is on the light map, in square centimetres of plain sunlight: for the tests.
  tally(s) {
    const { gl, mapN: n, maps } = this, a = new Float32Array(n * n * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, maps[1].f); gl.readPixels(0, 0, n, n, gl.RGBA, gl.FLOAT, a);
    const px = (2 * s.map[2] / n) ** 2; let r = 0, g = 0, b = 0, k = 0; for (let i = 0; i < a.length; i += 4) { r += a[i]; g += a[i + 1]; b += a[i + 2]; k += a[i + 3]; }
    return { a, n, r: r * px, g: g * px, b: b * px, blocked: k * px };
  }
}
export { frame };
