// WebGL2 renderer. Draws one frame when asked, never on its own.
//
// Passes: sky occlusion under the tiles (only when tiles move), sun visibility on the table,
// a height map seen from the sun for tiles shading tiles, then table, tiles, threads.

const SUN = 16;                 // directions sampled across the sun's disc
const SUN_RADIUS = 0.00465;     // radians, half of 0.533 degrees
const THICK = 0.22;             // tile thickness in cells
const HALF = 0.535;             // half a tile: a hair over a cell, so neighbours at different heights close the gap

const HEAD = '#version 300 es\nprecision highp float;precision highp int;\n';

const PLASTER_FS = HEAD + `
in vec2 uv;out vec4 o;
float h(ivec2 p,int per,int s){p=((p%per)+per)%per;uint n=uint(p.x)*1597334677u^uint(p.y)*3812015801u^uint(s)*2798796415u;n^=n>>15;n*=2246822519u;n^=n>>13;n*=3266489917u;n^=n>>16;return float(n)/4294967295.;}
float vn(vec2 p,ivec2 per,int s){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 int q=per.x*per.y;ivec2 a=((i%per)+per)%per,b=((i+1)%per+per)%per;
 return mix(mix(h(a,q,s),h(ivec2(b.x,a.y),q,s),f.x),mix(h(ivec2(a.x,b.y),q,s),h(b,q,s),f.x),f.y);}
float H(vec2 u){
 float v=0.;
 vec2 w=u+.018*vec2(vn(u*5.,ivec2(5),3)-.5,vn(u*5.,ivec2(5),4)-.5);
 v+=.9*vn(w*vec2(4.,7.),ivec2(4,7),1);
 float m1=vn(u*5.,ivec2(5),14),m2=vn(u*6.,ivec2(6),15);
 v+=.55*smoothstep(.35,.9,m1)*vn(vec2(6.*(w.x+w.y),30.*(w.y-w.x)),ivec2(6,30),2);      // trowel strokes, one way
 v+=.45*smoothstep(.4,.9,m2)*vn(vec2(5.*(2.*w.x-w.y),20.*(2.*w.y+w.x)),ivec2(5,20),5); // and another
 v+=.16*vn(w*17.,ivec2(17),16)+.10*vn(u*70.,ivec2(70),6);
 v+=.055*vn(u*230.,ivec2(230),7);
 float pit=vn(u*173.,ivec2(173),8)*vn(u*23.,ivec2(23),9);
 v-=.12*smoothstep(.72,.80,pit);
 return v;}
void main(){
 float e=1./1024.;float c=H(uv);
 vec2 g=vec2(H(uv+vec2(e,0.))-c,H(uv+vec2(0.,e))-c)/e;
 float tone=.5+.5*(vn(uv*3.,ivec2(3),11)-.5)+.35*(vn(uv*11.,ivec2(11),12)-.5);
 o=vec4(.5-g*.011,tone,vn(uv*512.,ivec2(512),13));}`;

const FULL_VS = HEAD + `out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;

// How much of the sky a tile hides from each point of the table: cosine weighted solid angle.
const OCC_VS = HEAD + `
layout(location=0)in vec2 q;layout(location=1)in vec4 t;uniform vec4 reg;out vec2 d;flat out float z2;
void main(){float z=t.z+.35;z2=z*z;float r=z*2.6+.6;d=q*2.*r;vec2 p=t.xy+d;gl_Position=vec4((p-reg.xy)/reg.zw*2.-1.,0.,1.);}`;
const OCC_FS = HEAD + `in vec2 d;flat in float z2;out vec4 o;void main(){float q=dot(d,d),e=max(0.,1.-q/pow(sqrt(z2)*2.6+.6,2.));float k=e*1.35*z2/((z2+q)*(z2+q)*3.14159);o=vec4(k,0.,0.,1.);}`;

const SH_VS = HEAD + `
layout(location=0)in vec2 q;layout(location=1)in vec4 t;uniform vec4 reg;uniform vec2 v;uniform float grow,texel;out vec2 d;flat out float z;
void main(){z=t.z;float r=${HALF}+${(THICK / 2).toFixed(3)}*length(v)+t.z*grow+1.5*texel;d=q*2.*r;vec2 p=t.xy+t.z*v+d;gl_Position=vec4((p-reg.xy)/reg.zw*2.-1.,0.,1.);}`;
const SH_FS = HEAD + `
in vec2 d;flat in float z;uniform vec2 v,s[${SUN}];uniform float texel;
layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;layout(location=3)out vec4 o3;
float box(vec2 p){vec2 c=clamp(.5+(${HALF}+.2*texel-abs(p))/texel,0.,1.);return c.x*c.y;}
float one(int i){vec2 p=d-z*s[i],w=v*${(THICK / 2).toFixed(3)};return max(max(box(p-w),box(p+w)),box(p));}
vec4 four(int i){return vec4(one(i),one(i+1),one(i+2),one(i+3));}
void main(){o0=four(0);o1=four(4);o2=four(8);o3=four(12);}`;

const HM_VS = HEAD + `
layout(location=0)in vec2 q;layout(location=1)in vec4 t;uniform vec4 reg;uniform vec2 v;uniform float zr;
void main(){vec2 p=t.xy+t.z*v+q*${HALF * 2};gl_Position=vec4((p-reg.xy)/reg.zw*2.-1.,1.-2.*t.z/zr,1.);}`;
const HM_FS = HEAD + `void main(){}`;

// The room has a glass roof with glazing bars. pane is centre and size of the pane of sunlight the
// words lie in, bar is cos and sin of its turn, half the penumbra and half the bar, in cells.
const LIGHT = `
uniform vec3 sunDir,sunCol,amb;uniform vec2 v;
uniform float lock;uniform vec4 pane,bar;
vec2 S2(vec2 t){return smoothstep(-1.,1.,t);}
float roof(vec2 p){
 p-=pane.xy;vec2 q=vec2(bar.x*p.x+bar.y*p.y,bar.x*p.y-bar.y*p.x),c=q/pane.zw;
 vec2 d=(.5-abs(c-floor(c+.5)))*pane.zw,k=1.-(S2((d+bar.w)/bar.z)-S2((d-bar.w)/bar.z)),e=S2((vec2(2.5,1.5)*pane.zw-abs(q))/bar.z);
 return k.x*k.y*e.x*e.y;}
vec3 finish(vec3 c,vec2 fc,vec2 res){
 vec2 q=(fc/res-.5)*vec2(1.,.85);c*=mix(vec3(1.),vec3(.62,.66,.80),dot(q,q)*.62);
 c=max(c,0.);
 vec3 hi=.82+.18*(1.-exp(-(c-.82)/.18));c=mix(c,hi,step(.82,c));
 c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
 float n=fract(52.9829189*fract(dot(floor(fc),vec2(.06711056,.00583715))));
 return c+(n-.5)/255.;}
`;

const TABLE_FS = HEAD + LIGHT + `
in vec2 uv;out vec4 o;
uniform mat3 hinv;uniform vec2 res;uniform float glint;uniform vec4 reg,oreg;uniform vec3 tile;uniform float tilt;
uniform sampler2D s0,s1,s2,s3,occ,plaster;
void main(){
 vec3 h=hinv*vec3(uv*2.-1.,1.);
 vec3 bg=mix(vec3(.66,.615,.735),vec3(.33,.39,.66),smoothstep(.45,1.1,uv.y)*tilt);
 if(h.z<=1e-4){o=vec4(finish(bg,gl_FragCoord.xy,res),1.);return;}
 vec2 p=h.xy/h.z;float w=1./h.z;
 vec4 a=texture(plaster,p/47.),b=texture(plaster,p.yx/131.+.37);
 vec2 n=(a.xy-.5)*.095+(b.xy-.5)*.075;
 float tone=.985+.03*(a.z-.5)+.04*(b.z-.5)+.016*(a.w-.5);
 vec2 r=(p-reg.xy)/reg.zw;float V=1.;
 if(all(greaterThan(r,vec2(0.)))&&all(lessThan(r,vec2(1.)))){
  vec4 q=vec4(.25);float c=dot(texture(s0,r),q)+dot(texture(s1,r),q)+dot(texture(s2,r),q)+dot(texture(s3,r),q);V=1.-c*.25;}
 vec2 e=(p-oreg.xy)/oreg.zw;float O=texture(occ,clamp(e,0.,1.)).r;
 O*=smoothstep(0.,.06,min(min(e.x,e.y),min(1.-e.x,1.-e.y)));O=min(O,.7);
 float ndl=max(0.,dot(normalize(vec3(n,1.)),sunDir)/sunDir.z)*(1.+.24*dot(uv-.5,sunDir.xy));
 float G=roof(p);
 vec3 A=amb*(1.-.16*lock*(1.-V))*(1.+.30*(a.z-.5)+.30*(b.z-.5))*mix(1.06-.8*dot(uv-.5,sunDir.xy)*(1.-tilt),1.,V);
 vec3 c=sunCol*V*G*ndl+A*(1.-O*.62)*(1.+n.y*1.2)+(1.-G)*vec3(.30,.305,.19)+V*(1.-V)*G*vec3(.34,.07,.0)+O*tile*.46;

 c*=tone;
 float gl=(p.x-p.y*.35-glint)/7.;c*=1.+exp(-gl*gl)*mix(.75,.10,V);
 float haze=smoothstep(1.2,3.2,w)*tilt;c=mix(c,bg,haze);
 o=vec4(finish(c,gl_FragCoord.xy,res),1.);}`;

const TILE_VS = HEAD + `
layout(location=0)in vec3 q;layout(location=1)in vec4 t;layout(location=2)in vec3 col;layout(location=3)in vec3 nrm;
uniform mat4 vp;out vec3 l,w;flat out vec3 C,N;flat out vec2 sd;flat out float tz;
void main(){l=q;C=col;N=nrm;tz=t.z;w=t.xyz+vec3(q.xy*${HALF * 2},q.z*${THICK});
 sd=fract(vec2(t.w*1.618,t.w*7.31));gl_Position=vp*vec4(w,1.);}`;
const TILE_FS = HEAD + LIGHT + `
precision highp sampler2DShadow;
in vec3 l,w;flat in vec3 C,N;flat in vec2 sd;flat in float tz;out vec4 o;
uniform highp sampler2D top;uniform vec4 treg;uniform vec4 hreg;uniform float zr,zMax,pxc,glint;uniform vec3 eye;uniform vec2 res;uniform sampler2DShadow hm;uniform sampler2D plaster;
const vec2 K[8]=vec2[8](vec2(-.7,-.2),vec2(.3,-.8),vec2(.85,.15),vec2(-.1,.75),vec2(-.45,.35),vec2(.4,.45),vec2(-.25,-.55),vec2(.15,-.1));
void main(){
 vec3 n=N;float edge=0.;
 if(N.z>.5){
  vec2 a=abs(l.xy);float bw=max(.25,1.8/pxc);
  vec2 k=a-(.5-bw);k=max(k,0.)/bw;float kl=min(length(k),1.);k=kl>0.?normalize(k)*kl*kl*sign(l.xy):vec2(0.);
  n=normalize(vec3(k*1.0+(sd-.5)*.13+l.xy*.14,1.));
  edge=smoothstep(.5-.9/pxc,.5,max(a.x,a.y));
 }
 vec2 s=w.xy+tz*v;float V=0.;float rot=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
 mat2 R=mat2(cos(rot),sin(rot),-sin(rot),cos(rot));
 for(int i=0;i<8;i++){vec2 u=(s+R*K[i]*.34-hreg.xy)/hreg.zw;V+=texture(hm,vec3(u,1.-(tz+.45)/zr));}
 V*=.125*roof(s);
 vec4 cl=texture(plaster,w.xy/23.+sd*3.);
 float ndl=max(0.,dot(n,sunDir))/sunDir.z;
 float up=n.z*.5+.5;
 float ao=0.;if(N.z>.5)for(int i=0;i<8;i++){float g=float(i)*.785398;vec2 k=vec2(cos(g),sin(g));for(float m=.22;m<.7;m+=.22){float hh=(1.-texture(top,(w.xy+k*m-treg.xy)/treg.zw).r)*zr;ao+=smoothstep(.3,3.,hh-tz)*(1.-m);}}
 ao=1.-min(ao*.085,.55);
 vec3 lit=sunCol*V*min(ndl,1.7)*mix(1.,ao,.55)+amb*(.55+.75*up)*ao+vec3(.62,.60,.56)*(1.-up)*1.1+vec3(.20,.165,.13)*ao;
 float dep=clamp(tz/zMax,0.,1.);
 vec3 base=C*(.80+.34*sd.x)*(.90+.34*(cl.z-.3));base=mix(base,base*base*1.1+vec3(.02,.0,.0),(sd.y-.5)*.25);
 vec3 c=base*lit*mix(.94,1.05,dep)+C*amb.b*vec3(.20,.17,.10)*ao;
 float nv=max(dot(n,eye),0.);float F=.012+.55*pow(1.-nv,5.);
 vec3 rf=reflect(-eye,n);
 c+=F*mix(vec3(.62,.66,.74),vec3(.92,.96,1.05),smoothstep(-.1,.7,rf.z))*(N.z>.5?1.:.35);
 // the glaze mirrors the roof, and since no tile hangs perfectly level each catches it differently
 if(N.z>.5){vec2 m=w.xy*.030+rf.xy/max(rf.z,.2)*1.7;vec2 g=abs(fract(m)-.5);c+=smoothstep(.02,.10,g.x)*smoothstep(.02,.10,g.y)*smoothstep(-.35,.45,sin(m.x*2.3+1.)+sin(m.y*1.9))*(.035+.10*C)*(.4+.6*V)*vec3(1.,1.02,1.08)*1.5;}
 float sp=max(dot(normalize(sunDir+eye),n),0.);
 c+=V*(min(pow(sp,120.)*1.7,mix(1.7,.16,smoothstep(.985,.999,n.z)))+pow(sp,18.)*.10)*vec3(1.,.96,.88);
 c*=1.-edge*.16;
 float gl=(w.x-w.y*.35-glint)/5.;c+=(c*.7+.16)*exp(-gl*gl)*(.6+.8*sd.y)*step(.5,N.z);
 c*=1.+.05*lock;
 o=vec4(finish(c,gl_FragCoord.xy,res),1.);}`;

const THREAD_VS = HEAD + `
layout(location=0)in vec2 q;layout(location=1)in vec4 t;uniform mat4 vp;uniform vec2 res;uniform float top,wide;out float a,x;
void main(){float z0=t.z+${(THICK / 2).toFixed(3)};float f=q.y+.5;float z=mix(z0,top,f);
 vec4 p=vp*vec4(t.xy,z,1.),p1=vp*vec4(t.xy,z+1.,1.);
 vec2 d=(p1.xy/p1.w-p.xy/p.w)*res;d=length(d)>1e-6?normalize(d):vec2(0.,1.);
 p.xy+=vec2(-d.y,d.x)*q.x*wide/res*2.*p.w;gl_Position=p;x=q.x*2.;a=pow(1.-f,1.5)*smoothstep(.06,.3,t.z);}`;
const THREAD_FS = HEAD + `in float a,x;uniform float alpha;out vec4 o;void main(){float k=alpha*a*(1.-x*x*.8);o=vec4(vec3(.36,.36,.60)*k,k);}`;

function boxMesh() {
  const v = [], add = (n, a, b, c, d) => { for (const p of [a, b, c, a, c, d]) v.push(...p, ...n); }, h = 0.5;
  add([0, 0, 1], [-h, -h, h], [h, -h, h], [h, h, h], [-h, h, h]);
  add([0, 0, -1], [-h, h, -h], [h, h, -h], [h, -h, -h], [-h, -h, -h]);
  add([1, 0, 0], [h, -h, -h], [h, h, -h], [h, h, h], [h, -h, h]);
  add([-1, 0, 0], [-h, h, -h], [-h, -h, -h], [-h, -h, h], [-h, h, h]);
  add([0, 1, 0], [h, h, -h], [-h, h, -h], [-h, h, h], [h, h, h]);
  add([0, -1, 0], [-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h]);
  return new Float32Array(v);
}

export function createRenderer(canvas, small) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', depth: true });
  if (!gl) return null;
  const ext = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('EXT_float_blend');
  gl.getExtension('KHR_parallel_shader_compile');

  const pend = [];
  const prog = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); }
    gl.linkProgram(p);
    const o = { p, u: {} };
    pend.push(o);
    return o;
  };
  const P = {
    plaster: prog(FULL_VS, PLASTER_FS), occ: prog(OCC_VS, OCC_FS), sh: prog(SH_VS, SH_FS), hm: prog(HM_VS, HM_FS),
    table: prog(FULL_VS, TABLE_FS), tile: prog(TILE_VS, TILE_FS), thread: prog(THREAD_VS, THREAD_FS),
  };
  for (const o of pend) {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS) && !gl.isContextLost()) {
      const logs = gl.getAttachedShaders(o.p).map(s => gl.getShaderInfoLog(s)).join('\n');
      throw new Error('shader: ' + gl.getProgramInfoLog(o.p) + logs);
    }
    const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(o.p, i), k = a.name.replace('[0]', ''); o.u[k] = gl.getUniformLocation(o.p, a.name); }
  }

  // geometry
  const quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-.5, -.5, .5, -.5, -.5, .5, .5, .5]), gl.STATIC_DRAW);
  const box = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, box); gl.bufferData(gl.ARRAY_BUFFER, boxMesh(), gl.STATIC_DRAW);
  const inst = gl.createBuffer();
  const empty = gl.createVertexArray();
  const vaoQuad = gl.createVertexArray(); gl.bindVertexArray(vaoQuad);
  gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribDivisor(1, 1);
  const vaoBox = gl.createVertexArray(); gl.bindVertexArray(vaoBox);
  gl.bindBuffer(gl.ARRAY_BUFFER, box);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 24, 12);
  gl.bindBuffer(gl.ARRAY_BUFFER, inst);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 0); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 28, 16); gl.vertexAttribDivisor(2, 1);
  gl.bindVertexArray(null);

  const tex = (w, h, ifmt, fmt, type, filter, wrap = gl.CLAMP_TO_EDGE) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.LINEAR_MIPMAP_LINEAR ? gl.LINEAR : filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    return t;
  };
  const target = (...ts) => {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0));
    gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    return f;
  };

  const plaster = tex(1024, 1024, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR_MIPMAP_LINEAR, gl.REPEAT);
  const fPlaster = target(plaster);
  gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, 1024, 1024); gl.useProgram(P.plaster.p); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindTexture(gl.TEXTURE_2D, plaster); gl.generateMipmap(gl.TEXTURE_2D);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);

  const OW = 128, OH = 128;
  let occ, fOcc, halfOk = !!ext;
  if (halfOk) {
    occ = tex(OW, OH, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR); fOcc = target(occ);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) halfOk = false;
  }
  if (!halfOk) { occ = tex(OW, OH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); fOcc = target(occ); }

  let SW = 0, SH = 0, sTex = [], fSh = null;
  function shadowSize(w, h) {
    if (w === SW && h === SH) return;
    sTex.forEach(t => gl.deleteTexture(t)); if (fSh) gl.deleteFramebuffer(fSh);
    SW = w; SH = h;
    sTex = [0, 1, 2, 3].map(() => tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR));
    fSh = target(...sTex);
  }
  const HMS = small ? 1024 : 1536;
  const hm = tex(HMS, HMS, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  const TOP = 512, topTex = tex(TOP, TOP, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
  const fTop = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fTop);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, topTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  const fHm = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fHm);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, hm, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);

  // sunflower points on the disc
  const disc = Array.from({ length: SUN }, (_, i) => { const r = Math.sqrt((i + 0.5) / SUN), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a)]; });
  const offs = new Float32Array(SUN * 2);
  let count = 0, cap = 0;
  const oreg = [0, 0, 1, 1];

  function setTiles(data, n) {
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    if (n > cap) { cap = Math.max(n, 1024) * 2; gl.bufferData(gl.ARRAY_BUFFER, cap * 28, gl.DYNAMIC_DRAW); }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 7);
    count = n;
  }
  const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };

  // f: everything about the frame, see main.js
  function draw(f) {
    if (gl.isContextLost()) return;
    const { v, b } = f; // b: bounds of tile positions and heights
    gl.disable(gl.CULL_FACE);

    if (f.moved) {
      const m = 30;
      oreg[0] = b.x0 - m; oreg[1] = b.y0 - m - 14; oreg[2] = b.x1 - b.x0 + 2 * m; oreg[3] = b.y1 - b.y0 + 2 * m + 14;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fOcc); gl.viewport(0, 0, OW, OH); gl.disable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(P.occ.p); gl.uniform4fv(P.occ.u.reg, oreg); gl.bindVertexArray(vaoQuad); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    }

    // the sun: unit vector towards it, and a disc of directions around it
    const cot = Math.hypot(v[0], v[1]), il = 1 / Math.hypot(1, cot), S = [-v[0] * il, -v[1] * il, il];
    const hx = cot > 1e-5 ? -v[1] / cot : 1, hy = cot > 1e-5 ? v[0] / cot : 0;      // horizontal, across the light
    const ux = S[1] * 0 - S[2] * hy, uy = S[2] * hx - S[0] * 0, uz = S[0] * hy - S[1] * hx; // up, across the light
    let grow = 0;
    for (let i = 0; i < SUN; i++) {
      const p = disc[i][0] * SUN_RADIUS, q = disc[i][1] * SUN_RADIUS;
      const x = S[0] + p * hx + q * ux, y = S[1] + p * hy + q * uy, z = S[2] + q * uz;
      offs[i * 2] = -x / z - v[0]; offs[i * 2 + 1] = -y / z - v[1];
      grow = Math.max(grow, Math.hypot(offs[i * 2], offs[i * 2 + 1]));
    }

    // sun visibility on the part of the table that has shadow and is in view
    const pad = 2 + b.z1 * grow, sx0 = b.sx0 - pad, sy0 = b.sy0 - pad, sx1 = b.sx1 + pad, sy1 = b.sy1 + pad;
    const rx0 = Math.max(sx0, f.view[0]), ry0 = Math.max(sy0, f.view[1]), rx1 = Math.min(sx1, f.view[2]), ry1 = Math.min(sy1, f.view[3]);
    const rw = Math.max(1, rx1 - rx0), rh = Math.max(1, ry1 - ry0);
    const max = small ? 1280 : 2048, want = Math.min(max, f.shadowRes || max);
    shadowSize(want, Math.round(want * (small ? 1 : 0.75)));
    const dens = Math.min(SW / rw, SH / rh, f.pxc * 1.1), vw = Math.ceil(rw * dens), vh = Math.ceil(rh * dens);
    // use only the corner of the texture that is needed
    const drawReg = [rx0, ry0, vw / dens, vh / dens], reg = [rx0, ry0, SW / dens, SH / dens];
    gl.bindFramebuffer(gl.FRAMEBUFFER, fSh); gl.viewport(0, 0, vw, vh); gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(P.sh.p); gl.uniform4fv(P.sh.u.reg, drawReg); gl.uniform2fv(P.sh.u.v, v); gl.uniform2fv(P.sh.u.s, offs); gl.uniform1f(P.sh.u.grow, grow); gl.uniform1f(P.sh.u.texel, 1 / dens);
    gl.bindVertexArray(vaoQuad); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND);

    // height map along the sun
    const hreg = [b.sx0 - 1, b.sy0 - 1, b.sx1 - b.sx0 + 2, b.sy1 - b.sy0 + 2], zr = b.z1 + 4;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fHm); gl.viewport(0, 0, HMS, HMS); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(P.hm.p); gl.uniform4fv(P.hm.u.reg, hreg); gl.uniform2fv(P.hm.u.v, v); gl.uniform1f(P.hm.u.zr, zr);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);

    // heights seen from straight above, so that tiles dim next to higher neighbours
    const treg = [b.x0 - 1.5, b.y0 - 1.5, b.x1 - b.x0 + 3, b.y1 - b.y0 + 3];
    if (f.moved) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fTop); gl.viewport(0, 0, TOP, TOP); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform4fv(P.hm.u.reg, treg); gl.uniform2f(P.hm.u.v, 0, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    }

    // picture
    const W = canvas.width, H = canvas.height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const low = Math.max(0, Math.min(1, (cot - 1.1) / 1.4)); // lower sun, warmer light
    const sun = [.86, .825 - .035 * low, .485 - .06 * low], amb = [.088, .080, .415];
    const common = u => { gl.uniform3fv(u.sunDir, S); gl.uniform3fv(u.sunCol, sun); gl.uniform3fv(u.amb, amb); gl.uniform2f(u.res, W, H); gl.uniform1f(u.lock, f.lock); gl.uniform4fv(u.pane, f.pane); gl.uniform4fv(u.bar, f.bar); if (u.v) gl.uniform2fv(u.v, v); };
    gl.disable(gl.DEPTH_TEST);
    let u = P.table.u; gl.useProgram(P.table.p); common(u);
    gl.uniformMatrix3fv(u.hinv, false, f.cam.hinv); gl.uniform4fv(u.reg, reg); gl.uniform4fv(u.oreg, oreg); gl.uniform3fv(u.tile, f.tile); gl.uniform1f(u.tilt, f.cam.tilt); gl.uniform1f(u.glint, f.glint);
    sTex.forEach((t, i) => { bind(i, t); gl.uniform1i(u['s' + i], i); }); bind(4, occ); gl.uniform1i(u.occ, 4); bind(5, plaster); gl.uniform1i(u.plaster, 5);
    gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    u = P.tile.u; gl.useProgram(P.tile.p); common(u);
    gl.uniformMatrix4fv(u.vp, false, f.cam.vp); gl.uniform4fv(u.hreg, hreg); gl.uniform1f(u.zr, zr); gl.uniform1f(u.zMax, f.zMax); gl.uniform1f(u.pxc, f.pxc); gl.uniform1f(u.glint, f.glint); gl.uniform3fv(u.eye, f.cam.eye);
    gl.uniform1i(u.plaster, 5); bind(6, hm); gl.uniform1i(u.hm, 6); bind(7, topTex); gl.uniform1i(u.top, 7); gl.uniform4fv(u.treg, treg);
    gl.bindVertexArray(vaoBox); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, count);
    gl.disable(gl.CULL_FACE);

    if (f.cam.tilt > 0.02) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      u = P.thread.u; gl.useProgram(P.thread.p); gl.uniformMatrix4fv(u.vp, false, f.cam.vp); gl.uniform2f(u.res, W, H);
      gl.uniform1f(u.top, f.zMax * 2.1 + 20); gl.uniform1f(u.wide, 1.4 * f.dpr); gl.uniform1f(u.alpha, 0.42 * f.cam.tilt * Math.max(0.2, Math.min(1, f.cam.zoom / 14)));
      gl.bindVertexArray(vaoQuad); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
    gl.bindVertexArray(null);
  }
  return { gl, setTiles, draw };
}
