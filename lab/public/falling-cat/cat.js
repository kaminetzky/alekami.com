/* The cat you see. A smooth implicit body hung on the mechanical one, marched
 * from straight ahead and inked flat: a colour pass, then a line pass that
 * finds the edges. `skeleton` turns a pose into round bones, and is also what
 * the plain canvas drawing and the landing use.
 */
(function (root) {
  'use strict';
  const C = root.Cat, { qmul, qrot, qconj } = C;
  const NB = 25;                       // round bones
  const A = new Float32Array(NB * 4), B = new Float32Array(NB * 4), UP = new Float32Array(15);
  const H = new Float32Array(9), HC = new Float32Array(3);

  const lerp = (a, b, t) => a + (b - a) * t;
  const rotX = (a) => [Math.cos(a / 2), Math.sin(a / 2), 0, 0];
  const rotY = (a) => [Math.cos(a / 2), 0, Math.sin(a / 2), 0];
  const rotZ = (a) => [Math.cos(a / 2), 0, 0, Math.sin(a / 2)];

  /* pose: q (waist), s (7 joints + head yaw), p (waist position), plus things
   * that only move when the cat is not falling: headPitch, headRoll,
   * swing[4], splay[2], curl (tail), breathe. */
  function skeleton(cat, P) {
    const { q, s, p } = P, fat = P.fat === undefined ? (cat.opt.fat ? 1 : 0) : P.fat, F = qmul(q, C.halfQ(s, 1)), R = qmul(q, C.halfQ(s, -1));
    const at = (Q, v) => { const r = qrot(Q, v); return [r[0] + p[0], r[1] + p[1], r[2] + p[2]]; };
    const set = (M, i, v, r) => { M[i * 4] = v[0]; M[i * 4 + 1] = v[1]; M[i * 4 + 2] = v[2]; M[i * 4 + 3] = r; };
    // the spine is a curve through the waist, so a fold looks like a bend
    const br = 1 + (P.breathe || 0), sag = fat * 0.022;
    const p0 = at(R, [-0.155, 0.004, 0]), p4 = at(F, [0.135, 0.002, 0]), c1 = at(R, [-0.045, -sag, 0]), c3 = at(F, [0.045, -sag, 0]);
    const p2 = c1.map((x, i) => (x + c3[i]) / 2), p1 = p0.map((x, i) => (x * 0.42 + c1[i] * 0.58)), p3 = p4.map((x, i) => (x * 0.42 + c3[i] * 0.58));
    const uf = qrot(F, [0, 1, 0]), ur = qrot(R, [0, 1, 0]), pts = [p0, p1, p2, p3, p4];
    const thin = [0.06, 0.064, 0.052, 0.063, 0.06], rad = [0.082, 0.106, 0.112, 0.096, 0.072].map((r, i) => lerp(thin[i], r, fat));
    for (let i = 0; i < 5; i++) { const t = [0, 0.22, 0.5, 0.78, 1][i]; const u = [0, 1, 2].map((k) => lerp(ur[k], uf[k], t)), n = Math.hypot(...u) || 1; for (let k = 0; k < 3; k++) UP[i * 3 + k] = u[k] / n; }
    for (let i = 0; i < 4; i++) { set(A, i, pts[i], rad[i] * br); set(B, i, pts[i + 1], rad[i + 1] * br); }
    // head
    const hc = at(F, [0.226, 0.074, 0]), hq = qmul(qmul(F, rotY(s[7] || 0)), qmul(rotZ(P.headPitch || 0), rotX(P.headRoll || 0)));
    set(A, 4, at(F, [0.13, 0.022, 0]), lerp(0.055, 0.064, fat)); set(B, 4, at(F, [0.2, 0.054, 0]), 0.05);
    HC.set(hc); const hx = qrot(hq, [1, 0, 0]), hy = qrot(hq, [0, 1, 0]), hz = qrot(hq, [0, 0, 1]); H.set(hx, 0); H.set(hy, 3); H.set(hz, 6);
    // legs: hip, knee, paw
    for (let i = 0; i < 4; i++) {
      const front = i < 2, z = i % 2 ? 1 : -1, L = front ? cat.fleg : cat.rleg, Q = front ? F : R, e = s[front ? 3 : 4];
      const sw = (P.swing ? P.swing[i] : 0), sp = z * (P.splay ? P.splay[front ? 0 : 1] : 0);
      const reach = L.top + L.fold + (L.len - L.fold) * e, hip = [L.x + (front ? -0.012 : 0.004), -0.008, z * (L.z - 0.006)];
      const dir = qrot(qmul(rotX(-sp), rotZ(sw)), [0, -1, 0]), paw = [hip[0] + dir[0] * reach, hip[1] + dir[1] * reach, hip[2] + dir[2] * reach + z * 0.004];
      const up = (L.top + L.len) * 0.53, half = Math.min(reach / 2, up), out = Math.sqrt(Math.max(0, up * up - half * half)) * (front ? -1 : 1);
      // the knee bends sideways of the hip to paw line, in the plane of the leg
      const sd = qrot(qmul(rotX(-sp), rotZ(sw)), [1, 0, 0]);
      const knee = [0, 1, 2].map((k) => hip[k] + dir[k] * reach * 0.5 + sd[k] * out * 0.8);
      const wh = at(Q, hip), wk = at(Q, knee), wp = at(Q, paw), toe = at(Q, [paw[0] + 0.02 * Math.cos(sw), paw[1] + 0.02 * Math.sin(sw) - 0.001, paw[2]]);
      set(A, 5 + i, wh, front ? 0.038 : 0.053); set(B, 5 + i, wk, front ? 0.0235 : 0.028);
      set(A, 9 + i, wk, front ? 0.023 : 0.024); set(B, 9 + i, wp, 0.0175);
      set(A, 13 + i, wp, 0.02); set(B, 13 + i, toe, 0.0185);
    }
    // tail: along the mechanical rod, with a curl on top
    const tq = qmul(R, C.bendQ(s[5], s[6])); let b = at(R, [-0.172, 0.02, 0]), qq = tq; const n = NB - 17, seg = 0.35 / n;
    for (let i = 0; i < n; i++) {
      const w = (P.curl || 0) * (i < 2 ? 0.03 : 0.19); qq = qmul(qq, qmul(rotZ(-w), rotY((P.wag || 0) * 0.14)));
      const d = qrot(qq, [-seg, 0, 0]), e = [b[0] + d[0], b[1] + d[1], b[2] + d[2]];
      set(A, 17 + i, b, 0.0205 - i * 0.0007); set(B, 17 + i, e, i === n - 1 ? 0.0135 : 0.0205 - (i + 1) * 0.0007); b = e;
    }
    return { A, B, UP, H, HC, hq, F, R, hands: null };
  }

  // lowest and outer edges of the body in the world
  const box = { x0: 0, x1: 0, y0: 0, y1: 0 };
  function bounds() {
    box.x0 = box.y0 = 1e9; box.x1 = box.y1 = -1e9;
    for (const M of [A, B]) for (let i = 0; i < NB; i++) { const x = M[i * 4], y = M[i * 4 + 1], r = M[i * 4 + 3]; if (x - r < box.x0) box.x0 = x - r; if (x + r > box.x1) box.x1 = x + r; if (y - r < box.y0) box.y0 = y - r; if (y + r > box.y1) box.y1 = y + r; }
    box.x0 = Math.min(box.x0, HC[0] - 0.15); box.x1 = Math.max(box.x1, HC[0] + 0.15); box.y0 = Math.min(box.y0, HC[1] - 0.15); box.y1 = Math.max(box.y1, HC[1] + 0.15);
    // the ears and the skull reach differently far
    let low = 1e9; for (const M of [A, B]) for (let i = 0; i < 17; i++) low = Math.min(low, M[i * 4 + 1] - M[i * 4 + 3]);
    for (const z of [-1, 1]) low = Math.min(low, HC[1] - 0.006 * H[1] + 0.105 * H[4] + z * 0.066 * H[7] + 0.045);
    box.low = Math.min(low, HC[1] - 0.075);
    return box;
  }

  const VS = `#version 300 es
in vec2 a; out vec2 uv; void main(){ uv=a; gl_Position=vec4(a*2.-1.,0.,1.); }`;

  const FS = `#version 300 es
precision highp float; precision highp int;
in vec2 uv; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
uniform vec4 A[${NB}], B[${NB}]; uniform vec3 UP[5]; uniform mat3 H; uniform vec3 HC;
uniform vec4 uBox; // left, bottom, width, height in metres
uniform float uPx, uInk, uZ, uTied, uFlat;
uniform vec4 uEye;  // lid height, lid tilt, pupil width, smile
uniform vec4 uLook; // gaze x y, closed eye arc, worry
uniform vec3 cInk, cCoat, cLit, cCream, cPink, cEye, cYarn;
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float bone(vec3 p,int i){ vec3 pa=p-A[i].xyz, ba=B[i].xyz-A[i].xyz; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-6),0.,1.); return length(pa-ba*h)-mix(A[i].w,B[i].w,h); }
float ell(vec3 p,vec3 r){ float a=length(p/r), b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }
float cone(vec3 p,vec3 a,vec3 b,float ra,float rb){ vec3 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(ra,rb,h); }
float ears(vec3 p){ vec3 e=vec3((p.x+.006)*1.9,p.y,abs(p.z)); return cone(e,vec3(0.,.036,.043),vec3(-.008,.107,.066),.031,.0035)*.62; }
float skull(vec3 p){
  float d=ell(p,vec3(.068,.063,.078));
  d=smin(d,ell(p-vec3(.018,-.022,0.),vec3(.054,.040,.082)),.03);
  d=smin(d,ell(p-vec3(.060,-.026,0.),vec3(.025,.021,.034)),.02);
  return d;
}
float head(vec3 p){ return smin(skull(p),ears(p),.014); }
float torso(vec3 p){ float d=bone(p,0); d=smin(d,bone(p,1),.05); d=smin(d,bone(p,2),.05); d=smin(d,bone(p,3),.05); return d; }
const float HS=1.13; // a head a size too big, for charm
float map(vec3 p){
  float t=torso(p), d=smin(t,bone(p,4),.045);
  for(int i=0;i<4;i++){ float l=smin(bone(p,5+i),bone(p,9+i),.02); l=smin(l,bone(p,13+i),.008); d=min(d,smin(t,l,.034)); }
  float q=bone(p,17); for(int i=18;i<${NB};i++) q=smin(q,bone(p,i),.004); d=min(d,smin(t,q,.03));
  vec3 h=(p-HC)*H/HS; float s=length(h)-.13; if(s<.05) d=min(d,smin(d,head(h)*HS,.012)); else d=min(d,s*HS);
  return d;
}
float hash(vec2 p){ p=fract(p*vec2(127.1,311.7)); p+=dot(p,p+34.5); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float line(float d,float w){ return 1.-smoothstep(w-uPx*.7,w+uPx*.7,d); }
float edge(float d){ return smoothstep(-uPx*.8,uPx*.8,d); }
float seg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,c=b-a; return length(q-c*clamp(dot(q,c)/dot(c,c),0.,1.)); }
vec3 face(vec3 h,vec3 n,vec3 c){
  // muzzle and chin
  vec2 f=vec2(h.z,h.y); float az=abs(f.x);
  if(h.x>.0){
    vec2 m=vec2(az-.012,f.y+.034); float mz=length(m/vec2(.030,.0215))-1.;
    float bl=length((f-vec2(0.,-.008))/vec2(.0105,.03))-1.; mz=min(mz,bl);
    c=mix(cCream,c,smoothstep(-.03,.03,mz));
    // nose
    vec2 k=f-vec2(0.,-.0155); float no=max(abs(k.x)*.85+max(-k.y,0.)*1.0-.0078, k.y-.0032); c=mix(c,cPink,1.-edge(no));
    // mouth
    float sm=uEye.w; float w=.0013;
    float mo=seg(f,vec2(0.,-.021),vec2(0.,-.0285));
    float x=clamp(az,0.,.017); float cy=-.0285-sm*.0085*(1.-pow(abs(x/.017*2.-1.),2.))*step(0.,sm)+(-min(sm,0.))*(-.75*x);
    mo=min(mo,length(vec2(az-x,f.y-cy)));
    c=mix(c,cInk,line(mo,w)*step(.03,h.x));
    // eyes
    float sd=f.x<0.?-1.:1.; vec2 e=vec2(az-.0345,f.y-.0105); vec2 R=vec2(.0225,.0232);
    float el=(length(e/R)-1.)*.022;
    if(el<.012){
      float lid=(uEye.x+uEye.y*e.x/R.x)*R.y;
      float open=e.y-lid;
      vec3 q=cEye;
      vec2 g=e-vec2(uLook.x*sd,uLook.y)*.0075; float pw=mix(.0042,.0168,uEye.z);
      float pu=(length(g/vec2(pw,.0172))-1.)*pw; q=mix(q,cInk,1.-edge(pu));
      float gl=length(g-vec2(.005*sd,.0075))-.0042; q=mix(q,cCream,1.-edge(gl));
      vec3 lidc=mix(cLit,cInk,line(abs(open),.0016)); q=mix(q,lidc,edge(open));
      float shut=step(uEye.x,-.75);
      float inn=1.-edge(el);
      if(shut<.5) c=mix(c,q,inn);
      else { float ar=e.y+uLook.z*(e.x*e.x*26.-.006); c=mix(c,cEye,line(abs(ar),.0024)*step(abs(e.x),.019)); }
    }
  }
  // inside of the ears
  float er=ears(h); if(h.y>.05&&n.x*0.+dot(n,vec3(1,0,0))>.35&&er<.004){ vec2 e=vec2(az-.0525-(h.y-.07)*.33,h.y-.066); float t=abs(e.x)*1.7+max(e.y,-.02)*.75-.0215; c=mix(cPink,c,edge(t)); }
  return c;
}
void main(){
  vec3 ro=vec3(uBox.xy+uv*uBox.zw,uZ+.62); float z=0.,md=1e3,d=0.; bool hit=false;
  for(int i=0;i<56;i++){ d=map(ro-vec3(0,0,z)); md=min(md,d); if(d<.0006){hit=true;break;} z+=d*.92; if(z>1.24)break; }
  if(!hit){ float a=1.-smoothstep(uInk-uPx,uInk+uPx*.4,md); o0=vec4(cInk*a,a); o1=vec4(0); return; }
  vec3 p=ro-vec3(0,0,z); vec2 k=vec2(1,-1); float E=.0012;
  vec3 n=normalize(k.xyy*map(p+k.xyy*E)+k.yyx*map(p+k.yyx*E)+k.yxy*map(p+k.yxy*E)+k.xxx*map(p+k.xxx*E));
  // whose surface is it
  float t=torso(p), best=t-.006; int id=0; float legh=0.;
  vec3 h=(p-HC)*H/HS; float hd=length(h)<.14?head(h)*HS:1.; if(hd<best){best=hd;id=1;}
  for(int i=0;i<4;i++){ float l=min(min(bone(p,5+i),bone(p,9+i)),bone(p,13+i)); if(l<best){best=l;id=2+i;} }
  for(int i=17;i<${NB};i++){ float l=bone(p,i); if(l<best){best=l;id=6;} }
  // two flat tones, the lighter one laid down with a dry brush
  vec3 L=normalize(vec3(-.42,.80,.42)); float br=noise((p.xy-uBox.xy-uBox.zw*.5)*vec2(520.,150.))*.5+noise((p.xy-uBox.xy-uBox.zw*.5)*90.)*.5;
  float sh=dot(n,L)+(br-.5)*.26*(1.-uFlat); vec3 c=mix(cCoat,cLit,smoothstep(.66,.70,sh));
  if(id==0||(id>=2&&id<6&&t<.024)){
    // belly: the side that points where the legs point
    float bd=1e3; vec3 up=UP[2]; for(int i=0;i<4;i++){ vec3 pa=p-A[i].xyz,ba=B[i].xyz-A[i].xyz; float q=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); float dd=length(pa-ba*q)-mix(A[i].w,B[i].w,q); if(dd<bd){bd=dd; up=normalize(mix(UP[i],UP[i+1],q));} }
    float be=-dot(n,up)-.30; float w=max(fwidth(be),.02); c=mix(c,cCream,smoothstep(-w*.6,w*.6,be)*(1.-smoothstep(-.6,.6,(t-.0155)/max(fwidth(t),1e-5))));
  }
  if(id>=2&&id<6){
    int i=id-2; vec3 pa=p-A[9+i].xyz,ba=B[9+i].xyz-A[9+i].xyz; float q=dot(pa,ba)/dot(ba,ba); c=mix(c,cCream,smoothstep(.52,.56,q));
    if(uTied>.5){ float w=q*1.0; float s=smoothstep(.06,.10,w)*(1.-smoothstep(.62,.66,w)); float st=.5+.5*sin(q*34.+p.x*120.); c=mix(c,mix(cYarn,cYarn*.72,smoothstep(.75,.85,st)),s); }
  } else if(id==6){ vec3 pa=p-A[${NB-2}].xyz,ba=B[${NB-2}].xyz-A[${NB-2}].xyz; float q=dot(pa,ba)/dot(ba,ba); c=mix(c,cCream,smoothstep(.0,.05,q)*step(-.02,dot(p-A[${NB-2}].xyz,ba))); }
  else if(id==1){ vec3 hn=n*H; c=face(h,hn,c); }
  float dp=clamp(z/1.24,0.,1.)*255.; o0=vec4(c,1.); o1=vec4(floor(dp)/255.,fract(dp),float(id+1)/16.,1.);
}`;

  const FS2 = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D T0,T1; uniform vec2 uR; uniform vec3 cInk,cLine; uniform float uW; uniform vec4 uShade; uniform vec2 uUV,uGrow;
float dep(vec2 q){ vec4 t=texture(T1,q); return t.b<.01?9.:(t.r*255.+t.g)/255.*1.24; }
vec4 col(vec2 k){ return k.x>=0.&&k.y>=0.&&k.x<1.&&k.y<1.?texture(T0,k*uUV):vec4(0); }
void main(){
  vec2 k0=uv*uGrow-vec2(0.,uShade.z), q=k0*uUV, e=uR; vec4 c=col(k0), t=k0.x>=0.&&k0.y>=0.&&k0.x<1.&&k0.y<1.?texture(T1,q):vec4(0);
  if(t.b>.01){
    // soften the inner edges a little
    vec4 n=(texture(T0,q+e*vec2(.5,.5))+texture(T0,q+e*vec2(-.5,.5))+texture(T0,q+e*vec2(.5,-.5))+texture(T0,q+e*vec2(-.5,-.5)))*.25; c=mix(c,n,.7);
    float z=dep(q), far=0.;
    for(int i=0;i<12;i++){ float a=float(i)*.5235988; vec2 s=vec2(cos(a),sin(a))*e*uW; far+=step(dep(q+s)+.017,z)+step(dep(q+s*.55)+.017,z); }
    float k=smoothstep(1.5,5.,far); float lum=dot(c.rgb,vec3(.3,.6,.1)); c.rgb=mix(c.rgb,(lum>.5?cInk:cLine)*c.a,k);
  }
  // the flat shadow on the wall
  if(uShade.w>0.&&c.a<1.){ float b=col(k0-uShade.xy).a*uShade.w*(1.-c.a); c+=vec4(cInk*b,b); }
  o=c;
}`;

  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  class CatPainter {
    constructor(canvas) {
      this.cv = canvas; this.ok = false; this.frame = null;
      const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'default' });
      if (!gl) return;
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; });
      canvas.addEventListener('webglcontextrestored', () => { this.build(); if (this.onrestore) this.onrestore(); });
      this.build();
    }
    build() {
      const gl = this.gl;
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
      const pr = (f) => { const p = gl.createProgram(), a = sh(gl.VERTEX_SHADER, VS), b = sh(gl.FRAGMENT_SHADER, f); gl.attachShader(p, a); gl.attachShader(p, b); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); p.b = b; return p; };
      this.par = gl.getExtension('KHR_parallel_shader_compile'); this.p1 = pr(FS); this.p2 = pr(FS2);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.tw = this.th = 0; this.ok = false; this.wait = true;
    }
    ready() {
      if (this.ok) return true; if (!this.gl || !this.wait || this.gl.isContextLost()) return false; const gl = this.gl;
      if (this.par && !(gl.getProgramParameter(this.p1, this.par.COMPLETION_STATUS_KHR) && gl.getProgramParameter(this.p2, this.par.COMPLETION_STATUS_KHR))) return false;
      this.wait = false;
      for (const p of [this.p1, this.p2]) { if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error('cat shader', gl.getShaderInfoLog(p.b), gl.getProgramInfoLog(p)); this.failed = true; return false; } p.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); p.u[a] = gl.getUniformLocation(p, a); } }
      this.ok = true; return true;
    }
    target(w, h) {
      if (w <= this.tw && h <= this.th) return; const gl = this.gl; this.tw = Math.max(w, this.tw); this.th = Math.max(h, this.th);
      this.tex = this.tex || [gl.createTexture(), gl.createTexture()]; this.fb = this.fb || gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
      this.tex.forEach((t, i) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, this.tw, this.th, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const f = i ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); });
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    }
    /* Draw the current skeleton. (cx, cy) is the world point at the middle of
     * the canvas area, `ppm` device pixels per metre, w x h the area. */
    draw(cat, P, ink, cx, cy, ppm, w, h, o) {
      o = o || {}; const gl = this.gl, b = bounds(), ss = (o.ss || 1), m = 0.022;
      // only march the part of the sheet the cat covers
      const X0 = Math.max(0, Math.floor((b.x0 - m - cx) * ppm + w / 2)), X1 = Math.min(w, Math.ceil((b.x1 + m - cx) * ppm + w / 2));
      const Y0 = Math.max(0, Math.floor((b.y0 - m - cy) * ppm + h / 2)), Y1 = Math.min(h, Math.ceil((b.y1 + m - cy) * ppm + h / 2));
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cv.width, this.cv.height); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      if (X1 <= X0 || Y1 <= Y0) return;
      const W = Math.ceil((X1 - X0) * ss), Hh = Math.ceil((Y1 - Y0) * ss); this.target(Math.ceil(W / 64) * 64, Math.ceil(Hh / 64) * 64);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, W, Hh);
      let p = this.p1, u = p.u; gl.useProgram(p); const px = 1 / (ppm * ss);
      gl.uniform4fv(u.A, A); gl.uniform4fv(u.B, B); gl.uniform3fv(u.UP, UP); gl.uniformMatrix3fv(u.H, false, H); gl.uniform3fv(u.HC, HC);
      gl.uniform4f(u.uBox, cx + (X0 - w / 2) / ppm, cy + (Y0 - h / 2) / ppm, W * px, Hh * px); gl.uniform1f(u.uPx, px); gl.uniform1f(u.uInk, Math.max(0.0032, 1.1 * px)); gl.uniform1f(u.uZ, P.p[2]);
      gl.uniform1f(u.uTied, cat.opt.tied ? 1 : 0); gl.uniform1f(u.uFlat, o.flat ? 1 : 0);
      const f = P.face; gl.uniform4f(u.uEye, f.lid, f.tilt, f.pupil, f.smile); gl.uniform4f(u.uLook, f.gx, f.gy, f.arc, 0);
      for (const k of ['cInk', 'cCoat', 'cLit', 'cCream', 'cPink', 'cEye', 'cYarn']) if (u[k]) gl.uniform3fv(u[k], hex(ink[k]));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // lines, shadow, down to the page
      const sx = o.shadow ? Math.round(0.035 * ppm) : 0, sy = o.shadow ? Math.round(0.03 * ppm) : 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); const vx = X0 - 0, vy = Y0 - sy, vw = X1 - X0 + sx, vh = Y1 - Y0 + sy; gl.viewport(vx, vy, vw, vh);
      p = this.p2; u = p.u; gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex[0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex[1]);
      gl.uniform1i(u.T0, 0); gl.uniform1i(u.T1, 1); gl.uniform2f(u.uR, 1 / this.tw, 1 / this.th); gl.uniform1f(u.uW, Math.max(1, 0.0042 / px)); gl.uniform3fv(u.cInk, hex(ink.cInk)); gl.uniform3fv(u.cLine, hex(ink.cLine));
      gl.uniform2f(u.uUV, W / this.tw, Hh / this.th); gl.uniform4f(u.uShade, sx / (X1 - X0), -sy / (Y1 - Y0), sy / (Y1 - Y0), o.shadow || 0);
      gl.uniform2f(u.uGrow, vw / (X1 - X0), vh / (Y1 - Y0));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }

  // The same cat without a graphics card: round bones filled flat.
  function plain(ctx, cat, P, ink, X, Y, k) {
    const order = [...Array(NB).keys()].sort((a, b) => A[a * 4 + 2] + B[a * 4 + 2] - A[b * 4 + 2] - B[b * 4 + 2]);
    const bone = (i, grow, col) => {
      const x0 = X(A[i * 4]), y0 = Y(A[i * 4 + 1]), x1 = X(B[i * 4]), y1 = Y(B[i * 4 + 1]), r0 = (A[i * 4 + 3] + grow) * k, r1 = (B[i * 4 + 3] + grow) * k, L = Math.hypot(x1 - x0, y1 - y0);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x0, y0, r0, 0, 7); ctx.arc(x1, y1, r1, 0, 7); ctx.fill();
      if (L > Math.abs(r0 - r1)) { const a = Math.atan2(y1 - y0, x1 - x0), b = Math.acos((r0 - r1) / L); ctx.beginPath(); ctx.moveTo(x0 + r0 * Math.cos(a + b), y0 + r0 * Math.sin(a + b)); ctx.lineTo(x1 + r1 * Math.cos(a + b), y1 + r1 * Math.sin(a + b)); ctx.lineTo(x1 + r1 * Math.cos(a - b), y1 + r1 * Math.sin(a - b)); ctx.lineTo(x0 + r0 * Math.cos(a - b), y0 + r0 * Math.sin(a - b)); ctx.fill(); }
    };
    for (const i of order) { bone(i, 0.004, i > 4 && i < 17 ? ink.cLine : ink.cCoat); }
    for (const i of order) bone(i, i > 4 && i < 17 ? 0 : 0.003, i > 12 && i < 17 || i > NB - 3 ? ink.cCream : ink.cCoat);
    const hp = (x, y, z) => { const v = [0, 1, 2].map((j) => HC[j] + H[j] * x + H[3 + j] * y + H[6 + j] * z); return [X(v[0]), Y(v[1]), v[2]]; };
    ctx.fillStyle = ink.cCoat; const c = hp(0, 0, 0); ctx.beginPath(); ctx.arc(c[0], c[1], 0.075 * k, 0, 7); ctx.fill();
    for (const s of [-1, 1]) { ctx.beginPath(); for (const v of [[0, 0.05, s * 0.018], [0, 0.112, s * 0.066], [0, 0.03, s * 0.076]]) { const t = hp(...v); ctx.lineTo(t[0], t[1]); } ctx.fill(); }
    if (H[2] > 0.05) {
      const m = hp(0.075, -0.03, 0); ctx.fillStyle = ink.cCream; ctx.beginPath(); ctx.ellipse(m[0], m[1], 0.034 * k, 0.024 * k, 0, 0, 7); ctx.fill();
      for (const s of [-1, 1]) { const e = hp(0.06, 0.0105, s * 0.0345); ctx.fillStyle = ink.cEye; ctx.beginPath(); ctx.arc(e[0], e[1], 0.02 * k, 0, 7); ctx.fill(); ctx.fillStyle = ink.cInk; ctx.beginPath(); ctx.ellipse(e[0], e[1], (0.004 + 0.011 * P.face.pupil) * k, 0.016 * k, 0, 0, 7); ctx.fill(); }
    }
  }

  root.CatArt = { skeleton, bounds, box, CatPainter, plain, A, B, H, HC, NB, rotX, rotY, rotZ };
})(self);
