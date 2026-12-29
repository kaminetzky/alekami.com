// Draws the scene with WebGL2, in linear light. The country is painted once and then only laid under the camera, which is exact because
// the ground is flat. On top of it, in every picture: the light of the lamps on the ground, the lamps, the solid things, a fine glow.
// All pictures in memory have their first row at the top.
import { K, random } from "./airport.js";
import { pose, project, ground } from "./view.js";
import { LAND, GUIDE, POOL, strip } from "./land.js";
import { SOLID, airliner, terminal } from "./craft.js";

const WHOLE = `out vec2 uv; void main(){ uv = vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position = vec4(uv*2.-1.,0.,1.); }`;
// What the lamps give at a place: a click runs over the field from where it was made.
const POWER = `uniform vec3 power[24]; uniform vec3 wave; vec3 shine(vec2 p){ float d = min(length(p-wave.xy)*wave.z,1.)*22.999; int i = int(d); return mix(power[i],power[i+1],fract(d)); }`;

// cam: focal length, height, straight ahead, horizon. eye: place, sine and cosine of the turn. rest: height and horizon when the land was painted.
const VIEW = `
in vec2 uv; uniform vec4 win, cam, eye, rect, beam[2], ray[2]; uniform vec3 rest, open, bank; uniform float time; uniform sampler2D land, light, fog; out vec4 o; ${POWER}
vec4 pick(vec2 r){ return textureLod(land,(r-rect.xy)/rect.zw,0.); }
void main(){
  vec2 p = gl_FragCoord.xy*win.x+win.yz; float mist = 0., d = p.y-cam.w, t = smoothstep(rest.z*.78,rest.z,d); vec3 c = vec3(0.);
  if(t<1.){ float x = (p.x-cam.z)/cam.x, b = eye.w-x*eye.z; vec4 q = pick(vec2(cam.z+cam.x*(x*eye.w+eye.z)/b,rest.y+d/b)); c = q.rgb*mix(open.y,open.x,smoothstep(-6.,rest.z*.8,d)); }
  if(t>0.){
    float v = cam.x*cam.y/d, u = (p.x-cam.z)*v/cam.x; vec2 g = eye.xy+vec2(u*eye.w+v*eye.z,v*eye.w-u*eye.z), r = vec2(cam.z+cam.x*g.x/g.y,rest.y+cam.x*rest.x/g.y); vec4 q = pick(r); vec3 s = q.rgb*open.x;
    s += textureLod(light,(r-rect.xy)/rect.zw,0.).rgb*shine(g)*q.a*vec3(1.,.80,.36);
    // Under each airplane the ground sees less of the sky: a shadow that is wide and faint while it is high and meets the wheels when it lands.
    // Then the landing light, where it falls on the fields and on the runway.
    for(int i=0;i<2;i++){ float m0 = ray[i].w; if(m0<=0.) continue; vec2 e = g-beam[i].xy; float a = dot(e,ray[i].xy), k = dot(e,vec2(-ray[i].y,ray[i].x)), up = max(0.,beam[i].z-3.4*m0), b = 1.5+up*.8;
      if(up<60.){ vec2 q = vec2(abs(k),a)/m0; b /= m0; float body = smoothstep(2.2+b,2.2-b,q.x)*smoothstep(18.+b,18.-b,abs(q.y+1.)), wing = smoothstep(17.+b,17.-b,q.x)*smoothstep(4.+b,4.-b,abs(q.y-1.+q.x*.35)); s *= 1.-.62*max(body,wing)/(1.+up*up/260.); }
      if(a<4.||ray[i].z<=0.) continue; float l = beam[i].z/a-beam[i].w, m = k/a; s += (dot(q.rgb,vec3(.35,.5,.15))*vec3(5.8,4.7,1.9)+q.a*vec3(.32,.24,.12))*ray[i].z*exp(-m*m/.0115-l*l/(l>0.?.0036:.0014))*2.2*pow(90./a,.55); }
    // Thin mist on the meadows behind the airport. It drifts with the evening wind and takes on the light of the lamps.
    vec2 b = g/bank.y; float n = texture(fog,b/vec2(7.,17.)+vec2(time*.00042,time*.00010)).r*.66+texture(fog,b/vec2(2.7,6.3)+vec2(time*.0011,.4)).r*.34, far = (g.y-bank.x)/bank.y, warm = exp(-pow((r.x-bank.z)/cam.x*2.4,2.));
    mist = smoothstep(.42,.70,n)*smoothstep(-1.2,1.6,far)*smoothstep(12.,5.,far); s = mix(s,mix(vec3(.105,.095,.30),mix(vec3(.27,.165,.36),vec3(.50,.215,.27),warm),smoothstep(0.,6.5,far))*open.x,mist*.52);
    c = mix(c,s,t); }
  o = vec4(c,mist);
}`;

// a: place and strength. b: the way it faces, what is left from the side, a random number. f, r: colour from the front and from behind;
// the fourth numbers are its kind and its size. soft: 0 for the lamp itself, else how wide the first ring of its glow is.
const LAMP = [`layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 f; layout(location=3) in vec4 r;
uniform vec4 cam, eye, win, frame, tap; uniform vec3 size, run; uniform float time, still, soft, eyes; ${POWER} flat out vec3 c; flat out vec2 s;
void main(){
  int k = int(f.w*255.+.5); vec2 e = a.xy-eye.xy; float v = dot(e,eye.zw), u = e.x*eye.w-e.y*eye.z, i = a.w, turn = b.w*99., g = r.w*2., q = min(1.15,size.y/v);
  vec2 at = vec2(cam.z+cam.x*u/v,cam.w+cam.x*(cam.y-a.z)/v); gl_Position = vec4((at-frame.xy)/frame.zw*2.-1.,0.,1.);
  float n = dot(b.xy,normalize(-e+vec2(1e-6))); vec3 col = mix(r.rgb,f.rgb,smoothstep(-.12,.12,n)), on = shine(a.xy); float far = exp(-max(0.,v-size.y)/16000.), w = .56*g;
  if(k==${K.edge}||k==${K.end}||k==${K.approach}){ float shake = 1.+still*.035*sin(time*3.+turn); w = .66*g*(.34+.66*q); i *= 12.2*pow(min(1.3,size.y/v),size.z)*shake; if(k==${K.edge}) col *= on; else { i *= on.r*.72; w *= .82; if(k==${K.approach}){ i *= .62; w *= .9; } } }
  else if(k==${K.taxi}){ w = .52*g; i *= 8.5*sqrt(on.r); }
  // the flashers run to the threshold in a quarter of a second, twice a second, and once for every click
  else if(k==${K.flasher}){ float z = fract(run.x*2.-b.w*.55)*.5, y = tap.z-b.w*.27; i *= still*(run.y*exp(-z/.05)+(y>0.?exp(-y/.06):0.))*20.; w = .82; }
  else if(k==${K.reil}){ float y = tap.z-min(1.,length(a.xy-tap.xy)*wave.z)*.55; i *= tap.w*(y>0.?min(1.,y/.02)*exp(-y/.075):0.)*30.*q; w = .8; }
  else if(k==${K.star}){ i = (i>0.?i*(1.4+.8*eyes):-i*eyes*2.2)*(1.+still*.20*sin(time*(2.+4.*b.w)+turn)); far = 1.; }
  else if(k==${K.near}) far = 1.;
  else i *= 2.*(1.+still*.20*sin(time*(3.+5.*b.w)+turn))*(1.+.5*eyes);
  float own = w*pow(size.x,.75); w = max(.52,own); float m = i*pow(own/w,1.2)*mix(b.z,1.,abs(n))*far*sqrt(size.x), z = win.x;
  if(soft>0.){ float full = sqrt(w*w+soft*soft); m *= w*w/(full*full); w = full*.5; }
  c = col*m; float most = max(c.r,max(c.g,c.b)), reach = w*sqrt(2.*log(max(most,.002)/.0012)); s = vec2(2.*ceil(reach)+1.,.5/(w*w)); gl_PointSize = s.x;
  if(v<50.||most<.002) gl_Position = vec4(2.,2.,2.,1.);
}`, `flat in vec3 c; flat in vec2 s; out vec4 o; void main(){ vec2 d = (gl_PointCoord-.5)*s.x; o = vec4(c*exp(-dot(d,d)*s.y),0.); }`];

const STAMP = [`uniform vec4 put, frame; uniform vec2 part; out vec2 uv; void main(){ vec2 c = vec2(gl_VertexID&1,gl_VertexID>>1); uv = c*part; gl_Position = vec4((put.xy+put.zw*c-frame.xy)/frame.zw*2.-1.,0.,1.); }`,
  `in vec2 uv; uniform sampler2D tex; uniform float alpha; out vec4 o; void main(){ vec4 c = texture(tex,uv); o = vec4(c.rgb*c.rgb,c.a)*alpha; }`];
const COPY = `in vec2 uv; uniform sampler2D tex; out vec4 o; void main(){ o = texture(tex,uv); }`;
const DOWN = `in vec2 uv; uniform sampler2D tex; uniform vec2 px; out vec4 o; void main(){ vec3 c = vec3(0.); for(int i=0;i<4;i++) c += texture(tex,uv+px*(vec2(i&1,i>>1)*2.-1.)).rgb; o = vec4(c*.25,1.); }`;
const UP = `in vec2 uv; uniform sampler2D tex; uniform vec2 px; uniform float k; out vec4 o; vec3 g(float x, float y){ return texture(tex,uv+vec2(x,y)*px).rgb; }
void main(){ o = vec4((g(0.,0.)*.25+(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.))*.125+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.0625)*k,1.); }`;
// The tone curve leaves everything alone up to the middle and then bends. The colour of a lamp stays, only its hottest middle turns white.
const LAST = `in vec2 uv; uniform sampler2D tex, glow; uniform float ring; out vec4 o;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 p = vec2(uv.x,1.-uv.y); vec4 a = texture(tex,p); vec3 c = a.rgb+texture(glow,p).rgb*(ring+2.6*a.a); float m = max(max(c.r,c.g),max(c.b,1e-5)), t = m<.5?m:1.-.5*exp(-(m-.5)*2.);
  c *= t/m; c = mix(c,vec3(t),.40*(1.-exp(-max(0.,m-.8)/2.2))); c = mix(c*12.92,1.055*pow(max(c,.0031308),vec3(1./2.4))-.055,step(.0031308,c));
  o = vec4(c+(hash(gl_FragCoord.xy)+hash(gl_FragCoord.xy+71.)-1.)/255.,1.); }`;

const SAMPLES = 12, HALTON = Array.from({ length: SAMPLES }, (_, i) => [2, 3].map(b => { let f = 1, r = 0, n = i + 1; while (n) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r - .5; }));
export const REACH = { turn: 6.5 * Math.PI / 180, tip: .22, drift: .5 * Math.PI / 180 };             // how far a visitor can look round

export function painter(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
  const parallel = gl.getExtension("KHR_parallel_shader_compile");

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;" + text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); let at = null;
    const use = values => {
      if (!at) {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(p));
        at = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const u = gl.getActiveUniform(p, i); at[u.name.replace("[0]", "")] = [gl.getUniformLocation(p, u.name), u.type]; }
      }
      gl.useProgram(p);
      for (const k in values) if (at[k]) { const [l, t] = at[k], v = values[k]; t === gl.FLOAT ? typeof v === "number" ? gl.uniform1f(l, v) : gl.uniform1fv(l, v) : t === gl.FLOAT_VEC2 ? gl.uniform2fv(l, v) : t === gl.FLOAT_VEC3 ? gl.uniform3fv(l, v) : t === gl.FLOAT_VEC4 ? gl.uniform4fv(l, v) : gl.uniform1i(l, v); }
    };
    use.ready = () => !parallel || gl.getProgramParameter(p, 0x91B1); return use;
  }
  const P = { rough: program(WHOLE, "\n#define ROUGH\n" + LAND), guide: program(...GUIDE), pool: program(...POOL), view: program(WHOLE, VIEW), lamp: program(...LAMP), solid: program(...SOLID), stamp: program(...STAMP), copy: program(WHOLE, COPY), down: program(WHOLE, DOWN), up: program(WHOLE, UP), last: program(WHOLE, LAST) };
  let fine = null;                                                                   // the program with the trees takes longest to translate: asked for after the first picture

  // A buffer with its layout: [size, type, normalized, offset] for every attribute. corners: every entry is drawn as a square of its own.
  const square = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, square); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  function mesh(stride, attributes, corners) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); let i = 0;
    if (corners) { gl.bindBuffer(gl.ARRAY_BUFFER, square); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(i++, 2, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const [n, type, norm, off] of attributes) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, off); if (corners) gl.vertexAttribDivisor(i, 1); i++; }
    return { n: 0, set(data, use) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); this.n = data.byteLength / stride; return this; }, draw(mode) { if (!this.n) return; gl.bindVertexArray(vao); corners ? gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n) : gl.drawArrays(mode, 0, this.n); } };
  }
  const F = gl.FLOAT, B = gl.UNSIGNED_BYTE, S = gl.BYTE, empty = gl.createVertexArray(), whole = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const LAMPS = [[4, F, false, 0], [4, S, true, 16], [4, B, true, 20], [4, B, true, 24]], fixed = mesh(28, LAMPS), moving = mesh(28, LAMPS), BODY = [[3, F, false, 0], [3, F, false, 12], [4, F, false, 24]], jet = mesh(40, BODY).set(airliner()), house = mesh(40, BODY);
  const river = mesh(16, [[4, F, false, 0]], true), roads = mesh(16, [[4, F, false, 0]], true), pools = mesh(32, [[4, F, false, 0], [4, F, false, 16]], true);
  const pack = list => {
    const buf = new ArrayBuffer(list.length * 28), f = new Float32Array(buf), s = new Int8Array(buf), u = new Uint8Array(buf);
    list.forEach((l, i) => { const o = i * 28; f.set([l.x, l.y, l.z, l.i], o / 4); s.set([l.ax * 127, l.ay * 127, l.o * 127, l.r * 127], o + 16); u.set([l.f[0] * 255, l.f[1] * 255, l.f[2] * 255, l.k, l.b[0] * 255, l.b[1] * 255, l.b[2] * 255, l.g * 127.5].map(Math.round), o + 20); });
    return buf;
  };

  function target(w, h, inner = gl.RGBA16F) {
    const tex = gl.createTexture(), fbo = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, inner, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); } };
  }
  const into = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); };
  const show = (t, unit = 0) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); };
  const lut = target(512, 2); gl.bindTexture(gl.TEXTURE_2D, lut.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 512, 2, gl.RGBA, gl.FLOAT, strip());
  // Smooth noise that repeats, for the mist.
  const fog = (() => { const N = 256, r = random(91), out = new Uint8Array(N * N), grids = [4, 8, 16, 32].map(n => [n, Float32Array.from({ length: n * n }, r)]); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = 0, a = .52; for (const [n, g] of grids) { const X = x * n / N, Y = y * n / N, i = X | 0, j = Y | 0, u = X - i, w = Y - j, p = u * u * (3 - 2 * u), q = w * w * (3 - 2 * w), at = (a, b) => g[b % n * n + a % n]; v += a * ((at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q); a *= .5; } out[y * N + x] = v * 255; }
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, out); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return { tex }; })();
  // Solid things are drawn here first, four samples in every point, two points for every point of the window.
  const FINE = [1152, 448], solids = target(...FINE, gl.RGBA8), many = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, many);
  for (const [format, spot] of [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT16, gl.DEPTH_ATTACHMENT]]) { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, 4, format, ...FINE); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, spot, gl.RENDERBUFFER, r); }

  let sizes = "", main, glow = [], scene, dpr = 1, land, light, port, todo = 0, baked = "", painted = null;

  // The part of the country that can come into view, in pixels of the drawing.
  function extent(sc) {
    const c = { ...sc.cam }, e = [sc.x, sc.y, sc.x + sc.w, sc.y + sc.h], g = [], q = [], seen = (X, Y) => { if (Y > c.hy + 30) { ground(c, X, Y, g); if (g[1] < 60) return; q[0] = c.cx + c.f * g[0] / g[1]; q[1] = c.hy0 + c.f * c.h0 / g[1]; } else { const x = (X - c.cx) / c.f, b = c.k - x * c.s; q[0] = c.cx + c.f * (x * c.k + c.s) / b; q[1] = c.hy0 + (Y - c.hy) / b; } e[0] = Math.min(e[0], q[0]); e[1] = Math.min(e[1], q[1]); e[2] = Math.max(e[2], q[0]); e[3] = Math.max(e[3], q[1]); };
    for (const [t, tip, far] of [[0, 0, 1], [-1, -1, 0], [-1, 1, 0], [1, -1, 0], [1, 1, 0], [-1, 0, 0], [1, 0, 0]]) { pose(c, t * (REACH.turn + REACH.drift), tip * REACH.tip, far * sc.F.h * .26, far * sc.F.h * .11); for (let i = 0; i <= 6; i++) for (const Y of [sc.y, c.hy + 40, sc.y + sc.h]) seen(sc.x + sc.w * i / 6, Y); }
    return [e[0] - 2, e[1] - 2, Math.min(e[2] - e[0], sc.w * 1.6) + 4, Math.min(e[3] - e[1], sc.h * 1.4) + 4];
  }
  const flat = a => new Float32Array(a.flat());
  let look = null;
  // One sample of the country for a part of the picture.
  function sample(use, t, n, share, part = [0, 0, t.w, t.h]) {
    into(t); gl.enable(gl.SCISSOR_TEST); gl.scissor(...part);
    if (share < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, share); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } else gl.disable(gl.BLEND);
    show(guide, 0); show(lut, 1); use({ ...look, guide: 0, lut: 1, res: [t.w, t.h], jitter: HALTON[n] }); whole(); gl.disable(gl.SCISSOR_TEST);
  }
  let guide = null;
  function paint(sc, ratio) {
    const s = sc, D = s.F, m = D.high / D.h, e = extent(s), wide = Math.min(4096, Math.round(e[2] * ratio)), high = Math.min(4096, Math.round(e[3] * ratio)), to = (a, b) => [a[0] * m, a[1] * m, b[0] * m, b[1] * m], segs = l => l.slice(1).map((b, i) => to(l[i], b));
    for (const t of [land, light, guide]) t?.free();
    land = target(wide, high); light = target(wide >> 1, high >> 1); guide = target(Math.round(e[2]), Math.round(e[3])); land.rect = e; land.kind = s.kind;
    const lens = [D.f, D.high, D.cx, D.hy];
    river.set(flat(segs(s.river))); roads.set(flat(s.roads.flatMap(segs))); into(guide); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.blendEquation(gl.MAX);
    P.guide({ lens, rect: e }); gl.colorMask(true, false, false, false); river.draw(); gl.colorMask(false, true, false, false); roads.draw(); gl.colorMask(true, true, true, true); gl.blendEquation(gl.FUNC_ADD);
    // the light of the lamps on the ground, in metres
    pools.set(flat(s.pools.map(([x, y, i, c]) => [x, y, i, 0, ...c, 1]))); into(light); gl.clear(gl.COLOR_BUFFER_BIT); P.pool({ lens: [D.f, D.h, D.cx, D.hy], rect: e, size: [D.pool * 4.6, s.ref], r: D.pool }); pools.draw();
    const R = s.plan.strokes, taxi = s.plan.taxi.flatMap(p => p.slice(1).map((b, i) => [...p[i], ...b])); while (taxi.length < 30) taxi.push([0, 0, 1, 1]);
    // Runway numbers: the heading in tens of degrees. The airplane lands on the 27.
    const turn = r => Math.atan2(r.tx, r.ty), main = turn(R.find(r => r.c === "T" && !r.flat)), number = r => Math.round(27 + (turn(r) - main) * 18 / Math.PI);
    const L = D.clouds, a = s.apron; while (L.length < 6) L.push([9, 0, .1, .01, 0]);
    look = { lens, pic: [D.W, D.H, s.kind === "wide" ? 1 : s.kind === "side" ? .433 : .75, 1 / m], rect: e, look: [.42, 1700, 2300, D.air], peak: [...D.peak, 0], moon: [...D.moon, 0], apron: [a.x, a.y, a.w, a.d], ridges: D.ridges, glow: D.glow, veil: [D.mist, D.fog], tall: s.kind === "tall" ? 1 : 0, taxiwide: D.taxi * .8, row: D.row,
      A: flat(R.map(r => { const o = r.flat ? r.o : 0; return [r.x0 + r.tx * o, r.y0 + r.ty * o, r.tx, r.ty]; })), B: flat(R.map(r => [r.l - (r.flat ? r.o + r.z : 0), r.w, r.flat ? 1 : 0, r.p % 2 + 2 * (r.q % 2) + 4 * (r.flat || r.p % 2 ? 0 : number(r))])), taxi: flat(taxi.slice(0, 30)), clouds: flat(L.map(c => c.slice(0, 4))), seeds: new Float32Array(L.map(c => c[4])), port: flat(s.port.map(p => [p[0] * m, p[1] * m])), yard: flat([0, 1, 2, 3, 4, 5, 6].map(i => s.always[i] || [0, -9e3, 0, 1])) };
    // First a small picture of all of it, at once and without the trees. The fine one follows in pieces and slowly takes its place.
    const f = Math.min(1, Math.sqrt(2e6 / (wide * high))), small = target(Math.round(wide * f), Math.round(high * f)); for (let i = 0; i < 3; i++) sample(P.rough, small, i, 1 / (i + 1)); into(land); gl.disable(gl.BLEND); show(small); P.copy({ tex: 0 }); whole(); small.free();
    todo = 0; baked = s.kind + "," + s.w.toFixed(0) + "," + s.h.toFixed(0) + "," + ratio.toFixed(2);
  }
  // Goes on with the country for a while. pieces: how many. Returns whether there is more to do.
  const TILES = 16;
  function more(pieces) {
    fine ||= program(WHOLE, LAND); if (!fine.ready()) return true;
    for (; pieces > 0 && todo < TILES * SAMPLES; pieces--, todo++) { const n = Math.floor(todo / TILES), i = todo % TILES * 7 % TILES, x = i % 4, y = i >> 2, a = v => Math.round(land.w * v / 4), b = v => Math.round(land.h * v / 4); sample(fine, land, n, n < 3 ? .4 + .05 * n : 1 / (n - 1), [a(x), b(y), a(x + 1) - a(x), b(y + 1) - b(y)]); }
    return todo < TILES * SAMPLES;
  }

  // An object with its middle at p, drawn finely and laid into the picture. box: what it covers there.
  function solid(box, list, frame, view, alpha, haze) {
    const k = Math.min(2, FINE[0] / (box[2] * dpr), FINE[1] / (box[3] * dpr)) * dpr, w = Math.max(2, Math.min(FINE[0], Math.ceil(box[2] * k))), h = Math.max(2, Math.min(FINE[1], Math.ceil(box[3] * k)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, many); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    for (const [m, at] of list) { P.solid({ ...view, crop: box, model: [at.x, at.y, at.z, at.size], turn: [at.turn || 0, at.pitch || 0, at.bank || 0], haze, fill: at.fill || 0 }); m.draw(gl.TRIANGLES); }
    gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, solids.fbo); const W = Math.min(FINE[0], w + 4), H = Math.min(FINE[1], h + 4); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);     // with a clean margin, or the edge would show what stood here before
    show(solids); P.stamp({ tex: 0, put: box, frame, part: [w / FINE[0], h / FINE[1]], alpha }); gl.bindVertexArray(empty); gl.enable(gl.BLEND);
    // Into the picture, where it also takes away the mist, and black into the glow: a lamp behind it does not shine through.
    into(main); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    into(glow[0]); gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  return {
    get beacon() { return port.beacon; },
    // A new window. While somebody drags its edge (hurry), the country that is there already will do.
    set(sc, ratio, hurry) {
      const last = scene?.kind; scene = sc; const cw = Math.max(2, Math.round(sc.W * ratio)), ch = Math.max(2, Math.round(sc.H * ratio)); dpr = ratio * sc.s;
      if (sizes !== cw + "x" + ch) {
        sizes = cw + "x" + ch; canvas.width = cw; canvas.height = ch; main?.free(); glow.forEach(t => t.free()); main = target(cw, ch); glow = [];
        for (let i = 0, a = cw, b = ch; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); glow.push(target(a, b)); }
      }
      if (last !== sc.kind) { fixed.set(pack(sc.lamps)); port = terminal(sc.apron); house.set(port.mesh); }
      // The land never gets more points than about six million, however large the window is.
      const e = extent(sc), fineness = Math.min(dpr, Math.sqrt(6e6 / (e[2] * e[3])));
      if (land?.kind !== sc.kind || !hurry && baked !== sc.kind + "," + sc.w.toFixed(0) + "," + sc.h.toFixed(0) + "," + fineness.toFixed(2)) paint(sc, fineness);
    },
    more,
    // s: what the regulators give, the time, whether anything moves, the last click, the airplanes, how far the eye has opened
    draw(s) {
      const c = scene.cam, D = scene.F, frame = [scene.x, scene.y, scene.w, scene.h], win = [1 / dpr, scene.x, scene.y, 0], view = { cam: [c.f, c.h, c.cx, c.hy], eye: [c.x, c.y, c.s, c.k] }, power = { power: s.power, wave: [s.from[0], s.from[1], 1 / scene.reach] }, foot = 34 * look.pic[2];
      const beam = new Float32Array(8), ray = new Float32Array(8); s.planes.slice(0, 2).forEach((p, i) => { beam.set([p.x, p.y, p.z, .095], i * 4); ray.set([-Math.sin(p.turn), Math.cos(p.turn), p.on * p.lamp, p.far > .5 ? p.size : 0], i * 4); });
      into(main); gl.disable(gl.BLEND); show(land); show(light, 1); show(fog, 2); P.view({ fog: 2, time: s.time, bank: [scene.top, c.h0 * 1.15, D.glow[0] * D.W], ...view, ...power, win, rect: land.rect, land: 0, light: 1, rest: [c.h0, c.hy0, foot], open: [1 + .55 * s.eyes, 1 + .30 * s.eyes, 0], beam, ray }); whole();
      moving.set(pack(s.lamps), gl.DYNAMIC_DRAW); const lamp = { ...view, ...power, win, frame, size: [dpr, scene.ref, D.fade], time: s.time, still: s.still, tap: s.tap, run: s.run, eyes: s.eyes };
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); P.lamp({ ...lamp, soft: 0 }); fixed.draw(gl.POINTS);
      // The glow comes from the lamps alone. Its first ring is drawn as wider, weaker lamps in a picture of half the size.
      const soft = Math.max(2, 1.9 * dpr); into(glow[0]); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); P.lamp({ ...lamp, soft }); fixed.draw(gl.POINTS);
      // the buildings and the airplanes at the gates
      const a = scene.apron, front = a.y - a.d / 2 - 23 * a.k, p = project(c, a.x, front), k = c.f / p[2], top = project(c, a.x, front + 19 * a.k, 47 * a.k)[1]; solid([p[0] - a.w * .60 * k, top, a.w * 1.16 * k, p[1] - top], [[house, { x: 0, y: 0, z: 0, size: 1 }], ...port.parked.map(q => [jet, { ...q, fill: .85 }])], frame, view, 1, [0, 0, 0, 0]);
      for (const q of s.planes) { const v = project(c, q.x, q.y, q.z), k = c.f / v[2] * q.size, t = Math.min(.8, Math.max(0, 1 - Math.exp(-(v[2] - 2500) / 11000))); if (q.far > 0) solid([v[0] - 21 * k, v[1] - 15 * k, 42 * k, 30 * k], [[jet, q]], frame, view, q.far, [.20, .085, .13, t]); }
      gl.blendFunc(gl.ONE, gl.ONE); into(main); P.lamp({ ...lamp, soft: 0 }); moving.draw(gl.POINTS); into(glow[0]); P.lamp({ ...lamp, soft }); moving.draw(gl.POINTS);
      gl.disable(gl.BLEND); for (let i = 1; i < glow.length; i++) { into(glow[i]); show(glow[i - 1]); P.down({ tex: 0, px: [1 / glow[i - 1].w, 1 / glow[i - 1].h] }); whole(); }
      const share = i => { const r = 1.25 * 2 ** (i + 1) / dpr; return i ? Math.max(.24 * (Math.max(r, 2) / 2) ** -1, .018) : .36; }; gl.enable(gl.BLEND);
      for (let i = glow.length - 1; i > 0; i--) { into(glow[i - 1]); show(glow[i]); gl.blendFunc(gl.ONE, gl.CONSTANT_ALPHA); gl.blendColor(0, 0, 0, share(i - 1)); P.up({ tex: 0, px: [1 / glow[i].w, 1 / glow[i].h], k: i === glow.length - 1 ? share(i) : 1 }); whole(); }
      gl.disable(gl.BLEND); into(null); show(main); show(glow[0], 1); P.last({ tex: 0, glow: 1, ring: 1 }); whole();
    },
  };
}
