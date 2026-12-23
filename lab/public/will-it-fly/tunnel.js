// A sheet of wind tunnels on the GPU.
//
// Lattice Boltzmann, D2Q9, two relaxation times, populations stored as their difference from rest
// (so that half floats are enough on phones). The outline is a signed distance field, and walls use
// Bouzidi's interpolated bounce back, so a slanted edge is a slanted edge and no staircase.
// Forces come from the momentum exchanged on every link that crosses the wall.
//
// The air comes from the right and moves left, because the shape flies to the right.

import { QUAD, makeTarget, makeTexture, program, bind } from "./gl.js";

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
const ivec2 C[9] = ivec2[9](ivec2(0,0),ivec2(1,0),ivec2(0,1),ivec2(-1,0),ivec2(0,-1),ivec2(1,1),ivec2(-1,1),ivec2(-1,-1),ivec2(1,-1));
const float W[9] = float[9](4./9.,1./9.,1./9.,1./9.,1./9.,1./36.,1./36.,1./36.,1./36.);
const int OPP[9] = int[9](0,3,4,1,2,7,8,5,6);
uniform sampler2D A, B, D, G;
uniform ivec2 tile;     // cells in one tunnel
uniform int cols;       // tunnels in a row
uniform float U;        // speed of the air
uniform float wall;     // turning rate of the shape, radians per step
uniform vec2 pivot;     // where the shape sits in its tunnel
const float K = 1.0/128.0; // stored larger, to stay away from the bottom of a half float
float g_(ivec2 p, int i){
  if (i < 4) return texelFetch(A, p, 0)[i]*K;
  if (i < 8) return texelFetch(B, p, 0)[i-4]*K;
  return texelFetch(D, p, 0).x*K;
}
// The population that comes back from the wall towards p along direction i.
float bounce(ivec2 p, int i, float s0, vec2 r){
  int o = OPP[i];
  float s1 = texelFetch(G, p - C[i], 0).x;
  float q = clamp(s0 / max(s0 - s1, 1e-4), 0.02, 1.0);
  vec2 at = r - vec2(C[i]) * q;
  vec2 uw = wall * vec2(-at.y, at.x);
  float push = 6.0 * W[i] * dot(vec2(C[i]), uw);
  if (q < 0.5) {
    float s2 = texelFetch(G, p + C[i], 0).x;
    if (s2 <= 0.0) return g_(p, o) + push;
    return 2.0*q*g_(p, o) + (1.0 - 2.0*q)*g_(p + C[i], o) + push;
  }
  float k = 0.5 / q;
  return k*g_(p, o) + (1.0 - k)*g_(p, i) + k*push;
}
`;

const STEP = HEAD + `
uniform float wp, wm, smag, magic, bulk; uniform bool regular;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
float eq(int i, float rp, vec2 u){
  float cu = dot(vec2(C[i]), u);
  return W[i]*(rp + (1.0+rp)*(3.0*cu + 4.5*cu*cu - 1.5*dot(u,u)));
}
// Many graphics chips cut a half float short instead of rounding it. A thousand small losses of
// momentum per second add up to a wrong drag, so the missing half digit is put back by hand.
uniform float digit;
vec4 near(vec4 v){
  if (digit == 0.0) return v;
  return v + sign(v)*digit*intBitsToFloat(floatBitsToInt(v) & 0x7F800000);
}
void put(float g[9], float rp, vec2 u){
  o0 = near(vec4(g[0],g[1],g[2],g[3])/K); o1 = near(vec4(g[4],g[5],g[6],g[7])/K); o2 = vec4(near(vec4(g[8]/K)).x,rp,u);
}
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 l = p % tile;
  float s0 = texelFetch(G, p, 0).x;
  float g[9];
  if (l.x == 0 || l.y == 0 || l.x == tile.x-1 || l.y == tile.y-1 || s0 <= 0.0) {
    vec2 u = vec2(-U, 0.0);
    float rp = 0.0;
    if (s0 <= 0.0) { vec2 r = vec2(l) + 0.5 - pivot; u = wall*vec2(-r.y, r.x); }
    else if (l.x == 0) { vec4 n = texelFetch(D, p + ivec2(1,0), 0); u = n.zw; }
    for (int i=0;i<9;i++) g[i] = eq(i, rp, u);
    put(g, rp, u);
    return;
  }
  if (s0 < 1.5) {
    vec2 r = vec2(l) + 0.5 - pivot;
    g[0] = g_(p, 0);
    for (int i=1;i<9;i++) {
      ivec2 n = p - C[i];
      g[i] = texelFetch(G, n, 0).x <= 0.0 ? bounce(p, i, s0, r) : g_(n, i);
    }
  } else {
    g[0] = texelFetch(A, p, 0).x;
    g[1] = texelFetch(A, p - C[1], 0).y;
    g[2] = texelFetch(A, p - C[2], 0).z;
    g[3] = texelFetch(A, p - C[3], 0).w;
    g[4] = texelFetch(B, p - C[4], 0).x;
    g[5] = texelFetch(B, p - C[5], 0).y;
    g[6] = texelFetch(B, p - C[6], 0).z;
    g[7] = texelFetch(B, p - C[7], 0).w;
    g[8] = texelFetch(D, p - C[8], 0).x;
    for (int i=0;i<9;i++) g[i] *= K;
  }
  float rp = g[0]+g[1]+g[2]+g[3]+g[4]+g[5]+g[6]+g[7]+g[8];
  float rho = 1.0 + rp;
  vec2 u = vec2(g[1]-g[3]+g[5]-g[6]-g[7]+g[8], g[2]-g[4]+g[5]+g[6]-g[7]-g[8]) / rho;
  float sp = length(u);
  if (sp > 0.35) u *= 0.35/sp;
  float a = wp, b = wm;
  if (smag > 0.0) {
    // Smagorinsky: extra viscosity where the strain is large
    vec3 q = vec3(0.0);
    for (int i=1;i<9;i++) { float n = g[i]-eq(i,rp,u); vec2 c = vec2(C[i]); q += n*vec3(c.x*c.x, c.y*c.y, c.x*c.y); }
    float t = 1.0/wp;
    float n = sqrt(q.x*q.x + q.y*q.y + 2.0*q.z*q.z);
    a = 1.0/(0.5*(t + sqrt(t*t + 18.0*smag*smag*n/rho)));
    b = 1.0/(0.5 + magic/(1.0/a - 0.5));
  }
  // A softer rim: thicker air near the edges swallows the sound of the start and keeps the borders calm.
  float rim = float(min(min(l.x, tile.x-1-l.x), min(l.y, tile.y-1-l.y)));
  if (rim < 10.0) {
    float k = 1.0 - rim/10.0;
    a = 1.0/(1.0/a + 0.25*k*k);
    b = mix(b, a, min(1.0, 3.0*k));
  }
  if (regular) {
    // Keep only the stress part of what is out of balance. Costs little and does not blow up.
    vec3 q = vec3(0.0);
    for (int i=1;i<9;i++) { float n = g[i]-eq(i,rp,u); vec2 c = vec2(C[i]); q += n*vec3(c.x*c.x, c.y*c.y, c.x*c.y); }
    // Shear keeps its viscosity. Squeezing is damped at once, which silences the ringing of thin air.
    float tr = 0.5*(q.x + q.y);
    q = (1.0 - a)*vec3(q.x - tr, q.y - tr, q.z) + (1.0 - bulk)*vec3(tr, tr, 0.0);
    for (int i=0;i<9;i++) {
      vec2 c = vec2(C[i]);
      g[i] = eq(i,rp,u) + 4.5*W[i]*((c.x*c.x-1./3.)*q.x + (c.y*c.y-1./3.)*q.y + 2.0*c.x*c.y*q.z);
    }
    put(g, rp, u);
    return;
  }
  float uu = 1.5*dot(u,u);
  g[0] -= a*(g[0] - W[0]*(rp - rho*uu));
  for (int k=0;k<4;k++) {
    int i = k<2 ? k+1 : k+3;
    int j = i+2;
    float cu = dot(vec2(C[i]), u);
    float ep = W[i]*(rp + rho*(4.5*cu*cu - uu));
    float em = W[i]*rho*3.0*cu;
    float dp = a*(0.5*(g[i]+g[j]) - ep), dm = b*(0.5*(g[i]-g[j]) - em);
    g[i] -= dp + dm;
    g[j] -= dp - dm;
  }
  put(g, rp, u);
}`;

// One pixel per tunnel and row: the push on that row of the shape. xy force, z moment about the pivot.
const FORCE = HEAD + `
uniform int span;
out vec4 o;
void main(){
  int t = int(gl_FragCoord.x), y = int(gl_FragCoord.y);
  ivec2 base = ivec2(t % cols, t / cols) * tile;
  ivec2 from = ivec2(pivot) - span/2;
  vec3 sum = vec3(0.0);
  for (int x=0;x<96;x++) {
    if (x >= span) break;
    ivec2 l = from + ivec2(x, y);
    if (l.x < 1 || l.y < 1 || l.x > tile.x-2 || l.y > tile.y-2) continue;
    ivec2 p = base + l;
    float s0 = texelFetch(G, p, 0).x;
    if (s0 <= 0.0 || s0 >= 1.5) continue;
    vec2 r = vec2(l) + 0.5 - pivot;
    for (int i=1;i<9;i++) {
      float s1 = texelFetch(G, p - C[i], 0).x;
      if (s1 > 0.0) continue;
      float q = s0/max(s0-s1, 1e-4);
      vec2 f = -vec2(C[i]) * (g_(p, OPP[i]) + bounce(p, i, s0, r));
      vec2 at = r - vec2(C[i])*q;
      sum += vec3(f, at.x*f.y - at.y*f.x);
    }
  }
  o = vec4(sum, 1.0);
}`;

const SUM = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D R; uniform int span; out vec4 o;
void main(){
  vec4 s = vec4(0.0);
  for (int y=0;y<96;y++) { if (y>=span) break; s += texelFetch(R, ivec2(int(gl_FragCoord.x), y), 0); }
  o = s;
}`;

// Puts the outline into every tunnel at its angle. Distances in cells.
const GEOM = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D S, T; uniform ivec2 tile; uniform int cols; uniform vec2 pivot; uniform float size;
uniform vec2 at; out vec4 o;
void main(){
  ivec2 p = ivec2(gl_FragCoord.xy);
  ivec2 t = p / tile;
  vec2 cs = texelFetch(T, ivec2(t.x + t.y*cols, 0), 0).xy;
  vec2 r = (vec2(p % tile) + 0.5 - pivot - at) / size;
  vec2 b = vec2(cs.x*r.x + cs.y*r.y, -cs.y*r.x + cs.x*r.y);
  vec2 uv = b/1.25 + 0.5;
  vec2 c = clamp(uv, 0.004, 0.996);
  float d = texture(S, c).x + length(uv-c)*1.25;
  o = vec4(clamp(d*size, -20.0, 60.0), 0.0, 0.0, 1.0);
}`;

// Smoke is a set of filaments. Each is a chain of points let go from one nozzle, one after another,
// which is what smoke is. Positions are stored as whole and fraction for the sake of half floats.
const DRIFT = HEAD + `
uniform sampler2D P; uniform int lines, head, slots; uniform float dt, gap, first; uniform float release, seed;
out vec4 o;
vec2 vel(ivec2 base, vec2 x){
  vec2 q = clamp(x - 0.5, vec2(0.0), vec2(tile) - 1.001);
  ivec2 i = ivec2(q); vec2 f = q - vec2(i);
  ivec2 b = base + i;
  vec2 a = mix(texelFetch(D,b,0).zw, texelFetch(D,b+ivec2(1,0),0).zw, f.x);
  vec2 c = mix(texelFetch(D,b+ivec2(0,1),0).zw, texelFetch(D,b+ivec2(1,1),0).zw, f.x);
  return mix(a, c, f.y);
}
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy);
  int t = px.y / lines, n = px.y % lines;
  float nozzle = first + gap*float(n);
  if (px.x == head && release > 0.5) {
    o = vec4(floor(float(tile.x)-1.5), 0.5, floor(nozzle), fract(nozzle));
    return;
  }
  vec4 s = texelFetch(P, px, 0);
  vec2 x = s.xz + s.yw;
  if (x.x > 0.6) {
    ivec2 base = ivec2(t % cols, t / cols)*tile;
    vec2 v = vel(base, x);
    v = vel(base, x + 0.5*dt*v);
    x += dt*v;
    vec2 q = clamp(x, vec2(1.0), vec2(tile)-2.0);
    ivec2 c = base + ivec2(q);
    float d = texelFetch(G, c, 0).x;
    if (d < 0.35) x = vec2(0.2, x.y);   // it has touched the shape and is gone
  }
  o = vec4(floor(x.x), fract(x.x), floor(x.y), fract(x.y));
}`;

const FILL = `#version 300 es
precision highp float;
uniform int lines, head, slots; uniform float gap, first, space, width; out vec4 o;
void main(){
  ivec2 px = ivec2(gl_FragCoord.xy);
  int age = (head - px.x + slots) % slots;
  float x = width - 1.5 - space*float(age), y = first + gap*float(px.y % lines);
  x = max(x, 0.5);
  o = vec4(floor(x), fract(x), floor(y), fract(y));
}`;

// A distance field that is already in cells, for a line that is still being drawn.
const COPY = `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D S; out vec4 o;
void main(){ o = vec4(texelFetch(S, ivec2(gl_FragCoord.xy), 0).x, 0.0, 0.0, 1.0); }`;

const PROGRAMS = new WeakMap();
function programs(ctx) {
  let p = PROGRAMS.get(ctx);
  if (!p) {
    p = {
      step: program(ctx, QUAD, STEP, "step"),
      force: program(ctx, QUAD, FORCE, "force"),
      sum: program(ctx, QUAD, SUM, "sum"),
      geom: program(ctx, QUAD, GEOM, "geom"),
      drift: program(ctx, QUAD, DRIFT, "drift"),
      fill: program(ctx, QUAD, FILL, "fill"),
      copy: program(ctx, QUAD, COPY, "copy"),
    };
    PROGRAMS.set(ctx, p);
  }
  return p;
}
export const tunnelsReady = (ctx) => Object.values(programs(ctx)).every((p) => p.ready());

const HISTORY = 32;

export class Tunnels {
  // cols x rows tunnels of w x h cells. size: cells across the shape. nu from the Reynolds number.
  constructor(ctx, o) {
    this.ctx = ctx;
    this.P = programs(ctx);
    Object.assign(this, { cols: 1, rows: 1, U: 0.1, Re: 400, smag: 0.1, magic: 0.25, bulk: 1, regular: true, half: true, lines: 12, slots: 80, every: 6, drift: 6, period: 0, swing: 0 }, o);
    const { gl } = ctx;
    this.n = this.cols * this.rows;
    this.W = this.w * this.cols;
    this.H = this.h * this.rows;
    this.pivotX = Math.floor(o.pivotX ?? this.w * 0.56);
    this.pivotY = Math.floor(this.h / 2);
    const wide = ctx.float32 && !this.half;
    this.internal = wide ? gl.RGBA32F : gl.RGBA16F;
    this.type = wide ? gl.FLOAT : gl.HALF_FLOAT;
    this.a = makeTarget(gl, this.W, this.H, 3, this.internal, this.type);
    this.b = makeTarget(gl, this.W, this.H, 3, this.internal, this.type);
    this.geom = makeTarget(gl, this.W, this.H, 1, gl.RGBA16F, gl.HALF_FLOAT);
    this.span = Math.min(96, (this.size + 6) & ~1);
    this.rowsum = makeTarget(gl, this.n, this.span, 1, this.internal, this.type);
    this.hist = makeTarget(gl, this.n, HISTORY, 1, this.internal, this.type);
    this.angles = new Float32Array(this.n * 4);
    this.angleTex = makeTexture(gl, this.n, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, this.angles);
    this.pa = makeTarget(gl, this.slots, this.n * this.lines, 1, this.internal, this.type);
    this.pb = makeTarget(gl, this.slots, this.n * this.lines, 1, this.internal, this.type);
    this.gap = (this.h - 6) / this.lines;
    this.first = 3 + this.gap / 2;
    this.space = this.drift * this.U * (this.hold || 1);
    this.head = 0;
    this.pending = [];
    this.off = [0, 0];
    this.setRe(this.Re);
    this.reset();
  }

  setRe(re) {
    this.Re = re;
    this.nu = this.U * this.size / re;
    const t = 3 * this.nu + 0.5;
    this.wp = 1 / t;
    this.wm = 1 / (0.5 + this.magic / (t - 0.5));
  }

  reset() {
    this.t = 0;
    this.wrote = 0;
    this.taps = [];
    this.fresh = true;
    this.since = 0;
    this.sinceDrift = 0;
    this.epoch = (this.epoch || 0) + 1;
  }

  // Straight smoke, as if the tunnel had been running for a while.
  fillSmoke() {
    const { gl } = this.ctx, u = this.P.fill.use();
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pa.fbo);
    gl.viewport(0, 0, this.pa.w, this.pa.h);
    gl.uniform1i(u.lines, this.lines); gl.uniform1i(u.head, this.head); gl.uniform1i(u.slots, this.slots);
    gl.uniform1f(u.gap, this.gap); gl.uniform1f(u.first, this.first);
    gl.uniform1f(u.space, this.space); gl.uniform1f(u.width, this.w);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  setAngles(rad) {
    for (let i = 0; i < this.n; i++) {
      this.angles[i * 4] = Math.cos(rad[i]); this.angles[i * 4 + 1] = Math.sin(rad[i]);
    }
    const { gl } = this.ctx;
    gl.bindTexture(gl.TEXTURE_2D, this.angleTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.n, 1, gl.RGBA, gl.FLOAT, this.angles);
  }

  // sdf: texture of the outline in units of its own size. scale in cells.
  setShape(sdf, scale = this.size, at = this.off) {
    const { gl } = this.ctx, u = this.P.geom.use();
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.geom.fbo);
    gl.viewport(0, 0, this.W, this.H);
    bind(gl, 0, sdf, u.S); bind(gl, 1, this.angleTex, u.T);
    gl.uniform2i(u.tile, this.w, this.h); gl.uniform1i(u.cols, this.cols);
    gl.uniform2f(u.pivot, this.pivotX, this.pivotY); gl.uniform1f(u.size, scale);
    gl.uniform2f(u.at, at[0], at[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  setField(tex) {
    const { gl } = this.ctx, u = this.P.copy.use();
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.geom.fbo);
    gl.viewport(0, 0, this.W, this.H);
    bind(gl, 0, tex, u.S);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  _common(u, src) {
    const { gl } = this.ctx;
    bind(gl, 0, src.tex[0], u.A); bind(gl, 1, src.tex[1], u.B); bind(gl, 2, src.tex[2], u.D); bind(gl, 3, this.geom.tex[0], u.G);
    gl.uniform2i(u.tile, this.w, this.h); gl.uniform1i(u.cols, this.cols); gl.uniform1f(u.U, this.U);
    gl.uniform2f(u.pivot, this.pivotX, this.pivotY);
  }

  // Turning rate of the walls now. In a measurement they rock a little; in flight it is the real rate.
  wallRate(t) {
    if (this.period) return this.swing * Math.sin(2 * Math.PI * t / this.period);
    return this.turn || 0;
  }

  run(steps, measure) {
    const { gl } = this.ctx, P = this.P;
    gl.disable(gl.BLEND);
    if (this.fresh) {
      // Uniform wind everywhere: every cell takes the free stream values.
      this.fresh = false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.a.fbo);
      const U = this.U, uu = 1.5 * U * U;
      const cx = [0, 1, 0, -1, 0, 1, -1, -1, 1], w = [4 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 9, 1 / 36, 1 / 36, 1 / 36, 1 / 36];
      const g = cx.map((c, i) => 128 * w[i] * (-3 * c * U + 4.5 * c * c * U * U - uu));
      gl.clearBufferfv(gl.COLOR, 0, [g[0], g[1], g[2], g[3]]);
      gl.clearBufferfv(gl.COLOR, 1, [g[4], g[5], g[6], g[7]]);
      gl.clearBufferfv(gl.COLOR, 2, [g[8], 0, -U, 0]);
    }
    let u = P.step.use();
    let ready = false;
    const firstTap = this.wrote;
    for (let k = 0; k < steps; k++) {
      if (!ready) {
        u = P.step.use();
        this._common(u, this.a);
        gl.uniform1f(u.wp, this.wp); gl.uniform1f(u.wm, this.wm); gl.uniform1f(u.smag, this.smag); gl.uniform1f(u.magic, this.magic); gl.uniform1f(u.bulk, this.bulk); gl.uniform1i(u.regular, this.regular ? 1 : 0);
        gl.uniform1f(u.digit, this.type === gl.HALF_FLOAT && this.ctx.cuts ? 1 / 2048 : 0);
        gl.viewport(0, 0, this.W, this.H);
        ready = true;
      } else {
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.a.tex[0]);
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.a.tex[1]);
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.a.tex[2]);
      }
      gl.uniform1f(u.wall, this.wallRate(this.t));
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.b.fbo);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const s = this.a; this.a = this.b; this.b = s;
      this.t++;
      if (measure && ++this.since >= this.every && this.wrote - firstTap < HISTORY) { this.since = 0; this._tap(); ready = false; }
      if (++this.sinceDrift >= this.drift) { this.sinceDrift = 0; this._drift(); ready = false; }
    }
    if (measure && this.wrote > firstTap) this._send(firstTap);
  }

  _tap() {
    const { gl } = this.ctx;
    let u = this.P.force.use();
    this._common(u, this.a);
    gl.uniform1f(u.wall, this.wallRate(this.t));
    gl.uniform1i(u.span, this.span);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.rowsum.fbo);
    gl.viewport(0, 0, this.n, this.span);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    u = this.P.sum.use();
    bind(gl, 0, this.rowsum.tex[0], u.R); gl.uniform1i(u.span, this.span);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hist.fbo);
    gl.viewport(0, this.wrote % HISTORY, this.n, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.taps[this.wrote % HISTORY] = this.t;
    this.wrote++;
  }

  // Asks for the new samples without waiting for them.
  _send(first) {
    const { gl } = this.ctx;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buf);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, this.n * HISTORY * 16, gl.STREAM_READ);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hist.fbo);
    gl.readPixels(0, 0, this.n, HISTORY, gl.RGBA, gl.FLOAT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    this.pending.push({ buf, sync, first, last: this.wrote, times: this.taps.slice(), epoch: this.epoch });
  }

  // Calls back with (tunnel, step, Fx, Fy, M) for every sample that has arrived.
  collect(cb) {
    const { gl } = this.ctx;
    this.data ||= new Float32Array(this.n * HISTORY * 4);
    while (this.pending.length) {
      const p = this.pending[0];
      const s = gl.clientWaitSync(p.sync, 0, 0);
      if (s === gl.TIMEOUT_EXPIRED) break;
      gl.deleteSync(p.sync);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, p.buf);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.data);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(p.buf);
      this.pending.shift();
      if (p.epoch !== this.epoch) continue;
      for (let k = p.first; k < p.last; k++) {
        const row = k % HISTORY, t = p.times[row];
        for (let i = 0; i < this.n; i++) {
          const j = (row * this.n + i) * 4;
          cb(i, t, this.data[j], this.data[j + 1], this.data[j + 2]);
        }
      }
    }
  }

  _drift() {
    const { gl } = this.ctx, u = this.P.drift.use();
    this.tick = (this.tick || 0) + 1;
    const release = this.tick % (this.hold || 1) === 0;
    if (release) this.head = (this.head + 1) % this.slots;
    this._common(u, this.a);
    bind(gl, 4, this.pa.tex[0], u.P);
    gl.uniform1i(u.lines, this.lines); gl.uniform1i(u.head, this.head); gl.uniform1i(u.slots, this.slots);
    gl.uniform1f(u.dt, this.drift); gl.uniform1f(u.gap, this.gap); gl.uniform1f(u.first, this.first);
    gl.uniform1f(u.release, release ? 1 : 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pb.fbo);
    gl.viewport(0, 0, this.pa.w, this.pa.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const s = this.pa; this.pa = this.pb; this.pb = s;
  }

  dispose() {
    const { gl } = this.ctx;
    [this.a, this.b, this.geom, this.rowsum, this.hist, this.pa, this.pb].forEach((t) => t.dispose());
    gl.deleteTexture(this.angleTex);
    this.pending.forEach((p) => { gl.deleteSync(p.sync); gl.deleteBuffer(p.buf); });
    this.pending = [];
  }
}
