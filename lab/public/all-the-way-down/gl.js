// Drawing. The die is painted from its rectangles in two steps: first coverage and voltage of every
// layer go into three buffers, then one full screen pass turns those into ink, light and shadow.
import { WELL, NDIFF, PDIFF, POLY, METAL, CUT } from "./layout.js";
import { MACHINE_FS } from "./machine.js";

const CHAN = 6, BANDS = 24, STATE_W = 64;
const V = "#version 300 es\nprecision highp float;precision highp int;\n";

const RECT_VS = V + `
layout(location=0) in vec4 a; layout(location=1) in uvec2 b;
uniform vec2 uRes; uniform vec4 uCam; uniform float uK; uniform sampler2D uState; uniform float uFlat;
flat out vec4 vR; flat out vec4 v0; flat out vec4 v1; flat out vec4 v2;
void main(){
  vec2 lo=((a.xy*.5-uCam.xy)-uCam.zw)*uK+uRes*.5, hi=((a.zw*.5-uCam.xy)-uCam.zw)*uK+uRes*.5;
  vR=vec4(lo,hi);
  vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
  vec2 p=mix(floor(lo-.01),ceil(hi+.01),q);
  gl_Position=vec4(p/uRes*2.-1.,0,1);
  int n=int(b.y), L=int(b.x);
  vec2 s=mix(texelFetch(uState,ivec2(n&63,n>>6),0).rg,vec2(.5,0.),uFlat);
  v0=vec4(L==1||L==6,L==2||L==7,L==3,L==4); v1=vec4(0); v2=vec4(0);
  if(L==1||L==2){v1.x=s.x;v2.x=s.y;}
  else if(L==3){v1.y=s.x;v2.y=s.y;}
  else if(L==4){v1.z=s.x;v2.z=s.y;}
  else if(L==5){v1.w=1.;}
  else if(L==0){v2.w=.3;}
  else {float on=L==6?s.x:1.-s.x; v2.w=.5+.5*on;}
}`;
const RECT_FS = V + `
flat in vec4 vR; flat in vec4 v0; flat in vec4 v1; flat in vec4 v2;
layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
void main(){
  vec2 f=gl_FragCoord.xy; vec2 c=clamp(min(f+.5,vR.zw)-max(f-.5,vR.xy),0.,1.); float k=c.x*c.y;
  o0=v0*k; o1=v1*k; o2=v2*k;
}`;
const FULL_VS = V + `out vec2 uv; void main(){ uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(uv*2.-1.,0,1); }`;

const COLOR = `
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 film(float t){return .5+.5*cos(6.2832*(t*vec3(1.,1.18,1.42)+vec3(.02,.35,.62)));}
vec3 toneOut(vec3 c,vec2 f){c=c/(1.+max(0.,max(c.r,max(c.g,c.b))-.8)*.5); c=pow(max(c,0.),vec3(1./2.2)); return c+(hash(f)-.5)/255.;}
`;

const FOCUS = `
uniform vec4 uFoc; uniform vec2 uFocK;
float focus(vec2 p){ vec2 q=max(max(uFoc.xy-p,p-uFoc.zw),0.); float d=length(q)/uFocK.y; return 1.-uFocK.x*(1.-exp(-d*d)); }
vec3 paint(vec3 c,vec3 t,float k){ float l=dot(c,vec3(.30,.50,.20)); return mix(c,t*l*3.1,k); }`;

const COMP_FS = V + `
in vec2 uv; out vec4 o; uniform sampler2D t0,t1,t2; uniform vec2 uRes; uniform vec4 uCam; uniform float uK,uPhoto,uDim,uAlpha,uTime; uniform vec4 uDie; uniform float uLinear; uniform sampler2D uTint;
${COLOR}${FOCUS}
void main(){
  ivec2 P=ivec2(gl_FragCoord.xy), M=ivec2(uRes)-1;
  vec4 a=texelFetch(t0,P,0), b=texelFetch(t1,P,0), c=texelFetch(t2,P,0);
  vec2 w=(gl_FragCoord.xy-uRes*.5)/uK+uCam.zw; vec2 W=w+uCam.xy;
  // light from the upper left: metal and poly lie above the silicon and shade it
  float sh=clamp(1.3*uK,1.,14.);
  vec4 s1=texelFetch(t0,clamp(P+ivec2(vec2(-sh,sh)),ivec2(0),M),0), s2=texelFetch(t0,clamp(P+ivec2(vec2(-sh,sh)*.5),ivec2(0),M),0);
  float shM=(s1.a+s2.a)*.5, shP=s2.b;
  // edges
  vec4 l=texelFetch(t0,clamp(P+ivec2(-1,0),ivec2(0),M),0), r=texelFetch(t0,clamp(P+ivec2(1,0),ivec2(0),M),0), u=texelFetch(t0,clamp(P+ivec2(0,1),ivec2(0),M),0), d=texelFetch(t0,clamp(P+ivec2(0,-1),ivec2(0),M),0);
  vec4 hi=clamp(a-min(l,u),0.,1.), lo=clamp(a-min(r,d),0.,1.);
  float edge=smoothstep(.7,3.,uK);
  // silicon, with the thin film colours of a die under a lamp
  float big=noise(W*.0016+3.)+.5*noise(W*.006);
  vec3 sil=lin(vec3(.115,.155,.205));
  sil*=.86+.28*noise(W*.02);
  vec3 f0=film(.25+big*.42);
  sil=mix(sil,sil*.75+f0*vec3(.034,.034,.060),.35+.5*uPhoto);
  float well=clamp(c.w/.3,0.,1.);
  sil=mix(sil,sil*vec3(1.35,1.22,1.12)+vec3(.006,.004,.002),well);
  vec3 col=sil*(1.-.45*max(shM,shP*.8)*(1.-.5*uPhoto));
  float vd=a.r+a.g>.01?b.r/max(a.r+a.g,.01):0., vp=b.g/max(a.b,.01), vm=b.b/max(a.a,.01);
  vd=clamp(vd,0.,1.);
  // hatching, as on a plotter sheet; it only shows from close by
  float ha=smoothstep(5.,11.,uK)*(1.-uPhoto);
  float d1=abs(fract((W.x+W.y)*.5)-.5)*2., d2=abs(fract((W.x-W.y)*.5)-.5)*2.;
  float aw=clamp(1.4/uK,.02,.5);
  float h1=1.-smoothstep(.16-aw,.16+aw,d1), h2=1.-smoothstep(.16-aw,.16+aw,d2);
  vec3 nC=lin(vec3(.27,.68,.38)), pC=lin(vec3(.83,.70,.24)), yC=lin(vec3(.88,.24,.19)), mC=lin(vec3(.22,.46,.86));
  // from far away the same layers look like films under a microscope
  vec3 fm=film(.62+big*.3);
  nC=mix(nC,mix(lin(vec3(.42,.78,.62)),fm*.6,.3),uPhoto); pC=mix(pC,mix(lin(vec3(.93,.80,.46)),fm*.6,.25),uPhoto);
  yC=mix(yC,mix(lin(vec3(.96,.42,.42)),fm*.6,.22),uPhoto); mC=mix(mC,mix(lin(vec3(.66,.79,1.)),film(.1+big*.5),.34)*1.25,uPhoto);
  float von=.42;
  vec3 n=nC*mix(von,1.05,vd), p=pC*mix(von,1.05,vd), y=yC*mix(von,1.12,vp), m=mC*mix(von,1.12,vm);
  vec3 ivory=lin(vec3(1.,.93,.76));
  n*=1.-ha*.28*h1; p*=1.-ha*.28*h2;
  float under=1.-.38*max(shM,shP)*(1.-.6*uPhoto);
  col=mix(col,n*under,a.r*.94); col=mix(col,p*under,a.g*.94);
  // the channel of a transistor: open ground when off, lit when it conducts
  float ch=smoothstep(.45,.5,c.w)*max(a.r,a.g), on=clamp((c.w-.5)*2.,0.,1.);
  float pa=.93-.30*ch*smoothstep(3.,8.,uK);
  vec3 yy=mix(y,y*.6+ivory*.62*on,ch*(1.-uPhoto)*.55);
  yy*=1.+edge*(.55*hi.b-.35*lo.b);
  yy+=ivory*(c.g/max(a.b,.01))*.7;
  col=mix(col,yy*(1.-.30*shM*(1.-.6*uPhoto)),a.b*pa);
  col*=1.+edge*(.30*(hi.r+hi.g)-.2*(lo.r+lo.g))*(1.-a.b);
  col+=ivory*c.r*.25*(1.-a.b);
  vec3 mm=m*(1.-.10*ha*(1.-smoothstep(.1,.3,abs(fract(W.y*.5)-.5))));
  mm*=1.+edge*(.60*hi.a-.40*lo.a);
  mm+=ivory*(c.b/max(a.a,.01))*.85;
  float ma=mix(.80,.90,uPhoto);
  col=mix(col,mm,a.a*ma);
  float cc=b.w; col=mix(col,mix(lin(vec3(.05,.06,.08)),lin(vec3(.17,.2,.26)),uPhoto),cc*.92);
  if(uLinear<.5){ vec3 t=texture(uTint,(W-uDie.xy)/(uDie.zw-uDie.xy)).rgb; col=paint(col,t,.72*uPhoto)*mix(1.,.8,uPhoto); col*=focus(W); }
  col*=uDim;
  if(uLinear>.5){ o=vec4(col,1.); return; }
  o=vec4(toneOut(col,gl_FragCoord.xy)*uAlpha,uAlpha);
}`;

const TEX_VS = V + `uniform vec2 uRes; uniform vec4 uCam; uniform float uK; uniform vec4 uDie; out vec2 uv; out vec2 vW;
void main(){ vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1); uv=q; vec2 w=mix(uDie.xy,uDie.zw,q); vW=w; vec2 p=((w-uCam.xy)-uCam.zw)*uK; gl_Position=vec4(p/uRes*2.,0,1);} `;
const TEX_FS = V + `in vec2 uv; in vec2 vW; out vec4 o; uniform sampler2D uTint; uniform vec4 uBox; uniform sampler2D uTex; uniform float uAlpha,uDim,uSheen; uniform vec2 uLight; uniform float uCalm;
${COLOR}${FOCUS}
void main(){ vec3 c=mix(texture(uTex,uv,.25).rgb,texture(uTex,uv,3.2).rgb,uCalm*.42); c=paint(c,texture(uTint,(vW-uBox.xy)/(uBox.zw-uBox.xy)).rgb,.72)*mix(1.,.8,uCalm); vec2 e=min(uv,1.-uv);
  // a slow gleam slides across the die as the view moves
  float g=dot(uv-.5,vec2(.8,-.6))-uLight.x*.5; vec3 fl=film(uv.x*.9+uv.y*.7+uLight.x*.4+uLight.y*.3);
  c+=c*fl*.35*uSheen; c+=fl*vec3(.03,.034,.045)*exp(-g*g*14.)*(.4+uSheen); c*=focus(vW);
  o=vec4(toneOut(c*uDim,gl_FragCoord.xy)*uAlpha,uAlpha);}`;

// wires that are changing, added as light; used where single wires are thinner than a pixel
const GLOW_VS = V + `
layout(location=0) in vec4 a; layout(location=1) in uvec2 b;
uniform vec2 uRes; uniform vec4 uCam; uniform float uK,uGain; uniform sampler2D uState; flat out vec4 vR; flat out float vA;
void main(){ int n=int(b.y); vec2 s=texelFetch(uState,ivec2(n&63,n>>6),0).rg;
  vec2 lo=((a.xy*.5-uCam.xy)-uCam.zw)*uK+uRes*.5, hi=((a.zw*.5-uCam.xy)-uCam.zw)*uK+uRes*.5; vR=vec4(lo,hi); vA=s.y*uGain;
  vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1); vec2 p=mix(floor(lo-.01),ceil(hi+.01),q);
  gl_Position=vA<.004?vec4(2,2,2,1):vec4(p/uRes*2.-1.,0,1); }`;
const GLOW_FS = V + `flat in vec4 vR; flat in float vA; out vec4 o; void main(){ vec2 f=gl_FragCoord.xy; vec2 c=clamp(min(f+.5,vR.zw)-max(f-.5,vR.xy),0.,1.); float k=c.x*c.y*vA; o=vec4(vec3(1.,.90,.68)*k,0.); }`;

// the picture memory: one tile per bit
const CELL_VS = V + `
layout(location=0) in vec4 a; layout(location=1) in uvec2 b; uniform vec2 uRes; uniform vec4 uCam; uniform float uK; uniform sampler2D uState; out vec2 q; flat out float v;
void main(){ int n=int(b.y); v=texelFetch(uState,ivec2(n&63,n>>6),0).r; q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);
  vec2 p=((mix(a.xy,a.zw,q)*.5-uCam.xy)-uCam.zw)*uK; gl_Position=vec4(p/uRes*2.,0,1);} `;
const CELL_FS = V + `in vec2 q; flat in float v; out vec4 o; uniform float uK,uFar,uAlpha;
void main(){ vec2 e=(.5-abs(q-.5))*60.*uK; float s=60.*uK; float inset=max(.055*s,.35); float m=clamp((min(e.x,e.y)-inset)/1.+.5,0.,1.);
  vec3 onC=vec3(1.,.93,.76), offC=vec3(.075,.105,.145);
  float r=length(q-.5); float on=v*mix(.34*exp(-r*r*5.),1.,uFar); float off=(1.-v)*mix(.0,.62,uFar);
  float A=max(on,off)*m; vec3 c=mix(offC,onC,on/max(on+off,.001));
  float base=.55*uFar*(1.-m); o=vec4((c*A+offC*.6*base)*uAlpha,(A+base)*uAlpha);}`;

const BLIT_FS = V + `in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform float uAlpha; void main(){ vec4 c=texture(uTex,uv); o=vec4(c.rgb*uAlpha,uAlpha); }`;

// The deep end: the same rectangles as solids, seen in parallel projection and cut open.
const BOX_VS = V + `
layout(location=0) in vec3 p; layout(location=1) in vec3 nrm; layout(location=2) in vec4 r; layout(location=3) in vec4 z; // z: z0,z1,material,net
uniform vec2 uRes; uniform vec4 uCam; uniform float uK,uCut,uRise; uniform vec2 uTilt; uniform sampler2D uState; uniform vec2 uOver[4]; uniform vec4 uOverNet;
out vec3 vN; out vec3 vP; flat out vec3 vS; out vec3 vL; flat out float vM; flat out vec2 vState; flat out vec4 vR;
void main(){
  vec4 R=r; R.y=max(R.y,uCut); if(z.z<.5) R.y+=.02; float dead=R.y>=R.w?1.:0.;
  vec3 lo=vec3(R.xy,z.x*uRise), hi=vec3(R.zw,z.y*uRise); vec3 w=mix(lo,hi,p);
  vec3 c=vec3((w.xy-uCam.xy)-uCam.zw,w.z);
  float cy=cos(uTilt.y),sy=sin(uTilt.y); vec2 xy=vec2(c.x*cy-c.y*sy,c.x*sy+c.y*cy);
  float ct=cos(uTilt.x),st=sin(uTilt.x); vec3 e=vec3(xy.x,xy.y*ct+c.z*st,xy.y*st-c.z*ct);
  gl_Position=vec4(e.xy*uK/uRes*2.,e.z*.0016,1.); if(dead>.5) gl_Position=vec4(2,2,2,1);
  vN=nrm; vP=w; vS=hi-lo; vL=p; vM=z.z; vR=R;
  int n=int(z.w+.5); vState=texelFetch(uState,ivec2(n&63,n>>6),0).rg;
}`;
const BOX_FS = V + `
in vec3 vN; in vec3 vP; flat in vec3 vS; in vec3 vL; flat in float vM; flat in vec2 vState; flat in vec4 vR; out vec4 o;
uniform float uK,uCut,uHot; uniform vec4 uGate; uniform vec4 uGate2; uniform vec2 uInv; uniform float uTiltK;
${COLOR}
void main(){
  vec3 d=vL*vS, e=min(d,vS-d); float px=1.15/uK;
  float ed = abs(vN.z)>.5 ? min(e.x,e.y) : abs(vN.y)>.5 ? min(e.x,e.z) : min(e.y,e.z);
  int m=int(vM+.5); vec3 c; float line=1.; float rim=0.; if((m==1||m==2)&&abs(vN.x)>.5&&uTiltK>.5) discard;
  // the doped wells have round corners where they are cut
  if((m==1||m==2)&&vN.y<-.5){ vec2 h=vec2(vS.x*.5,vS.z*.5), q=vec2(d.x-h.x,d.z-h.y); float r=min(1.5,h.x*.8); q=abs(vec2(q.x,min(q.y,0.)))-vec2(h.x,h.y)+r; float s=length(max(q,0.))+min(max(q.x,q.y),0.)-r; if(s>0.) discard; ed=max(-s,0.); rim=exp(-ed*2.2); }
  if(m==0) c=lin(vec3(.150,.195,.250));
  else if(m==1) c=lin(vec3(.27,.68,.38)); else if(m==2) c=lin(vec3(.83,.70,.24)); else if(m==3) c=lin(vec3(.88,.24,.19)); else if(m==4) c=lin(vec3(.22,.46,.86)); else if(m==5) c=lin(vec3(.10,.12,.15)); else if(m==6) c=lin(vec3(.36,.30,.20)); else c=lin(vec3(.70,.78,.84));
  if(m>=1&&m<=4) c*=mix(.36,1.08,vState.x);
  if((m==1||m==2)&&vN.y<-.5) c*=.62+.5*rim;
  float L = vN.z>.5?1.: abs(vN.y)>.5?mix(1.,.74,uTiltK) : vN.x<0.?.50:.42;
  if(m==0&&vN.y<-.5){
    // cut face of the silicon: the region under each gate empties of holes as the gate rises
    c*=.80-.55*smoothstep(0.,-11.,vP.z);
    // holes, the missing electrons of p silicon: pushed out of the zone below a gate
    float gone=0.;
    for(int i=0;i<2;i++){ vec4 g=i==0?uGate:uGate2; float vg=i==0?uInv.x:uInv.y; float dx=max(abs(vP.x-g.x)-g.y,0.); float depth=1.3+2.0*vg; float q=length(vec2(dx*.8,vP.z)); float k=smoothstep(depth+.9,depth-.4,q)*vg; c=mix(c,c*.50,k*.85); gone=max(gone,k); }
    { vec2 hp=vP.xz*.72; vec2 id=floor(hp); vec2 jt=vec2(hash(id),hash(id+7.3))*.5+.25; float rr=length(fract(hp)-jt)/.72; float ring=1.-smoothstep(px*.6,px*1.4,abs(rr-.15)); c=mix(c,lin(vec3(.46,.58,.70)),ring*(1.-gone)*.55*smoothstep(-2.6,-3.3,vP.z)*smoothstep(-12.,-4.,vP.z)*smoothstep(1.6,3.2,length((vP.xz-vec2(uGate2.z,-5.7))*vec2(.55,1.)))); }
    // the gathered charge lights the silicon below it
    { float dx=max(abs(vP.x-uGate2.z)-.8,0.); c+=vec3(1.,.52,.16)*uHot*(.55*exp(-length(vec2(dx,vP.z))*1.5)+.13*exp(-length(vec2(dx,vP.z))*.42)); }
    L=1.;
  }
  if(m==0&&vN.z>.5){ c*=mix(1.,.80,uTiltK); }
  // raised parts get a little light from the open side and lose it towards the silicon
  if(m>=3&&m<=5&&abs(vN.z)<.5) c*=mix(.72,1.06,clamp(vP.z/5.,0.,1.));
  c*=L;
  float a=1.-smoothstep(px*.4,px*1.3,ed); if(m!=0) c=mix(c,c*1.9+.02,a*.75);
  if(m>=1&&m<=4) c+=lin(vec3(1.,.93,.76))*vState.y*.35;
  // what lies further back sinks into the dark
  { float far=1.-exp(-max(vP.y-uCut-1.,0.)*.030); c=mix(c,lin(vec3(.075,.105,.145)),far*uTiltK*.94); }
  o=vec4(toneOut(c,gl_FragCoord.xy),1.);
}`;
const DOT_VS = V + `
layout(location=0) in vec4 a; uniform vec2 uRes; uniform vec4 uCam; uniform float uK,uRise,uSize; uniform vec2 uTilt; out float vA;
void main(){ vec3 c=vec3((a.xy-uCam.xy)-uCam.zw,a.z*uRise);
  float cy=cos(uTilt.y),sy=sin(uTilt.y); vec2 xy=vec2(c.x*cy-c.y*sy,c.x*sy+c.y*cy);
  float ct=cos(uTilt.x),st=sin(uTilt.x); vec3 e=vec3(xy.x,xy.y*ct+c.z*st,xy.y*st-c.z*ct);
  gl_Position=vec4(e.xy*uK/uRes*2.,e.z*.0016-.002,1.); gl_PointSize=uSize; vA=a.w; }`;
const DOT_FS = V + `in float vA; out vec4 o; void main(){ vec2 p=(gl_PointCoord-.5)*3.6; float r=length(p)*2.; float a=smoothstep(1.,.76,r)*vA; float h=exp(-r*r*.55)*.20*smoothstep(3.6,2.2,r)*vA; vec3 c=mix(vec3(1.,.96,.82),vec3(.96,.76,.38),smoothstep(-.35,.55,p.y+p.x*.4)); o=vec4(c*a+vec3(1.,.62,.22)*h*(1.-a),a); }`;

export class Renderer {
  constructor(canvas, N, L, small) {
    const gl = this.gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    if (!gl) throw new Error("no webgl2");
    this.canvas = canvas; this.N = N; this.L = L; this.small = small;
    this.par = gl.getExtension("KHR_parallel_shader_compile");
    this.progs = {};
    const P = (name, vs, fs) => {
      const p = gl.createProgram(), mk = (t, s) => { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); return h; };
      const a = mk(gl.VERTEX_SHADER, vs), b = mk(gl.FRAGMENT_SHADER, fs); gl.linkProgram(p); this.progs[name] = { p, a, b, name };
    };
    P("rect", RECT_VS, RECT_FS); P("comp", FULL_VS, COMP_FS); P("tex", TEX_VS, TEX_FS); P("glow", GLOW_VS, GLOW_FS); P("cell", CELL_VS, CELL_FS);
    P("machine", FULL_VS, V + COLOR + MACHINE_FS); P("blit", FULL_VS, BLIT_FS); P("box", BOX_VS, BOX_FS); P("dot", DOT_VS, DOT_FS);
    this.buildRects(); this.buildCells();
    this.stateData = new Uint8Array(STATE_W * 64 * 2);
    this.state = this.tex(STATE_W, 64, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, gl.NEAREST);
    this.pixData = new Uint8Array(256); this.pix = this.tex(16, 16, gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.NEAREST);
    this.buildTint(); this.empty = gl.createVertexArray();
    this.dotBuf = gl.createBuffer(); this.dotVao = gl.createVertexArray(); gl.bindVertexArray(this.dotVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf); gl.bufferData(gl.ARRAY_BUFFER, 4000 * 16, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.res = [0, 0];
  }
  ready() { return !this.par || Object.values(this.progs).every((q) => this.gl.getProgramParameter(q.p, this.par.COMPLETION_STATUS_KHR)); }
  link() {
    const gl = this.gl;
    for (const q of Object.values(this.progs)) {
      if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(q.name + ": " + (gl.getShaderInfoLog(q.a) || "") + (gl.getShaderInfoLog(q.b) || "") + gl.getProgramInfoLog(q.p));
      q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name.replace("[0]", "")] = gl.getUniformLocation(q.p, a.name); }
    }
  }
  tex(w, h, inF, f, t, filter, mip = false) {
    const gl = this.gl, x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
    mip ? gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, inF, w, h) : gl.texImage2D(gl.TEXTURE_2D, 0, inF, w, h, 0, f, t, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return x;
  }
  vao(buf, stride, off) {
    const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.vertexAttribDivisor(0, 1); gl.vertexAttribDivisor(1, 1); this.point(off); return v;
  }
  point(off) { const gl = this.gl; gl.vertexAttribPointer(0, 4, gl.SHORT, false, 12, off); gl.vertexAttribIPointer(1, 2, gl.UNSIGNED_SHORT, 12, off + 8); }
  buildRects() {
    const gl = this.gl, L = this.L, y0 = L.die.y0, h = (L.die.y1 - y0) / BANDS; this.bandH = h;
    const all = L.rects.map((r) => ({ ...r }));
    for (const t of L.transistors) all.push({ layer: t.p ? 7 : CHAN, x0: t.x0, y0: t.y0, x1: t.x1, y1: t.y1, net: t.gate });
    const band = (r) => Math.max(0, Math.min(BANDS - 1, Math.floor((r.y1 - y0) / h)));
    all.forEach((r) => (r.band = band(r)));
    // tall pieces would fall out of their band; they go into band 0 which is always drawn
    all.forEach((r) => { if (r.y1 - r.y0 > h) r.band = -1; });
    const ord = [WELL, NDIFF, PDIFF, CHAN, 7, POLY, METAL, CUT]; const rank = []; ord.forEach((l, i) => (rank[l] = i));
    all.sort((a, b) => a.band - b.band || rank[a.layer] - rank[b.layer]);
    const buf = new ArrayBuffer(all.length * 12), i16 = new Int16Array(buf), u16 = new Uint16Array(buf);
    this.ranges = Array.from({ length: BANDS + 1 }, () => null);
    all.forEach((r, i) => {
      const o = i * 6; i16[o] = r.x0 * 2; i16[o + 1] = r.y0 * 2; i16[o + 2] = r.x1 * 2; i16[o + 3] = r.y1 * 2; u16[o + 4] = r.layer; u16[o + 5] = r.net;
      const R = (this.ranges[r.band + 1] ||= { a: i, b: i, cut: 1e9, wire: 1e9 }); R.b = i + 1;
      if (r.layer === CUT) R.cut = Math.min(R.cut, i); if (r.layer === POLY || r.layer === METAL) R.wire = Math.min(R.wire, i);
    });
    this.rectBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.rectBuf); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    this.rectVao = this.vao(this.rectBuf, 12, 0);
    // the frequently changing wires, thick enough to matter from far away
    const lit = all.filter((r) => (r.layer === METAL || r.layer === POLY) && r.net > 1 && r.net < this.N.names.length && Math.max(r.x1 - r.x0, r.y1 - r.y0) > 12);
    const g = new ArrayBuffer(lit.length * 12), gi = new Int16Array(g), gu = new Uint16Array(g);
    lit.forEach((r, i) => { const o = i * 6; gi[o] = r.x0 * 2; gi[o + 1] = r.y0 * 2; gi[o + 2] = r.x1 * 2; gi[o + 3] = r.y1 * 2; gu[o + 4] = r.layer; gu[o + 5] = r.net; });
    const gb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferData(gl.ARRAY_BUFFER, g, gl.STATIC_DRAW); this.glowVao = this.vao(gb, 12, 0); this.glowN = lit.length;
  }
  // A soft field of colour, one hue for each kind of work, so that the chip reads as a few large areas from far away.
  buildTint() {
    const n = 72, D = this.L.die, A = new Float32Array(n * n * 4), lin = (c) => c.map((v) => Math.pow(v, 2.2)), hue = { red: [0.98, 0.33, 0.25], amber: [1, 0.72, 0.26], green: [0.28, 0.84, 0.50], blue: [0.26, 0.52, 1], sea: [0.20, 0.74, 0.84], plum: [0.70, 0.36, 0.86] };
    for (const k in hue) hue[k] = lin(hue[k]);
    const of = { alu: "red", acc: "amber", res: "amber", ir: "green", rommux: "green", romdec: "sea", pc: "blue", decode: "sea", ptr: "plum", memdec: "blue", xio: "plum", vio: "blue" };
    const put = (x, y, c, w, s) => { const X = ((x - D.x0) / (D.x1 - D.x0)) * n, Y = ((y - D.y0) / (D.y1 - D.y0)) * n; for (let j = Math.max(0, Math.floor(Y - 3 * s)); j < Math.min(n, Y + 3 * s); j++) for (let i = Math.max(0, Math.floor(X - 3 * s)); i < Math.min(n, X + 3 * s); i++) { const g = w * Math.exp(-((i + 0.5 - X) ** 2 + (j + 0.5 - Y) ** 2) / (2 * s * s)), o = (j * n + i) * 4; A[o] += c[0] * g; A[o + 1] += c[1] * g; A[o + 2] += c[2] * g; A[o + 3] += g; } };
    for (const g of this.N.gates) { const p = this.L.gatePos[g.id]; put(p.x + p.w / 2, p.y + 20, hue[of[g.block]] || hue.sea, 1, 2.6); }
    for (const [b, c] of [["rom", "green"], ["xram", "plum"], ["vram", "blue"]]) { const r = this.L.B[b]; for (let y = r.y0 - 60; y < r.y1 + 40; y += 40) for (let x = r.x0 - 100; x < r.x1; x += 40) put(x, y, hue[c], 1.5, 1.3); }
    const d = new Uint8Array(n * n * 4), base = lin([0.34, 0.52, 0.72]);
    for (let i = 0; i < n * n; i++) { const w = A[i * 4 + 3], e = 0.05; for (let k = 0; k < 3; k++) d[i * 4 + k] = 255 * Math.pow((A[i * 4 + k] + base[k] * e) / (w + e), 1 / 2.2); d[i * 4 + 3] = 255; }
    const gl = this.gl; this.tint = this.tex(n, n, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, gl.UNSIGNED_BYTE, d);
  }
  soft(u, o, box) { const gl = this.gl, D = this.L.die; gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.tint); gl.uniform1i(u.uTint, 5); gl.uniform4f(u[box], D.x0, D.y0, D.x1, D.y1); const f = o.focus || [0, 0, 0, 0, 0, 1]; gl.uniform4f(u.uFoc, f[0], f[1], f[2], f[3]); gl.uniform2f(u.uFocK, f[4], f[5]); }
  buildCells() {
    const gl = this.gl, c = this.L.lit, b = new ArrayBuffer(c.length * 12), i = new Int16Array(b), u = new Uint16Array(b);
    c.forEach((r, k) => { const o = k * 6; i[o] = r.x * 2; i[o + 1] = r.y * 2; i[o + 2] = (r.x + r.w) * 2; i[o + 3] = (r.y + r.h) * 2; u[o + 5] = r.net; });
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, b, gl.STATIC_DRAW); this.cellVao = this.vao(buf, 12, 0);
  }
  // Solids around the transistor that is being followed.
  setSolids(view) {
    const gl = this.gl, { x0, x1, y0, y1 } = view, out = [];
    const Z = { [NDIFF]: [-2.5, 0.02], [PDIFF]: [-2.5, 0.02], [POLY]: [0.34, 1.7], [METAL]: [3.6, 5.2], [CUT]: [0, 3.7] };
    const M = { [NDIFF]: 1, [PDIFF]: 2, [POLY]: 3, [METAL]: 4, [CUT]: 5 };
    const pol = this.L.rects.filter((r) => r.layer === POLY && r.x1 > x0 && r.x0 < x1 && r.y1 > y0 && r.y0 < y1);
    for (const r of this.L.rects) {
      if (r.layer === WELL || r.x1 <= x0 || r.x0 >= x1 || r.y1 <= y0 || r.y0 >= y1) continue;
      const z = Z[r.layer].slice(); if (r.layer === CUT && pol.some((p) => p.x0 <= r.x0 && p.x1 >= r.x1 && p.y0 <= r.y0 && p.y1 >= r.y1)) z[0] = 1.6;
      out.push(Math.max(r.x0, x0), Math.max(r.y0, y0), Math.min(r.x1, x1), Math.min(r.y1, y1), z[0], z[1], M[r.layer], r.net);
    }
    for (const t of this.L.transistors) if (t.x1 > x0 && t.x0 < x1 && t.y1 > y0 && t.y0 < y1) out.push(t.x0, t.y0, t.x1, t.y1, 0.02, 0.34, 7, 0); // gate oxide
    out.push(x0, y0, x1, y1, -40, 0, 0, 0);
    if (!this.boxVao) {
      const f = []; const q = (n, a, b, c, d) => [a, b, c, a, c, d].forEach((p) => f.push(...p, ...n));
      q([0, 0, 1], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]); q([0, -1, 0], [0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]);
      q([-1, 0, 0], [0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]); q([1, 0, 0], [1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]);
      const cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(f), gl.STATIC_DRAW);
      this.boxVao = gl.createVertexArray(); gl.bindVertexArray(this.boxVao);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      this.boxBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.boxBuf);
      for (const [l, o] of [[2, 0], [3, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); gl.vertexAttribDivisor(l, 1); }
    }
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.boxBuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.DYNAMIC_DRAW); this.boxN = out.length / 8;
  }
  fbo(texs) { const gl = this.gl, f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); texs.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(texs.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return f; }
  makeG(w, h) { const gl = this.gl, t = [0, 1, 2].map(() => this.tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST)); return { w, h, t, f: this.fbo(t) }; }
  freeG(g) { if (!g) return; g.t.forEach((t) => this.gl.deleteTexture(t)); this.gl.deleteFramebuffer(g.f); }
  resize(w, h) {
    if (w === this.res[0] && h === this.res[1]) return;
    const gl = this.gl; this.res = [w, h]; this.canvas.width = w; this.canvas.height = h;
    this.freeG(this.G); this.G = null;
    if (this.solid) { gl.deleteFramebuffer(this.solid.f); gl.deleteFramebuffer(this.solid.r); gl.deleteRenderbuffer(this.solid.c); gl.deleteRenderbuffer(this.solid.d); gl.deleteTexture(this.solid.t); this.solid = null; }
  }
  use(name, cam, w, h) {
    const gl = this.gl, q = this.progs[name], u = q.u; gl.useProgram(q.p);
    if (u.uRes) gl.uniform2f(u.uRes, w, h);
    if (cam) { const ix = Math.round(cam.x), iy = Math.round(cam.y); if (u.uCam) gl.uniform4f(u.uCam, ix, iy, cam.x - ix, cam.y - iy); if (u.uK) gl.uniform1f(u.uK, cam.k); }
    if (u.uState) { gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.state); gl.uniform1i(u.uState, 7); }
    return u;
  }
  rects(cam, w, h, flat) {
    const gl = this.gl, u = this.use("rect", cam, w, h), L = this.L; gl.uniform1f(u.uFlat, flat);
    gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindVertexArray(this.rectVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.rectBuf);
    const lo = cam.y - h / 2 / cam.k, hi = cam.y + h / 2 / cam.k, B = this.bandH, y0 = L.die.y0;
    this.ranges.forEach((R, i) => {
      if (!R) return;
      if (i) { const b0 = y0 + (i - 1) * B; if (b0 > hi + B || b0 + B < lo) return; }  // a piece belongs to the band of its top edge
      this.point(R.a * 12); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, R.b - R.a);
    });
    gl.blendEquation(gl.FUNC_ADD); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  gbuffer(g, cam, flat) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); gl.viewport(0, 0, g.w, g.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.rects(cam, g.w, g.h, flat);
  }
  composite(g, cam, o) {
    const gl = this.gl, u = this.use("comp", cam, g.w, g.h), D = this.L.die;
    g.t.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u["t" + i], i); });
    gl.uniform1f(u.uPhoto, o.photo); gl.uniform1f(u.uDim, o.dim); gl.uniform1f(u.uAlpha, o.alpha); gl.uniform1f(u.uLinear, o.linear || 0); this.soft(u, o, "uDie");
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // The die from far away: painted once at four times the size it is needed, then shrunk.
  *bakeDie() {
    const gl = this.gl, D = this.L.die, T = this.small ? 1024 : 2048, half = T / 2, S = this.small ? 1024 : 2048;
    this.dieTex = this.tex(T, T, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, true);
    const g = this.makeG(S, S), c = this.tex(S, S, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR, true), cf = this.fbo([c]), df = this.fbo([this.dieTex]);
    const W = D.x1 - D.x0, H = D.y1 - D.y0, k = (2 * S) / Math.max(W, H); this.dieSpan = Math.max(W, H);
    const cx = (D.x0 + D.x1) / 2, cy = (D.y0 + D.y1) / 2;
    for (let i = 0; i < 4; i++) {
      const cam = { x: cx + ((i & 1) - 0.5) * (S / k), y: cy + ((i >> 1) - 0.5) * (S / k), k };
      this.gbuffer(g, cam, 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, cf); gl.viewport(0, 0, S, S); this.composite(g, cam, { photo: 1, dim: 1, alpha: 1, linear: 1 });
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, c); gl.generateMipmap(gl.TEXTURE_2D);
      gl.bindFramebuffer(gl.FRAMEBUFFER, df); gl.viewport((i & 1) * half, (i >> 1) * half, half, half);
      const u = this.use("blit", null, half, half); gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uAlpha, 1); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      yield;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.dieTex); gl.generateMipmap(gl.TEXTURE_2D);
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic"); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 2);
    this.freeG(g); gl.deleteTexture(c); gl.deleteFramebuffer(cf); gl.deleteFramebuffer(df); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  upload() {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, this.state); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, STATE_W, 64, gl.RG, gl.UNSIGNED_BYTE, this.stateData);
    gl.bindTexture(gl.TEXTURE_2D, this.pix); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 16, 16, gl.RED, gl.UNSIGNED_BYTE, this.pixData);
  }
  // o: near (0 to 1, share of the detailed die), photo, dim, light, keys, machine, solid (0 to 1), tilt, yaw, cut, rise
  draw(cam, o) {
    const gl = this.gl, [w, h] = this.res, D = this.L.die; this.upload();
    const blend = () => { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
    const solidOnly = o.solid >= 1;
    if (o.near > 0 && !solidOnly) { this.G ||= this.makeG(w, h); this.gbuffer(this.G, cam, 0); }
    if (o.solid > 0) this.drawSolid(cam, o);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    const inside = cam.x - w / 2 / cam.k > D.x0 && cam.x + w / 2 / cam.k < D.x1 && cam.y - h / 2 / cam.k > D.y0 && cam.y + h / 2 / cam.k < D.y1;
    if (!solidOnly && !(inside && o.near >= 1)) {
      if (!inside) {
        const u = this.use("machine", cam, w, h); gl.disable(gl.BLEND);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.pix); gl.uniform1i(u.uPix, 0);
        gl.uniform4f(u.uKeys, ...o.keys); gl.uniform2f(u.uLight, ...o.light); gl.uniform3f(u.uSig, ...o.signal); gl.uniform4f(u.uDie, D.x0, D.y0, D.x1, D.y1);
        if (u.uPads) gl.uniform2fv(u.uPads, this.padPos ||= new Float32Array(Array.from({ length: 12 }, (_, i) => { const p = this.L.pads[i % this.L.pads.length]; return [p.x, p.y]; }).flat()));
        gl.uniform1f(u.uGlow, o.glow); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      const s = this.dieSpan / 2, cx = (D.x0 + D.x1) / 2, cy = (D.y0 + D.y1) / 2;
      const u = this.use("tex", cam, w, h); blend(); gl.uniform4f(u.uDie, cx - s, cy - s, cx + s, cy + s);
      gl.enable(gl.SCISSOR_TEST); const sx = (x) => Math.round((x - cam.x) * cam.k + w / 2), sy = (y) => Math.round((y - cam.y) * cam.k + h / 2);
      gl.scissor(Math.max(0, sx(D.x0)), Math.max(0, sy(D.y0)), Math.max(1, Math.min(w, sx(D.x1)) - Math.max(0, sx(D.x0))), Math.max(1, Math.min(h, sy(D.y1)) - Math.max(0, sy(D.y0))));
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.dieTex); gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uAlpha, 1); gl.uniform1f(u.uDim, o.dim); gl.uniform1f(u.uSheen, o.sheen); gl.uniform1f(u.uCalm, o.calm); this.soft(u, o, "uBox"); gl.uniform2f(u.uLight, ...o.light);
      gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.SCISSOR_TEST);
    }
    if (o.near > 0 && !solidOnly) {
      blend(); const s = [Math.round((D.x0 - cam.x) * cam.k + w / 2), Math.round((D.y0 - cam.y) * cam.k + h / 2), Math.round((D.x1 - cam.x) * cam.k + w / 2), Math.round((D.y1 - cam.y) * cam.k + h / 2)];
      gl.enable(gl.SCISSOR_TEST); const a = Math.max(0, s[0]), b = Math.max(0, s[1]); gl.scissor(a, b, Math.max(0, Math.min(w, s[2]) - a), Math.max(0, Math.min(h, s[3]) - b));
      this.composite(this.G, cam, { photo: o.photo, dim: o.dim, alpha: o.near, focus: o.focus }); gl.disable(gl.SCISSOR_TEST);
    }
    if (!solidOnly && o.glowWires > 0.01) {
      const u = this.use("glow", cam, w, h); gl.uniform1f(u.uGain, o.glowWires); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.glowVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.glowN);
    }
    if (!solidOnly && o.cells > 0.01) {
      const u = this.use("cell", cam, w, h); gl.uniform1f(u.uFar, o.cellFar); gl.uniform1f(u.uAlpha, o.cells); blend(); gl.bindVertexArray(this.cellVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 256);
    }
    if (o.solid > 0) { blend(); const u = this.use("blit", null, w, h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.solid.t); gl.uniform1i(u.uTex, 0); gl.uniform1f(u.uAlpha, o.solid); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.BLEND); gl.bindVertexArray(null);
  }
  drawSolid(cam, o) {
    const gl = this.gl, [w, h] = this.res;
    if (!this.solid) {
      const s = this.solid = {}, n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), rb = (f, a) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, r); return r; };
      s.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, s.f); s.c = rb(gl.RGBA8, gl.COLOR_ATTACHMENT0); s.d = rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
      gl.activeTexture(gl.TEXTURE0); s.t = this.tex(w, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.NEAREST); s.r = this.fbo([s.t]);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.solid.f); gl.viewport(0, 0, w, h); gl.clearColor(0.075, 0.105, 0.145, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
    let u = this.use("box", cam, w, h); gl.uniform1f(u.uCut, o.cut); gl.uniform1f(u.uRise, o.rise); gl.uniform2f(u.uTilt, o.tilt, o.yaw); gl.uniform4f(u.uGate, ...o.g1); gl.uniform4f(u.uGate2, ...o.g2); gl.uniform1f(u.uHot, o.hot || 0); gl.uniform2f(u.uInv, ...o.inv); gl.uniform1f(u.uTiltK, Math.min(1, o.tilt * 2));
    gl.bindVertexArray(this.boxVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, 24, this.boxN);
    if (o.dots && o.dotA > 0.01) {
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      u = this.use("dot", cam, w, h); gl.uniform1f(u.uRise, o.rise); gl.uniform2f(u.uTilt, o.tilt, o.yaw); gl.uniform1f(u.uSize, Math.max(2, o.dotSize * cam.k) * 3.6);
      gl.bindVertexArray(this.dotVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, o.dots, 0, o.dotN * 4); gl.drawArrays(gl.POINTS, 0, o.dotN); gl.depthMask(true);
    }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.solid.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.solid.r); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  }
}
