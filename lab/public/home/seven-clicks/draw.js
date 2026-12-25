// Draws the scene with WebGL2, in linear light: land and sky, pavement, lamps, mist, then a fine glow, a tone curve and a little noise.
import { WIDTH, K, route } from "./airport.js";
import { dusk } from "./sky.js";
import { TILE, MIST } from "./clouds.js";
import { project } from "./view.js";

const NOISE = `
float hash(ivec2 p){ uint h = uint(p.x)*374761393u + uint(p.y)*668265263u; h = (h^h>>13)*1274126177u; return float(h^h>>16)/4294967296.; }
float noise(vec2 p){ ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+ivec2(1,0)),f.x),mix(hash(i+ivec2(0,1)),hash(i+ivec2(1,1)),f.x),f.y); }`;

// The same camera as in view.js. tilt: sine and cosine of tilt and turn. bend: distance, where the land starts to bend, its radius.
// lens: focal length over half the window, middle of the name in clip space.
const PLACE = `
uniform vec4 tilt, lens; uniform vec3 bend;
vec4 place(vec2 p, float h, out bool hidden){
  vec2 q = vec2(tilt.w*p.x+tilt.z*p.y, tilt.w*p.y-tilt.z*p.x); float a = max(0.,q.y-bend.y)/bend.z, y = min(q.y,bend.y)+(bend.z+h)*sin(a), z = (bend.z+h)*cos(a)-bend.z;
  hidden = a>0. && (-bend.x*tilt.y-y)*sin(a)+(bend.x*tilt.x-z)*cos(a) < 0.;
  float w = bend.x+y*tilt.y-z*tilt.x; return vec4(q.x*lens.x+lens.z*w,(y*tilt.x+z*tilt.y)*lens.y+lens.w*w,0.,w);
}`;

// What the regulators give to every runway: temperature of the filaments, which is their colour and strength, and its flashers.
// The colour is that of a glowing body, the brightest channel at 1. While the lamps are low, the eye still takes the blue of the dusk for
// white, and they look like embers.
const POWER = `
uniform vec2 power[40];
float level(float t){ return pow(t,8.1); }
vec3 glow(float t){ vec3 l = 14388./vec3(.61,.55,.465), c = (exp(l/mix(5000.,3700.,min(1.,level(t)*1.2)))-1.)/(exp(l/max(t*3000.,900.))-1.); return c/max(c.r,max(c.g,c.b)); }`;

// The pools of light in front of two airplanes, on grass and concrete.
const BEAM = `
uniform vec4 beam[2];
float pool(vec2 p){ float s = 0.; for(int i=0;i<2;i++){ vec4 b = beam[i]; vec2 d = p-b.xy, h = vec2(cos(b.z),sin(b.z)); float a = dot(d,h)-20., c = dot(d,vec2(-h.y,h.x)), w = 9.+.13*max(a,0.); s += b.w*smoothstep(0.,40.,a)*exp(-max(a,0.)/110.-c*c/(w*w)); } return s; }`;

const WHOLE = `out vec2 uv; void main(){ uv = vec2(gl_VertexID&1,gl_VertexID>>1)*2.; gl_Position = vec4(uv*2.-1.,0.,1.); }`;

// The map of the land, painted once: red is how light the ground is, green is woodland, blue is water.
const MAP = `
in vec2 uv; uniform vec4 map, port; out vec4 o; ${NOISE}
void main(){
  vec2 p = map.xy+uv*map.zw, w = p+vec2(noise(p/900.),noise(p/900.+40.))*260.; const float S = 1100.;
  ivec2 i = ivec2(floor(w/S)), b = i; float near = 1e9, next = 1e9;
  for(int n=-1;n<=1;n++) for(int m=-1;m<=1;m++){ ivec2 c = i+ivec2(m,n); vec2 d = (vec2(c)+.1+.8*vec2(hash(c),hash(c.yx+ivec2(0,31))))*S-w; float l = length(d); if(l<near){ next = near; near = l; b = c; } else next = min(next,l); }
  // every patch is cut into strips that run its own way
  float a = .3+(hash(b+ivec2(0,7))-.5)*.9+(hash(b+ivec2(3,0))<.5?1.57:0.), wide = 60.+190.*hash(b+ivec2(0,13)), t = dot(w,vec2(cos(a),sin(a)))/wide, k = floor(t);
  float v = .35*hash(b)+.65*hash(ivec2(int(k),b.x*7+b.y*13)); v = mix(v,v*.9+.1*noise(p/38.),.8);
  float furrow = smoothstep(9./wide,3./wide,min(fract(t),1.-fract(t)))*.35, hedge = smoothstep(20.,5.,(next-near)*.5)*step(.35,hash(b*3+ivec2(hash(b)>.5?1:0,5)))*(.55+.45*step(.4,noise(p/26.)));
  float wood = smoothstep(.60,.655,noise(p/1500.+5.)*.66+noise(p/430.)*.26+noise(p/90.)*.08);
  // the mown grass of the airport keeps still
  vec2 g = abs(p-(port.xy+port.zw)*.5)/((port.zw-port.xy)*.5); float quiet = smoothstep(1.34,1.0,max(g.x,g.y)+.12*(noise(p/700.)-.5));
  v = mix(mix(v,v*.55,max(furrow,hedge)),.08,wood); o = vec4(mix(v,.36+.05*noise(p/120.),quiet),wood*(1.-quiet),0.,1.);
}`;
const RIVER = [`layout(location=0) in vec4 a; uniform vec4 map; out vec3 q; void main(){ q = vec3(a.xy,a.z); gl_Position = vec4((a.xy-map.xy)/map.zw*2.-1.,0.,1.); }`,
  `in vec3 q; out vec4 o; ${NOISE} void main(){ float w = 52.+92.*noise(q.xy/1100.)+30.*noise(q.xy/240.)+9.*noise(q.xy/60.), island = smoothstep(.74,.80,noise(q.xy/vec2(210.,170.)+9.))*smoothstep(60.,20.,abs(q.z)); o = vec4(0.,0.,smoothstep(w+9.,w-9.,abs(q.z))*(1.-island),1.); }`];

const LAND = `
in vec2 uv; uniform vec4 tilt, eye, map, town, moon; uniform vec3 bend, warm, pic, peak; uniform float turn, dim, haze; uniform sampler2D tex, dusk; out vec4 o; ${NOISE} ${BEAM}
// e: height over the horizon in window heights. Away from the place where the sun went down the warm colours fade.
vec3 sky(float e, float glow){
  vec3 c = texture(dusk,vec2(sqrt(clamp(e/.4,0.,1.)),.5)).rgb; float a = exp(-e/.05)*(1.-glow);
  return c*(1.-.72*a)+dot(c,vec3(.21,.72,.07))*vec3(.6,.75,1.1)*a*.12; }
void main(){
  // eye: middle of the picture and focal length in pixels, height of the horizon. pic: window height in pixels, where the glow is, how wide it is
  vec2 q = (gl_FragCoord.xy-eye.xy)/eye.z; float e = (gl_FragCoord.y-eye.w)/pic.x, x = (gl_FragCoord.x-eye.x)/pic.x-turn, d = (x-pic.y)/pic.z, glow = exp(-d*d*3.4);
  // low hills, a little higher at the foot of the volcano
  float hill = (.15+.45*noise(vec2(x*7.+4.,1.))*noise(vec2(x*2.9+9.,2.))+.16*noise(vec2(x*19.,3.))+.07*noise(vec2(x*57.,4.)))*.0062*(1.+1.4*exp(-abs(x-peak.x)/peak.z*.8));
  float cover = clamp((hill-e)*pic.x+.5,0.,1.); vec3 c = vec3(0.), l = c;
  if(cover<1.){
    float h = max(e,0.); c = sky(h,glow);
    // a thin moon, lit from where the sun went down, and the rest of it in the light of the earth
    vec2 r = (vec2(x,e)-moon.xy)/moon.z, s = vec2(-.72,-.69); float px = moon.z*pic.x, disc = clamp((1.-length(r))*px+.5,0.,1.), side = dot(r,s), over = dot(r,vec2(-s.y,s.x));
    float lit = clamp((side-(1.-2.*moon.w)*sqrt(max(0.,1.-over*over)))*px+.5,0.,1.)*disc;
    c += disc*vec3(.005,.007,.010)+lit*vec3(1.6,1.3,.92)+vec3(.030,.025,.019)*exp(-length(r-s*.8)*1.1);
    // thin layers of cloud against the last light
    float n = noise(vec2(x*2.6+3.,h*95.))*.6+noise(vec2(x*7.+1.,h*210.+7.))*.4, a = smoothstep(.5,.78,n)*smoothstep(0.,.012,h)*smoothstep(.088,.035,h)*.72;
    c = mix(c,vec3(.075,.026,.024)*exp(-h/.03)*mix(.25,1.,glow)+vec3(.011,.014,.028),a);
    // A volcano a hundred kilometres away: concave flanks, a small crater, old snow. peak: its place, height and width in window heights.
    float g = (x-peak.x)/peak.z, w = abs(g)*(g>0.?.92:1.06), rough = noise(vec2(g*4.94-14.86,7.))*.6+noise(vec2(g*11.7-41.3,9.))*.4-.5;
    float top = min(peak.y*(exp(-w*1.55)-.045)*(1.047+rough*.1*min(1.,w*2.)),peak.y*(.945+.2*g));
    float line = peak.y*(.27+.30*noise(vec2(g*9.1-27.9,2.))+.16*noise(vec2(g*20.8-75.2,4.))), snow = smoothstep(-.002,.003,e-line)*(.55+.45*smoothstep(.15,-.4,g+(noise(vec2(g*10.4+e*300.,1.))-.5)*.8));
    c = mix(c,vec3(.0135,.0150,.0310)+vec3(.011,.012,.017)*snow+c*.10+vec3(.050,.013,.005)*exp(-h/.014)*glow,clamp((top-e)*pic.x+.5,0.,1.));
  }
  float dy = tilt.y+q.y*tilt.x, dz = q.y*tilt.y-tilt.x, cy = -bend.x*tilt.y, cz = bend.x*tilt.x, t = -cz/dz, u = cy+t*dy;
  if(dz>=0. || u>bend.y){ float oy = cy-bend.y, oz = cz+bend.z, a = dy*dy+dz*dz, b = oy*dy+oz*dz, r = max(0.,b*b-a*(oy*oy+oz*oz-bend.z*bend.z)); t = (-b-sqrt(r))/a; u = bend.y+bend.z*atan(oy+t*dy,oz+t*dz); }
  vec2 v = vec2(t*q.x,u), p = vec2(tilt.w*v.x-tilt.z*v.y,tilt.w*v.y+tilt.z*v.x), at = (p-map.xy)*map.zw; vec3 m = texture(tex,at).rgb; float damp = texture(tex,at,5.).b;
  if(cover>0.){
    float f = clamp((u-bend.y)/haze,0.,1.), front = smoothstep(-1200.,-5000.,u), ember = exp(e/.018)*glow, hz = 1.-exp(-3.2*f*f-.1*smoothstep(-6000.,4000.,u));
    l = mix(vec3(.0021,.0039,.0058)*(1.+.5*front)*(mix(.62,.42,front)+mix(.76,1.5,front)*mix(m.r,.22,m.g*front*.75))*dim,vec3(.0095,.0150,.0315)+vec3(.105,.024,.006)*ember,hz);
    vec2 g = (p-town.xy)/town.z; l += vec3(.030,.0125,.003)*exp(-dot(g,g)*.55)*town.w;
    g = (p-warm.xy)/warm.z; l += vec3(.020,.0155,.010)*exp(-dot(g,g))+vec3(.115,.122,.108)*pool(p);
    float graze = clamp(-e/.26,0.,1.), k = 1.-graze; l = mix(l,sky(.010+graze*.17,glow)*(.24+.62*k*k)+.001,m.b);
    // mist over the wet land along the river
    float n = noise(p/vec2(1500.,1100.))*.6+noise(p/vec2(520.,380.)+7.)*.4; n = smoothstep(.03,.30,damp)*smoothstep(.30,.75,n);
    l = mix(l,vec3(.0125,.0175,.0300)+vec3(.050,.016,.010)*exp(e/.05)*glow,n*.9);
    // and in thin layers over the plain
    n = noise(p/vec2(4600.,1250.)+3.)*.62+noise(p/vec2(1500.,410.)+11.)*.38; n = .45*smoothstep(.48,.86,n)*smoothstep(bend.y-2600.,bend.y+5000.,u);
    l = mix(l,vec3(.0140,.0190,.0325)+vec3(.060,.019,.012)*exp(e/.05)*glow,n);
  }
  o = vec4(mix(c,l,cover),1.);
}`;

// Pavement. q: metres along and across, m: its length and half its width, kind: runway, taxiway, apron, roof, parked airplane, road.
const SLAB = [`layout(location=0) in vec2 a; layout(location=1) in vec4 b; layout(location=2) in vec2 c; ${PLACE} ${POWER} out vec2 q; flat out vec2 m; flat out float kind; flat out vec3 lit; out vec2 at;
void main(){ bool h; at = a; gl_Position = place(a,0.,h); q = b.xy; m = b.zw; kind = c.x; float t = power[int(c.y)].x; lit = glow(t)*level(t)*.024; }`, `
in vec2 q; flat in vec2 m; flat in float kind; flat in vec3 lit; in vec2 at; uniform float bright; out vec4 o; ${BEAM}
float edge(float d, float w){ return clamp(d/w+.5,0.,1.); }
float bar(float x, float a, float b, float w){ return edge(x-a,w)*edge(b-x,w); }
void main(){
  vec2 w = max(fwidth(q),.01); float cover = edge(min(q.x,m.x-q.x),w.x)*edge(m.y-abs(q.y),w.y); if(cover<=0.) discard;
  vec3 dusk = vec3(.82,1.,1.2)*mix(.054,.0125,bright), c;
  if(kind<.5){
    float a = min(q.x,m.x-q.x), y = abs(q.y), t = (y-1.6)/3.35;
    float rubber = smoothstep(90.,320.,a)*smoothstep(900.,520.,a)*smoothstep(15.,4.,y)*.34;
    // piano keys, the two blocks a pilot aims at, and the dashes down the middle
    float keys = mix(edge(.875-abs(fract(t)-.26)*3.35,w.y),.52,smoothstep(1.2,3.,w.y))*bar(y,1.6,28.4,w.y)*bar(a,6.,52.,w.x);
    float aim = m.x>1000. ? bar(y,11.,20.,w.y)*bar(a,300.,345.,w.x) : 0., dash = step(90.,a)*min(1.,.9/w.y)*max(0.,1.-y/w.y)*mix(step(fract(q.x/61.),.6),.6,smoothstep(20.,50.,w.x));
    c = (dusk+lit)*(1.-rubber)*(1.+1.5*max(max(keys,aim),dash));
  } else if(kind<1.5) c = (dusk+lit*.35)*.62;
  else if(kind<2.5) c = dusk*.8+vec3(.33,.26,.17)*mix(.16,1.,smoothstep(10.,120.,q.x))*(.84+.16*cos(q.y*.1208));
  else if(kind<3.5) c = dusk*.55+vec3(.030,.024,.017);
  else if(kind<4.5) c = vec3(.30,.27,.22);
  else c = vec3(.0155,.0180,.0250);
  o = vec4(c+c/(dusk+.004)*.30*pool(at),cover);
}`];

// Lamps. a: place and strength. b: the way it faces, what is left from the side, a random number. f, r: colour from the front and from
// behind; the fourth numbers are its kind and the runway it belongs to.
const LAMP = [`layout(location=0) in vec4 a; layout(location=1) in vec4 b; layout(location=2) in vec4 f; layout(location=3) in vec4 r;
${PLACE} ${POWER} uniform float time, still; uniform vec4 pt, star; flat out vec3 c; flat out vec2 s;
void main(){
  int k = int(f.w*255.+.5); vec2 own = power[int(r.w*255.+.5)]; float on = level(own.x); vec3 lamp = glow(own.x); bool hidden = false; float i = a.w, turn = b.w*99.;
  if(k==${K.star}) { gl_Position = vec4(star.x+(a.x+star.y)*star.w*2.,star.z+a.y*2.,0.,1.); i *= 1.+still*.18*sin(time*(2.+4.*b.w)+turn); }
  else gl_Position = place(a.xy,a.z,hidden);
  float n = dot(b.xy,normalize(vec2(tilt.z,-tilt.w)*bend.x*tilt.y-a.xy)); vec3 F = f.r*f.b>.95 ? lamp : f.rgb, R = r.r*r.b>.95 ? lamp : r.rgb;
  if(k==${K.edge}||k==${K.end}||k==${K.centre}||k==${K.approach}) i *= on*(.80+.40*b.w)*(1.+still*.03*sin(time*3.+turn));
  else if(k==${K.taxi}) i *= smoothstep(0.,.12,on)*(.55+.45*on);
  // the flashers run to the threshold in a quarter of a second, twice a second
  else if(k==${K.flasher}) i *= still*7.*min(1.,on*3.)*exp(-fract(time*2.-b.w*.5)*.5/.045);
  else if(k==${K.reil}) i *= own.y;
  else if(a.w<.6&&k==0) i *= 1.+still*.22*sin(time*(3.+5.*b.w)+turn);
  c = mix(R,F,smoothstep(-.12,.12,n))*mix(b.z,1.,abs(n))*i*pt.y;
  float most = max(c.r,max(c.g,c.b)), size = pt.x*sqrt(2.*log(max(most,.002)/.0015)); s = vec2(2.*ceil(size)+1.,.5/(pt.x*pt.x)); gl_PointSize = s.x;
  if(hidden||most<.002) gl_Position = vec4(2.,2.,2.,1.);
}`, `flat in vec3 c; flat in vec2 s; out vec4 o; void main(){ vec2 d = (gl_PointCoord-.5)*s.x; o = vec4(c*exp(-dot(d,d)*s.y),0.); }`];

const DOWN = `in vec2 uv; uniform sampler2D tex; uniform vec2 px; out vec4 o; vec3 g(float x, float y){ return texture(tex,uv+vec2(x,y)*px).rgb; }
void main(){ o = vec4(g(0.,0.)*.125+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.125+(g(-2.,0.)+g(2.,0.)+g(0.,-2.)+g(0.,2.))*.0625+(g(-2.,-2.)+g(2.,-2.)+g(-2.,2.)+g(2.,2.))*.03125,1.); }`;
const UP = `in vec2 uv; uniform sampler2D tex; uniform vec2 px; uniform float k; out vec4 o; vec3 g(float x, float y){ return texture(tex,uv+vec2(x,y)*px).rgb; }
void main(){ o = vec4((g(0.,0.)*.25+(g(-1.,0.)+g(1.,0.)+g(0.,-1.)+g(0.,1.))*.125+(g(-1.,-1.)+g(1.,-1.)+g(-1.,1.)+g(1.,1.))*.0625)*k,1.); }`;
const LAST = `in vec2 uv; uniform sampler2D tex, glow; uniform float amount; out vec4 o;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec3 c = 1.-exp(-1.15*(texture(tex,uv).rgb+texture(glow,uv).rgb*amount)); c = mix(c*12.92,1.055*pow(max(c,.0031308),vec3(1./2.4))-.055,step(.0031308,c));
  o = vec4(c+(hash(gl_FragCoord.xy)+hash(gl_FragCoord.xy+71.)-1.)/255.,1.); }`;

export function painter(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
  const aniso = gl.getExtension("EXT_texture_filter_anisotropic");

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;" + text); gl.compileShader(s); gl.attachShader(p, s); }
    gl.linkProgram(p); let at = null;
    return values => {
      if (!at) {
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join("\n") + gl.getProgramInfoLog(p));
        at = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const u = gl.getActiveUniform(p, i); at[u.name.replace("[0]", "")] = [gl.getUniformLocation(p, u.name), u.type]; }
      }
      gl.useProgram(p);
      for (const k in values) if (at[k]) { const [l, t] = at[k], v = values[k]; t === gl.FLOAT ? gl.uniform1f(l, v) : t === gl.FLOAT_VEC2 ? gl.uniform2fv(l, v) : t === gl.FLOAT_VEC3 ? gl.uniform3fv(l, v) : t === gl.FLOAT_VEC4 ? gl.uniform4fv(l, v) : gl.uniform1i(l, v); }
    };
  }
  const P = { map: program(WHOLE, MAP), river: program(...RIVER), land: program(WHOLE, LAND), slab: program(...SLAB), lamp: program(...LAMP), down: program(WHOLE, DOWN), up: program(WHOLE, UP), last: program(WHOLE, LAST), tile: program(WHOLE, TILE), mist: program(WHOLE, MIST) };

  // A buffer with its layout: [size, type, normalized, offset] for every attribute.
  function mesh(stride, attributes) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    attributes.forEach(([n, type, norm, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, type, norm, stride, off); });
    return { n: 0, set(data, use) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, use || gl.STATIC_DRAW); this.n = data.byteLength / stride; }, draw(mode) { if (this.n) { gl.bindVertexArray(vao); gl.drawArrays(mode, 0, this.n); } } };
  }
  const F = gl.FLOAT, B = gl.UNSIGNED_BYTE, S = gl.BYTE, empty = gl.createVertexArray();
  const slabs = mesh(32, [[2, F, false, 0], [4, F, false, 8], [2, F, false, 24]]), river = mesh(16, [[4, F, false, 0]]);
  const LAYOUT = [[4, F, false, 0], [4, S, true, 16], [4, B, true, 20], [4, B, true, 24]], fixed = mesh(28, LAYOUT), moving = mesh(28, LAYOUT);
  const whole = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  function target(w, h, inner, mips, wrap = gl.CLAMP_TO_EDGE) {
    const tex = gl.createTexture(), fbo = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, mips || 1, inner, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    if (mips && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); } };
  }
  // The sky as a strip of colours, finer towards the horizon.
  const strip = target(256, 1, gl.RGBA16F); gl.bindTexture(gl.TEXTURE_2D, strip.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.FLOAT, new Float32Array(Array.from({ length: 256 }, (_, i) => [...dusk(.4 * ((i + .5) / 256) ** 2), 1]).flat()));
  const into = t => { gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null); gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height); };
  const show = (t, unit = 0) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t.tex); };
  const mist = target(512, 512, gl.RGBA8, 10, gl.REPEAT); gl.disable(gl.BLEND); into(mist); P.tile({}); whole(); show(mist); gl.generateMipmap(gl.TEXTURE_2D);
  let sizes = "", main, glow = [], map, scene, dpr = 1;

  const pack = list => {
    const buf = new ArrayBuffer(list.length * 28), f = new Float32Array(buf), s = new Int8Array(buf), u = new Uint8Array(buf);
    list.forEach((l, i) => { const o = i * 28; f.set([l.x, l.y, l.z, l.i], o / 4); s.set([l.ax * 127, l.ay * 127, l.o * 127, l.r * 127], o + 16); u.set([l.f[0] * 255, l.f[1] * 255, l.f[2] * 255, l.k, l.b[0] * 255, l.b[1] * 255, l.b[2] * 255, l.own || 0].map(Math.round), o + 20); });
    return buf;
  };

  return {
    // A new composition: its pavement, its lamps, the map of its land.
    set(sc) {
      scene = sc; const v = [], quad = (x, y, tx, ty, l, w, kind, own = 0, pad = 14) => { const c = [[-pad, -w - pad], [l + pad, -w - pad], [l + pad, w + pad], [-pad, w + pad]]; for (const i of [0, 1, 2, 0, 2, 3]) { const [a, b] = c[i]; v.push(x + tx * a - ty * b, y + ty * a + tx * b, a, b, l, w, kind, own); } };
      for (const [line, r, half, kind] of [...sc.roads.map(l => [l, 0, 6, 5]), ...sc.taxi.map(l => [l, 110, 11.5, 1])]) {
        const p = route(line, r, 20), l = p[p.length - 1].s, at = (q, a, c) => [q.x + q.tx * a - q.ty * c, q.y + q.ty * a + q.tx * c, q.s + a, c, l, half, kind, 20];
        for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], [e, f, g, h] = [at(a, i === 1 ? -9 : 0, -22), at(b, i === p.length - 1 ? 9 : 0, -22), at(b, i === p.length - 1 ? 9 : 0, 22), at(a, i === 1 ? -9 : 0, 22)]; v.push(...e, ...f, ...g, ...e, ...g, ...h); }
      }
      sc.plan.strokes.forEach((s, i) => quad(s.x0, s.y0, s.tx, s.ty, s.l, WIDTH / 2, 0, i));
      const { x, y, w, h } = sc.apron; quad(x, y + h / 2, 0, -1, h, w / 2, 2);
      for (const [dx, l] of [[-98, 46], [-34, 62], [36, 40], [88, 34]]) quad(x + dx - l / 2, y - h / 2 - 22, 1, 0, l, 19, 3, 0, 8);
      for (const [dx, dy, a] of [[-108, 30, 1.4], [-78, 32, 1.7], [-46, 28, 1.55], [104, 34, 1.75]]) { const c = Math.cos(a), s = Math.sin(a), px = x + dx, py = y - dy; quad(px, py, c, s, 13, 1.2, 4, 0, 5); quad(px + c * 8.5 + s * 8, py + s * 8.5 - c * 8, -s, c, 16, 1.1, 4, 0, 5); quad(px + c + s * 2.6, py + s - c * 2.6, -s, c, 5.2, .8, 4, 0, 5); }
      slabs.set(new Float32Array(v)); fixed.set(pack(sc.lamps));
      const r = sc.river, m = sc.map, e = [m[0], m[1], m[2] - m[0], m[3] - m[1]], b = sc.plan.box;
      river.set(new Float32Array(r.flatMap(([x, y], i) => { const p = r[Math.max(0, i - 1)], q = r[Math.min(r.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l; return [-210, 210].flatMap(c => [x + nx * c, y + ny * c, c, 0]); })));
      const fit = v => Math.min(2048, Math.max(512, Math.round(v / 11))), mw = fit(e[2]), mh = fit(e[3]);
      map?.free(); map = target(mw, mh, gl.RGBA8, Math.floor(Math.log2(Math.max(mw, mh))) + 1); map.at = [e[0], e[1], 1 / e[2], 1 / e[3]];
      into(map); gl.disable(gl.BLEND); P.map({ map: e, port: [b[0] - 330, b[1] - 420, b[2] + 330, b[3] + 330] }); whole();
      gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); P.river({ map: e }); river.draw(gl.TRIANGLE_STRIP); gl.blendEquation(gl.FUNC_ADD);
      show(map); gl.generateMipmap(gl.TEXTURE_2D);
    },
    size(w, h, ratio) {
      dpr = ratio; const cw = Math.round(w * ratio), ch = Math.round(h * ratio); if (sizes === cw + "x" + ch) return; sizes = cw + "x" + ch;
      canvas.width = cw; canvas.height = ch; main?.free(); glow.forEach(t => t.free());
      main = target(cw, ch, gl.RGBA16F); glow = [];
      for (let i = 0, a = cw, b = ch; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); glow.push(target(a, b, gl.RGBA16F)); }
    },
    // s: what the regulators give, how bright the field is, the time, whether anything moves, and the lamps that do
    draw(s) {
      const c = scene.cam, W = c.W, H = c.H, view = { tilt: [c.s, c.k, c.ts, c.tk], bend: [c.d, c.u0, c.R], lens: [c.f / W * 2, c.f / H * 2, c.cx / W * 2 - 1, 1 - c.cy / H * 2] }, turn = Math.tan(c.turn) * c.f / H, grow = Math.min(1.7, Math.max(1, (17 * c.f / c.d) ** .55));
      into(main); gl.disable(gl.BLEND); show(map); show(strip, 1);
      P.land({ ...view, tex: 0, dusk: 1, map: map.at, beam: s.beams, eye: [c.cx * dpr, (H - c.cy) * dpr, c.f * dpr, (H - c.horizon) * dpr], pic: [H * dpr, scene.glow, Math.max(W / H, .8)], turn, dim: 1 - .15 * s.level, haze: 14000, town: [...scene.town, 1], warm: [scene.apron.x, scene.apron.y, 230], moon: scene.moon, peak: scene.peak }); whole();
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); P.slab({ ...view, power: s.power, bright: s.level, beam: s.beams }); slabs.draw(gl.TRIANGLES);
      gl.blendFunc(gl.ONE, gl.ONE); moving.set(pack(s.moving), gl.DYNAMIC_DRAW);
      P.lamp({ ...view, power: s.power, time: s.time, still: s.still, pt: [.56 * dpr ** .6 * grow, 3.6 * dpr ** .8 * grow ** 1.4, 0, 0], star: [0, turn, 1 - c.horizon / H * 2, H / W] }); fixed.draw(gl.POINTS); moving.draw(gl.POINTS);
      // The mist lies over the ground. Only the part of the window that it can reach is painted.
      const d = scene.deck, high = c.d * c.s, above = (x, y) => project(c, d.home[0] + (x - d.home[0]) * d.at, d.home[1] + (y - d.home[1]) * d.at, d.high).y, rows = Math.ceil((H - Math.min(...[-1.2, 1.2].map(k => above(k * d.edge[0], d.edge[1] + 900)))) * dpr);
      if (rows > 0) { let flash = 0; for (let i = 1; i < 80; i += 2) flash += s.power[i] / 560; gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, main.w, rows); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); show(mist); P.mist({ ...view, tex: 0, eye: [c.cx * dpr, (H - c.cy) * dpr, c.f * dpr, 0], home: d.home, deck: [1 - d.high / high, d.at, d.size, s.time], edge: d.edge, shine: s.level, flash }); whole(); gl.disable(gl.SCISSOR_TEST); }
      // The glow: every step is half the size of the last. Then back up, wide rings weaker than narrow ones.
      gl.disable(gl.BLEND); let from = main; for (const t of glow) { into(t); show(from); P.down({ tex: 0, px: [1 / from.w, 1 / from.h] }); whole(); from = t; }
      const share = i => { const r = 2 ** (i + 1) / dpr; return .62 * Math.max(r, 1.6) ** -.8; };
      gl.enable(gl.BLEND);
      for (let i = glow.length - 1; i > 0; i--) { into(glow[i - 1]); show(glow[i]); gl.blendFunc(gl.ONE, gl.CONSTANT_ALPHA); gl.blendColor(0, 0, 0, share(i - 1)); P.up({ tex: 0, px: [1 / glow[i].w, 1 / glow[i].h], k: i === glow.length - 1 ? share(i) : 1 }); whole(); }
      gl.disable(gl.BLEND); into(null); show(main); show(glow[0], 1); P.last({ tex: 0, glow: 1, amount: .23 }); whole();
    },
  };
}
