// Draws tunnels as a photograph: filaments of smoke, one orange shape, a dark room.
// Everything is added up in linear light in a half float picture, then developed once at the end.

import { QUAD, makeTarget, program, bind } from "./gl.js";

const RIBBON_V = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D P;
uniform int lines, slots, head, cols, only, count; uniform ivec2 tile;
uniform vec4 grid;      // lower left corner of the first (top left) tunnel, then its size, in pixels
uniform vec2 pitch;     // from one tunnel to the next
uniform int across;     // tunnels in a row on the picture
uniform vec2 focus; uniform float zoom, thick, rest, gain; uniform vec2 pic;
out vec2 q; out float ink; flat out vec4 box; out float soft;
vec3 at(int t, int n, int k){
  int s = ((head - k) % slots + slots) % slots;
  vec4 v = texelFetch(P, ivec2(s, t*lines+n), 0);
  return vec3(v.xz + v.yw, v.x + v.y > 0.7 ? 1.0 : 0.0);
}
float hash(float a, float b){ return fract(sin(a*12.9898 + b*78.233)*43758.5453); }
void main(){
  int per = slots - 3;
  int t = gl_InstanceID / (lines*per);
  if (only >= 0) t = only;
  int r = gl_InstanceID % (lines*per), n = r / per, k = r % per + 1;
  int c = gl_VertexID & 1, side = gl_VertexID >> 1;
  vec3 a = at(t,n,k-1), b = at(t,n,k), d = at(t,n,k+1), e = at(t,n,k+2);
  vec3 p = c == 0 ? b : d, before = c == 0 ? a : b, after = c == 0 ? d : e;
  vec2 dir = after.xy - before.xy;
  float len = length(dir)*0.5;
  dir = len > 1e-4 ? normalize(dir) : vec2(1.0, 0.0);
  float dens = clamp(rest/max(len, rest*0.35), 0.0, 2.0);
  dens = dens < 1.0 ? pow(dens, 1.25) : 1.0 + 0.35*(dens - 1.0);
  dens *= 1.0 - smoothstep(3.0, 6.0, len/rest);                 // a thread pulled this far apart has torn
  float age = float(k + c)/float(slots);
  float id = float(count - k - c);
  float puff = 0.86 + 0.26*(hash(float(n)*7.0 + float(t), floor(id/5.0)) * (1.0-fract(id/5.0)) + hash(float(n)*7.0 + float(t), floor(id/5.0)+1.0) * fract(id/5.0));
  ink = dens * puff * (1.0 - smoothstep(0.72, 0.98, age)) * d.z * b.z * e.z * gain;
  float w = thick * (0.72 + 1.5*age) * mix(1.0, 1.25, clamp(1.0 - dens, 0.0, 1.0));
  ink *= 0.72*thick/w + 0.28;
  soft = max(1.0, w);
  float sgn = side == 0 ? -1.0 : 1.0;
  float reach = 3.4*soft;
  int col = t % across, row = t / across;
  vec2 low = grid.xy + vec2(float(col), -float(row))*pitch;
  box = vec4(low, low + grid.zw);
  vec2 s = low + 0.5*grid.zw + (p.xy - focus)*zoom + vec2(-dir.y, dir.x)*sgn*reach;
  q = vec2(sgn*3.4, 0.0);
  if (d.z*b.z*e.z == 0.0 || distance(b.xy, d.xy) > 6.0*rest) s = vec2(-9.0);   // both ends together, or a sliver stays behind
  gl_Position = vec4(s/pic*2.0 - 1.0, 0.0, 1.0);
}`;
const RIBBON_F = `#version 300 es
precision highp float;
in vec2 q; in float ink; flat in vec4 box; in float soft; out vec4 o;
void main(){
  if (gl_FragCoord.x < box.x || gl_FragCoord.y < box.y || gl_FragCoord.x > box.z || gl_FragCoord.y > box.w) discard;
  float x = q.x*q.x;
  o = vec4(vec3(0.74*exp(-2.4*x) + 0.045*exp(-0.33*x))*ink, 1.0);
}`;

const TILE_V = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec4 grid; uniform vec2 pitch, pic; uniform int across, only; uniform sampler2D T;
flat out vec4 box; flat out vec2 cs; flat out int id;
void main(){
  int t = only >= 0 ? only : gl_InstanceID; id = t;
  vec2 low = grid.xy + vec2(float(t%across), -float(t/across))*pitch;
  box = vec4(low, grid.zw);
  cs = texelFetch(T, ivec2(t,0), 0).xy;
  vec2 c = vec2(float(gl_VertexID&1), float(gl_VertexID>>1));
  gl_Position = vec4((low + c*grid.zw)/pic*2.0-1.0, 0.0, 1.0);
}`;
// The dark room behind the smoke, a little light spilling in from the lamp above.
const ROOM_F = `#version 300 es
precision highp float; flat in vec4 box; flat in int id; uniform float level; out vec4 o;
void main(){
  vec2 u = (gl_FragCoord.xy - box.xy)/box.zw;
  float a = 0.0012 + 0.0085*exp(-3.2*length((u - vec2(0.78, 1.08))*vec2(1.0, 0.85)));
  o = vec4(vec3(1.0, 0.98, 0.94)*a*level, 1.0);
}`;
const BODY_F = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D S; uniform vec2 focus, place; uniform float zoom, size, fill, light; flat in vec4 box; flat in vec2 cs; flat in int id; out vec4 o;
void main(){
  vec2 cell = (gl_FragCoord.xy - box.xy - 0.5*box.zw)/zoom + focus;
  vec2 r = (cell - place)/size;
  vec2 b = vec2(cs.x*r.x + cs.y*r.y, -cs.y*r.x + cs.x*r.y);
  if (max(abs(b.x), abs(b.y)) > 0.62) discard;
  float d = texture(S, b/1.25 + 0.5).x * size * zoom;
  float a = clamp(0.5 - d, 0.0, 1.0);
  a *= clamp(0.5 + d + fill*size*zoom, 0.0, 1.0);
  if (a <= 0.0) discard;
  o = vec4(vec3(1.0, 0.030, 0.0)*light, a);
}`;

const DEVELOP = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D I; uniform vec4 rect; uniform vec2 size; uniform float seed, alpha, frame, unit; out vec4 o;
float hash(vec2 p){ vec3 a = fract(vec3(p.xyx)*0.1031); a += dot(a, a.yzx+33.33); return fract((a.x+a.y)*a.z); }
void main(){
  vec2 p = gl_FragCoord.xy - rect.xy;
  if (p.x < 0.0 || p.y < 0.0 || p.x > rect.z || p.y > rect.w) discard;
  vec2 uv = p/size;
  vec3 c = texture(I, uv).rgb;
  vec2 e = 1.6*unit/size;
  vec3 g = vec3(0.0);
  for (int i=0;i<8;i++) { float a = float(i)*0.785 + 0.3; float r = i%2==0 ? 2.2 : 5.0; g += texture(I, uv + e*r*vec2(cos(a), sin(a))).rgb; }
  c += g*0.028;
  vec2 v = p/rect.zw - 0.5;
  c *= 1.0 - 0.75*dot(v, v)*frame;
  // paper: soft shoulder, slightly warm white, deep black
  c = 1.0 - exp(-1.65*c);
  c = pow(c, vec3(1.0/2.2));
  float l = dot(c, vec3(0.3, 0.6, 0.1));
  float n = hash(floor(gl_FragCoord.xy/max(1.0, unit*0.75)) + seed) - 0.5;
  c += n*(0.020 + 0.11*l*(1.0-l));
  c *= vec3(1.0, 0.988, 0.965);
  o = vec4(c, 1.0)*alpha;
}`;

// The same smoke, drawn round the shape while it flies: dark threads on a bright sky, turned to the way it is going.
const HALO = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D I; uniform vec2 mid, turn, part; uniform float half_, amount; out vec4 o;
void main(){
  vec2 p = (gl_FragCoord.xy - mid)/half_;
  vec2 q = vec2(turn.x*p.x + turn.y*p.y, -turn.y*p.x + turn.x*p.y);
  float r = length(q*vec2(q.x < 0.0 ? 0.86 : 1.0, 1.12));
  if (r > 1.0 || max(abs(q.x), abs(q.y)) > 0.995) discard;
  float i = texture(I, (q*0.5 + 0.5)*part).r;
  float a = (1.0 - exp(-2.6*i))*smoothstep(1.0, 0.30, r)*(1.0 - 0.45*smoothstep(0.1, 0.6, q.x))*amount;
  o = vec4(vec3(0.030,0.085,0.165)*a, a);
}`;

export class Darkroom {
  constructor(ctx) {
    this.ctx = ctx;
    this.ribbon = program(ctx, RIBBON_V, RIBBON_F, "ribbon");
    this.room = program(ctx, TILE_V, ROOM_F, "room");
    this.bodyP = program(ctx, TILE_V, BODY_F, "body");
    this.dev = program(ctx, QUAD, DEVELOP, "develop");
    this.haloP = program(ctx, QUAD, HALO, "halo");
  }
  ready() { return [this.ribbon, this.room, this.bodyP, this.dev].every((p) => p.ready()); }

  begin(w, h) {
    const { gl } = this.ctx;
    w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h));
    if (!this.pic || this.pic.w < w || this.pic.h < h || this.pic.w * this.pic.h > 6 * w * h) {
      this.pic?.dispose();
      this.pic = makeTarget(gl, w, h, 1, gl.RGBA16F, gl.HALF_FLOAT, gl.LINEAR);
    }
    this.w = w; this.h = h;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pic.fbo);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  // v: { grid:[x,y,w,h], pitch:[x,y], across, focus:[x,y], zoom, thick, gain, only }
  tunnel(t, v, sdf, b) {
    const { gl } = this.ctx;
    gl.viewport(0, 0, this.w, this.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pic.fbo);
    const only = v.only ?? -1, n = only >= 0 ? 1 : t.n;
    const set = (u) => {
      gl.uniform4f(u.grid, ...v.grid); gl.uniform2f(u.pitch, ...(v.pitch || [0, 0]));
      gl.uniform1i(u.across, v.across || 1); gl.uniform1i(u.only, only); gl.uniform2f(u.pic, this.w, this.h);
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    let u;
    if (!v.dark) {
      u = this.room.use();
      set(u); bind(gl, 0, t.angleTex, u.T); gl.uniform1f(u.level, v.gain ?? 1);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    u = this.ribbon.use();
    set(u);
    bind(gl, 0, t.pa.tex[0], u.P);
    gl.uniform1i(u.lines, t.lines); gl.uniform1i(u.slots, t.slots); gl.uniform1i(u.head, t.head);
    gl.uniform1i(u.count, Math.floor((t.tick || 0) / (t.hold || 1)) + 1000);
    gl.uniform2f(u.focus, ...v.focus); gl.uniform1f(u.zoom, v.zoom); gl.uniform1f(u.thick, v.thick);
    gl.uniform1f(u.rest, t.space); gl.uniform1f(u.gain, v.gain ?? 1);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n * t.lines * (t.slots - 3));
    if (sdf) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      u = this.bodyP.use();
      set(u); bind(gl, 0, sdf, u.S); bind(gl, 1, t.angleTex, u.T);
      gl.uniform2f(u.focus, ...v.focus); gl.uniform1f(u.zoom, v.zoom);
      gl.uniform2f(u.place, ...b.place); gl.uniform1f(u.size, b.size);
      gl.uniform1f(u.fill, b.fill ?? 9); gl.uniform1f(u.light, (b.light ?? 1) * 1.75);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
    gl.disable(gl.BLEND);
  }

  // mid: where on the screen, half: half the width of the picture, both in pixels; zoom: pixels for one cell
  halo(t, o) {
    const { gl } = this.ctx, n = Math.min(1100, Math.round(o.half * 2)), keep = [this.pic, this.w, this.h];
    if (!this.ring || this.ring.w < n || this.ring.w > n * 2.2) { this.ring?.dispose(); this.ring = makeTarget(gl, Math.round(n * 1.15), Math.round(n * 1.15), 1, gl.RGBA16F, gl.HALF_FLOAT, gl.LINEAR); }
    const k = n / (o.half * 2);
    this.pic = this.ring; this.begin2(n);
    this.tunnel(t, { grid: [0, 0, n, n], focus: o.focus, zoom: o.zoom * k, thick: o.thick * k, dark: true }, null);
    [this.pic, this.w, this.h] = keep;
    const u = this.haloP.use();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, o.W, o.H);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bind(gl, 0, this.ring.tex[0], u.I);
    gl.uniform2f(u.mid, ...o.mid); gl.uniform2f(u.turn, Math.cos(o.turn), Math.sin(o.turn)); gl.uniform2f(u.part, n / this.ring.w, n / this.ring.h);
    gl.uniform1f(u.half_, o.half); gl.uniform1f(u.amount, o.amount);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(o.mid[0] - o.half * 1.2), Math.round(o.mid[1] - o.half * 1.2), Math.ceil(o.half * 2.4), Math.ceil(o.half * 2.4));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND);
  }
  begin2(n) {
    const { gl } = this.ctx;
    this.w = this.h = n;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.pic.fbo); gl.viewport(0, 0, n, n);
    gl.disable(gl.BLEND); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  }

  // Puts the picture on the screen at rect (pixels, y up).
  show(rect, W, H, o = {}) {
    const { gl } = this.ctx, u = this.dev.use();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, W, H);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bind(gl, 0, this.pic.tex[0], u.I);
    gl.uniform4f(u.rect, rect[0], rect[1], rect[2], rect[3]);
    gl.uniform2f(u.size, this.pic.w * rect[2] / this.w, this.pic.h * rect[3] / this.h);
    gl.uniform1f(u.seed, o.seed || 0); gl.uniform1f(u.alpha, o.alpha ?? 1); gl.uniform1f(u.frame, o.frame ?? 1);
    gl.uniform1f(u.unit, o.unit || 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  }
}
