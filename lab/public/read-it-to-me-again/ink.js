// Paper and ink. Four small programs in WebGL2:
//   paper  drawn once per size: fibres, folds, the ruled sheet that shines through, the table
//   day    the light from the window, small and soft, drawn again only when the hour changes
//   ink    every piece of pen stroke as a capsule, joined with MAX, into a buffer of density
//   sheet  paper in that light, seen through that much blue black ink
// When WebGL2 is missing, Flat draws the same words with a plain 2D canvas.
import { PIECE } from "./hand.js";

const FULL = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const PAPER = `#version 300 es
precision highp float;
uniform vec2 size; uniform float dpr; uniform vec4 rule, leaf; uniform vec2 margin, cups;
out vec4 o;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h2(vec2 p){ float n = h1(p); return vec2(n, h1(p + n + 7.1)); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for(int i=0;i<5;i++){ s += a*vn(p); p = p*2.03+17.; a *= .5; } return s; }
// short bent hairs, one or two to a cell
float fibres(vec2 p, float cell, float len, float w){
  vec2 c = floor(p/cell); float s = 0.;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 k = c + vec2(x,y); vec2 r = h2(k*1.37+3.); float a = h1(k+9.7)*6.2832;
    vec2 q = p - (k + r)*cell; vec2 d = vec2(cos(a), sin(a));
    float u = dot(q,d), v = dot(q, vec2(-d.y,d.x));
    v += (h1(k+1.3)-.5)*u*u/len*1.6;
    float t = smoothstep(len, len*.5, abs(u)) * smoothstep(w, 0., abs(v));
    s += t * (h1(k+5.5) - .36);
  }
  return s;
}
// A fold: the paper bends towards the light on one side of it and away on the other.
float fold(float d, float reach, float s){ return s * sign(d) * exp(-abs(d)/reach); }
float crease(float d, float s){ return s*(exp(-pow((d-.7)/.9,2.)) - 1.25*exp(-pow((d+.8)/.9,2.))); }
float boxd(vec2 p, vec2 c, vec2 b){ vec2 q = abs(p-c)-b; return length(max(q,0.)) + min(max(q.x,q.y),0.); }
// what is left on the page by a cup
float cup(vec2 p, vec2 c, float r){
  vec2 q = p - c; float a = atan(q.y,q.x), d = length(q*vec2(1.,1.015)) - r - 1.6*sin(a*2.+c.x);
  float w = fbm(q/max(length(q),1.)*2.1 + c.x + d*.02);
  float rim = exp(-pow(d/2.1,2.)) + .5*exp(-pow((d+4.)/3.4,2.));
  return rim*smoothstep(.22,.62,w) + .05*smoothstep(2.,-8.,d);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, size.y*dpr - gl_FragCoord.y) / dpr;
  float cloud = fbm(p/170.) - .5;
  float mottled = fbm(p/22. + 40.) - .5;
  float tooth = vn(p*1.15) * .5 + vn(p*2.3+9.) * .5;
  float hair = fibres(p, 34., 15., .75) + .7*fibres(p+500., 21., 8., .6);
  float light = 1. + .045*cloud + .026*mottled + .026*(tooth-.5) + .05*hair;
  // folded in three to fit the envelope, and once across
  vec2 l = p - leaf.xy;
  float wob = (fbm(vec2(p.x/90., 3.))-.5)*2.;
  float f1 = l.y - leaf.w*.345 - wob, f2 = l.y - leaf.w*.672 + wob;
  float f3 = l.x - leaf.z*.5 - (fbm(vec2(p.y/90., 8.))-.5)*2.;
  float reach = (.13 + .06*fbm(p/60.))*leaf.w;
  light += fold(f1, reach, .062) - fold(f2, reach*1.1, .055) + crease(f1, .06) - crease(f2, .055);
  light += .5*(fold(f3, reach, -.045) + crease(f3, .05));
  // where the folds cross, the paper has been handled
  light += .05*(vn(p*.9)-.5)*(exp(-abs(f1)/7.)+exp(-abs(f2)/7.)+.5*exp(-abs(f3)/6.));
  vec3 c = vec3(.655, .790, .868) * light;           // linear light
  c += vec3(.012,.004,-.006) * (cloud*1.5);
  // the ruled sheet underneath, soft because it lies behind the page
  if (rule.y > 0.){
    float k = (p.y - rule.x)/rule.y; float n = floor(k+.5);
    float d = abs(k-n)*rule.y;
    float on = step(-.5,n)*step(n,rule.z-.5);
    float a = on * smoothstep(1.7,.2,d) * smoothstep(margin.x-34., margin.x+30., p.x) * smoothstep(margin.y+34., margin.y-30., p.x);
    c *= 1. - vec3(.105,.060,.030)*a*(.75+.5*vn(p/9.));
  }
  float r = rule.w, tea = max(cup(p, cups, r), cup(p, cups + r*vec2(1.72,.34), r*1.01));
  c *= exp(-vec3(.09,.20,.36)*tea);
  if (leaf.x > 0.){
    // the edge of the sheet, its shadow, and the kitchen table
    vec2 mid = leaf.xy + leaf.zw*.5, half_ = leaf.zw*.5;
    float d = boxd(p, mid, half_ - 1.) - 1.3*(fbm(p/70.)-.5);
    float lift = 1. + .9*smoothstep(.25,.0,min(abs(l.x),abs(l.x-leaf.z))/leaf.z)*smoothstep(.2,.0,min(abs(l.y),abs(l.y-leaf.w))/leaf.w);
    vec2 g = vec2(p.x + 14.*fbm(vec2(p.x/300., p.y/60.)), p.y + 22.*fbm(p/vec2(420.,120.)));
    float grain = fbm(g*vec2(.007,.21)), pore = vn(g*vec2(.03,1.3))*vn(g*vec2(.012,.4)), ring = fbm(g*vec2(.0018,.024)+7.);
    vec3 wood = mix(vec3(.070,.034,.020), vec3(.165,.083,.043), smoothstep(.25,.75,ring*.6+grain*.45));
    wood *= .75 + .5*grain - .75*smoothstep(.30,.75,pore);
    float sh = boxd(p - vec2(5.,8.)*lift, mid, half_ - 7.);
    wood *= 1. - .72*exp(-max(sh,0.)/(9.*lift));
    c *= 1. + .05*exp(-abs(d+1.2)/1.1);
    float in_ = clamp(.5 - d*dpr, 0., 1.);
    c = mix(wood, c, in_); tooth = mix(.4, tooth, in_); hair *= in_;
  }
  c = mix(c*12.92, 1.055*pow(max(c,0.), vec3(1./2.4))-.055, step(.0031308,c));
  o = vec4(c + (h1(p*3.1)-.5)/255., tooth*.6 + .4*clamp(.5+hair,0.,1.));
}`;

// One day goes by while the dots go. Morning light through a window with a branch in front of
// it, later lower, longer and warmer, then the blue that is left outside, and one lamp.
const DAY = `#version 300 es
precision highp float;
uniform vec2 size, res; uniform float hour; out vec4 o;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
float side(float x, float b, float s){ return smoothstep(-b-s, -b+s, x)*smoothstep(b+s, b-s, x); }
void main(){
  vec2 q = vec2(gl_FragCoord.x, res.y - gl_FragCoord.y)/res, p = q*size;
  float e = hour, M = mix(size.x, size.y, .5);
  vec2 g = (p - size*vec2(mix(.36,.98,e), mix(.44,.60,e)))/M;
  g.x += g.y*mix(.34,.95,e);
  float s = mix(.030,.055,e);
  float w = side(g.x, .37, s)*side(g.y, .43, s);
  w *= 1. - .80*exp(-pow(g.x/(.019+s*.25),2.));
  w *= 1. - .72*exp(-pow((abs(g.y)-.145)/(.015+s*.25),2.));
  float n = vn(g*vec2(6.,8.)+3.)*.55 + vn(g*vec2(13.,17.)+9.)*.30 + vn(g*31.)*.15;
  w *= 1. - .62*smoothstep(.44,.66,n)*smoothstep(-.35,.30,g.x-g.y*.8);
  vec3 sun = mix(vec3(.49,.345,.185), vec3(.56,.235,.05), smoothstep(.1,.8,e))*(1.-smoothstep(.72,1.,e));
  vec3 sky = mix(vec3(.82,.86,.915), vec3(.37,.44,.57), smoothstep(.0,.85,e));
  sky = mix(sky, vec3(.28,.34,.45), smoothstep(.72,1.,e));
  sky *= 1.06 - .20*length((q - vec2(.25,.1))*vec2(.9,1.));
  float far = length((p - size*vec2(.44,.40))*vec2(1.,1.12))/M;
  vec3 lamp = vec3(.66,.46,.20)*exp(-far*far*3.8)*smoothstep(.76,1.,e);
  o = vec4((sky + sun*w + lamp)/1.5, 1.);
}`;

const PEN_V = `#version 300 es
layout(location=0) in vec4 ab; layout(location=1) in vec4 sh; layout(location=2) in vec4 rs;
uniform vec2 view, at, k; uniform float shake, bold; uniform float seen;
flat out vec4 seg; flat out vec2 rad; out vec2 p; flat out float s; flat out float ld;
void main(){
  ld = rs.w;
  vec2 a = at + (ab.xy + sh.xy*shake)*k, b = at + (ab.zw + sh.zw*shake)*k;
  rad = max(rs.xy*abs(k.y)*bold, vec2(.42)); s = rs.z;
  float r = max(rad.x, rad.y) + 1.2;
  vec2 d = b - a; float l = length(d); d = l > 1e-4 ? d/l : vec2(1,0);
  vec2 n = vec2(-d.y, d.x);
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  p = mix(a - d*r, b + d*r, c.x) + n*r*(c.y*2.-1.);
  if (s > seen) p = vec2(-9999.);
  seg = vec4(a, b);
  gl_Position = vec4(p/view*2.-1., 0., 1.); gl_Position.y *= -1.;
}`;
const PEN_F = `#version 300 es
precision highp float;
flat in vec4 seg; flat in vec2 rad; in vec2 p; flat in float s; flat in float ld;
uniform float dens, seen; out vec4 o;
void main(){
  vec2 pa = p - seg.xy, ba = seg.zw - seg.xy;
  float t = clamp(dot(pa,ba)/max(dot(ba,ba),1e-4), 0., 1.);
  float d = length(pa - ba*t) - mix(rad.x, rad.y, t);
  float c = clamp(.5 - d, 0., 1.);
  float wet = exp(-max(seen - s, 0.)/260.);
  o = vec4(c*dens*ld*.8, c*wet*dens, 0., 1.);
}`;

const DOT_V = `#version 300 es
layout(location=0) in vec4 d; layout(location=1) in vec4 e;
uniform vec2 view; out vec2 q; flat out vec4 v; flat out float r;
void main(){
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1)*2.-1.;
  r = d.z; float R = r*1.5 + 2.; q = c*R; v = vec4(d.w, e.xyz);
  gl_Position = vec4((d.xy + q)/view*2.-1., 0., 1.); gl_Position.y *= -1.;
}`;
const DOT_F = `#version 300 es
precision highp float;
in vec2 q; flat in vec4 v; flat in float r; out vec4 o;
void main(){
  float a = atan(q.y,q.x), s = v.y*6.28;
  float R = r*(1. + .07*sin(a*2.+s) + .035*sin(a*3.+s*3.1));
  float d = length(q) - R;
  float fill = clamp(.5 - d, 0., 1.);
  fill *= .84 + .22*smoothstep(-r*.7, 0., d);          // a drop dries darker at its rim
  float ring = clamp(1. - abs(d + r*.12)/(r*.16+.5), 0., 1.);
  o = vec4(max(fill*v.x, ring*v.z), fill*v.x*v.w, 0., 1.);
}`;

const SHEET = `#version 300 es
precision highp float;
uniform sampler2D ink, paper, day; uniform vec2 px; uniform float dpr; out vec4 o;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void main(){
  vec2 uv = gl_FragCoord.xy*px;
  vec4 pa = texture(paper, uv);
  float n1 = pa.a, n2 = texture(paper, uv + 7.*px).a;
  vec2 w = (vec2(n1,n2)-.5)*.8*dpr*px;                // ink creeps along the fibres
  vec2 k = texture(ink, uv + w).rg;
  vec2 e = 1.1*dpr*px;
  vec2 soft = .25*(texture(ink, uv+w+vec2(e.x,0.)).rg + texture(ink, uv+w-vec2(e.x,0.)).rg
            + texture(ink, uv+w+vec2(0.,e.y)).rg + texture(ink, uv+w-vec2(0.,e.y)).rg);
  float d = max(k.r, soft.r*.4);
  float rim = clamp(k.r - soft.r, 0., .3)*smoothstep(1.2, 2., dpr); // the edge of a line dries darker
  d *= .97 + .34*(n1-.45) + .5*rim;
  d += .40*max(k.g, soft.g*.5);                       // and it is darkest while it is wet
  vec3 c = pa.rgb; c = mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045,c));
  c *= texture(day, uv).rgb*1.5;
  c *= exp(-vec3(6.6,4.7,2.6)*max(d,0.));
  c = mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308,c));
  o = vec4(c + (h1(gl_FragCoord.xy)-.5)/255., 1.);
}`;

export class Ink {
  constructor(canvas) {
    const gl = (this.gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" }));
    if (!gl) throw new Error("no webgl2");
    this.canvas = canvas;
    this.build();
  }

  build() {
    const gl = this.gl;
    const prog = (v, f) => {
      const p = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        gl.attachShader(p, s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
        throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join());
      const u = {};
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
        const name = gl.getActiveUniform(p, i).name;
        u[name] = gl.getUniformLocation(p, name);
      }
      return { p, u };
    };
    this.paper = prog(FULL, PAPER);
    this.pen = prog(PEN_V, PEN_F);
    this.dot = prog(DOT_V, DOT_F);
    this.day = prog(FULL, DAY);
    this.sheet = prog(FULL, SHEET);
    this.empty = gl.createVertexArray();
    this.cache = new Map();
    this.dotVao = gl.createVertexArray();
    this.dotBuf = gl.createBuffer();
    gl.bindVertexArray(this.dotVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf);
    for (let i = 0; i < 2; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    this.inkTex = this.paperTex = this.dayTex = null;
  }

  size(w, h, dpr, rule, margin, leaf, cups) {
    const gl = this.gl;
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    const W = (this.canvas.width = Math.round(w * dpr)), H = (this.canvas.height = Math.round(h * dpr));
    const target = (old, filter, W, H) => {
      if (old) {
        gl.deleteTexture(old.tex);
        gl.deleteFramebuffer(old.fb);
      }
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
        gl.texParameteri(gl.TEXTURE_2D, k, v);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fb };
    };
    this.dw = 200;
    this.dh = Math.max(60, Math.round((200 * h) / w));
    this.dayTex = target(this.dayTex, gl.LINEAR, this.dw, this.dh);
    this.lit = -1;
    this.inkTex = target(this.inkTex, gl.LINEAR, W, H);
    this.paperTex = target(this.paperTex, gl.LINEAR, W, H);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.useProgram(this.paper.p);
    gl.uniform2f(this.paper.u.size, w, h);
    gl.uniform1f(this.paper.u.dpr, dpr);
    gl.uniform4f(this.paper.u.rule, rule[0], rule[1], rule[2], cups[2]);
    gl.uniform4f(this.paper.u.leaf, ...leaf);
    gl.uniform2f(this.paper.u.cups, cups[0], cups[1]);
    gl.uniform2f(this.paper.u.margin, margin[0], margin[1]);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  geometry(g) {
    let c = this.cache.get(g);
    if (!c) {
      const gl = this.gl;
      if (this.cache.size > 900) {
        // forget the words nobody has written for the longest time
        let n = 300;
        for (const [k, v] of this.cache) {
          if (n-- <= 0) break;
          gl.deleteVertexArray(v.vao);
          gl.deleteBuffer(v.buf);
          this.cache.delete(k);
        }
      }
      c = { vao: gl.createVertexArray(), buf: gl.createBuffer() };
      gl.bindVertexArray(c.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, c.buf);
      gl.bufferData(gl.ARRAY_BUFFER, g.seg, gl.STATIC_DRAW);
      [[4, 0], [4, 16], [4, 32]].forEach(([n, off], i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, n, gl.FLOAT, false, PIECE * 4, off);
        gl.vertexAttribDivisor(i, 1);
      });
    } else this.cache.delete(g);
    this.cache.set(g, c);
    return c;
  }

  // words: {g, x, y, k, squeeze, shake, dens, seen, bold}; dots: Float32Array of 8 each
  draw(words, dots, count, hour) {
    const gl = this.gl, d = this.dpr;
    const W = this.canvas.width, H = this.canvas.height;
    if (hour !== this.lit) {
      this.lit = hour;
      gl.disable(gl.BLEND);
      gl.viewport(0, 0, this.dw, this.dh);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.dayTex.fb);
      gl.useProgram(this.day.p);
      gl.uniform2f(this.day.u.size, this.w, this.h);
      gl.uniform2f(this.day.u.res, this.dw, this.dh);
      gl.uniform1f(this.day.u.hour, hour);
      gl.bindVertexArray(this.empty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.viewport(0, 0, W, H);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.inkTex.fb);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendEquation(gl.MAX);
    gl.blendFunc(gl.ONE, gl.ONE);
    let { p, u } = this.pen;
    gl.useProgram(p);
    gl.uniform2f(u.view, W, H);
    for (const w of words) {
      if (w.dens < 0.004) continue;
      const c = this.geometry(w.g);
      gl.bindVertexArray(c.vao);
      gl.uniform2f(u.at, w.x * d, w.y * d);
      gl.uniform2f(u.k, w.k * w.squeeze * d, -w.k * d);
      gl.uniform1f(u.shake, w.shake);
      gl.uniform1f(u.dens, w.dens);
      gl.uniform1f(u.seen, w.seen);
      gl.uniform1f(u.bold, w.bold);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, w.g.n);
    }
    ({ p, u } = this.dot);
    gl.useProgram(p);
    gl.uniform2f(u.view, W, H);
    gl.bindVertexArray(this.dotVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf);
    if (!this.scaled || this.scaled.length !== dots.length) this.scaled = new Float32Array(dots.length);
    this.scaled.set(dots);
    for (let i = 0; i < count; i++) for (let q = 0; q < 3; q++) this.scaled[i * 8 + q] *= d;
    gl.bufferData(gl.ARRAY_BUFFER, this.scaled, gl.DYNAMIC_DRAW);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);

    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    ({ p, u } = this.sheet);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.inkTex.tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.paperTex.tex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.dayTex.tex);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.ink, 0);
    gl.uniform1i(u.paper, 1);
    gl.uniform1i(u.day, 2);
    gl.uniform2f(u.px, 1 / W, 1 / H);
    gl.uniform1f(u.dpr, d);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

// The colour of the paper away from the window, as CSS: the same sum as in DAY.
export function shade(e) {
  const t = e * e * (3 - 2 * e), f = (a) => Math.round(255 * (1.055 * Math.pow(a, 1 / 2.4) - 0.055));
  const [r, g, b] = [[0.655, 0.82, 0.4], [0.79, 0.86, 0.46], [0.868, 0.915, 0.56]].map(([p, day, dusk]) => f(p * (day + (dusk - day) * t) * 0.99));
  return `rgb(${r}, ${g}, ${b})`;
}

// The path of a word for a 2D canvas; also used for the button.
export function wordPath(g, x, y, k, squeeze = 1, shake = 0, seen = Infinity, bold = 1) {
  const p = new Path2D(), s = g.seg;
  for (let i = 0; i < g.n; i++) {
    const o = i * PIECE;
    if (s[o + 10] > seen) break;
    const x0 = x + (s[o] + s[o + 4] * shake) * k * squeeze, y0 = y - (s[o + 1] + s[o + 5] * shake) * k;
    const x1 = x + (s[o + 2] + s[o + 6] * shake) * k * squeeze, y1 = y - (s[o + 3] + s[o + 7] * shake) * k;
    const a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, r0 = s[o + 8] * k * bold, r1 = s[o + 9] * k * bold;
    p.moveTo(x0 + r0 * Math.cos(a), y0 + r0 * Math.sin(a));
    p.arc(x0, y0, r0, a, a + Math.PI);
    p.lineTo(x1 - r1 * Math.cos(a), y1 - r1 * Math.sin(a));
    p.arc(x1, y1, r1, a + Math.PI, a + 2 * Math.PI);
    p.closePath();
  }
  return p;
}

export class Flat {
  constructor(canvas) {
    this.canvas = canvas;
    this.c = canvas.getContext("2d");
  }
  size(w, h, dpr, rule, margin, leaf) {
    Object.assign(this, { w, h, dpr, rule, margin, leaf });
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }
  draw(words, dots, count, hour) {
    const { c, w, h, dpr, rule, margin, leaf } = this;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = "#4a3426";
    c.fillRect(0, 0, w, h);
    c.fillStyle = shade(hour);
    c.fillRect(...leaf);
    c.fillStyle = "rgb(60 100 140 / .13)";
    for (let i = 0; i < rule[2]; i++) c.fillRect(margin[0], rule[0] + i * rule[1], margin[1] - margin[0], 1);
    c.fillStyle = "#14233f";
    for (const q of words) {
      if (q.dens < 0.01) continue;
      c.globalAlpha = Math.min(1, q.dens);
      c.fill(wordPath(q.g, q.x, q.y, q.k, q.squeeze, q.shake, q.seen, q.bold));
    }
    for (let i = 0; i < count; i++) {
      const o = i * 8;
      c.globalAlpha = Math.min(1, Math.max(dots[o + 3], dots[o + 5] * 0.6));
      c.beginPath();
      c.arc(dots[o], dots[o + 1], dots[o + 2], 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }
}
