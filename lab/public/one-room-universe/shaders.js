// One room and one body. A ray that leaves the box is carried back in by the gluing
// (see space.js); every repeat on screen is the same ray going round again.
import { LX, LY, LZ, HX, HZ, WALL, CEIL, DOOR, SIDE, GLASS } from "./space.js";

const f = (n) => { const s = String(+n.toFixed(5)); return /[.e]/.test(s) ? s : s + "."; };
export const MAXPL = 8;      // paper plane instances per frame
export const LEAVES = 15;
export const DOTS = 48;      // the dotted line a plane leaves in the air
export const DOT0 = 20 + MAXPL * 4;
export const NU = DOT0 + DOTS + LEAVES * 2; // vec4 uniforms

export const VERT = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

const COMMON = (o) => `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec4 U[${NU}];
uniform sampler2D tArt;    // lettering and patterns
uniform sampler2D tLight;  // light bounced onto the six inner faces, 3 x 2 tiles
uniform sampler2D tGlow;   // the same, multiplied by colour and very blurred
#define MAXW ${o.wraps}
${o.body ? "#define BODY" : ""}
const float LX=${f(LX)},LY=${f(LY)},LZ=${f(LZ)},HX=${f(HX)},HZ=${f(HZ)},CEIL=${f(CEIL)};
const vec3 I0=vec3(${f(-HX + WALL)},0.,${f(-HZ + WALL)}), I1=vec3(HX,CEIL,HZ);
const float DW=${f(DOOR.half)},DH=${f(DOOR.h)},SW=${f(SIDE.half)},SH=${f(SIDE.h)};
const vec4 GL=vec4(${f(GLASS.x0)},${f(GLASS.z0)},${f(GLASS.x1)},${f(GLASS.z1)});
const vec3 SUN=normalize(vec3(-.34,1.,.52)); // high and behind you: it lands on hat, shoulders, rug and chair, and leaves the note alone
const vec3 SUNC=vec3(3.7,3.05,2.15);
const vec3 SKY=vec3(7.6,9.2,10.4); // daylight that comes down through the glass along with the sun
const float PI=3.14159265;

// what the last ray found
float hT,hDist; vec3 hP,hN,hTint,hSheen; vec2 hU; int hM,hW; float hK; vec3 hO;

vec2 faceUV(int fc,vec3 p){ vec3 u=(p-I0)/(I1-I0); return fc<2?u.zy:fc<4?u.xz:u.xy; }
vec2 tile(int fc,vec2 u,float n){ u=clamp(u,.5/n,1.-.5/n); return (vec2(float(fc%3),float(fc/3))+u)/vec2(3.,2.); }
vec3 glow(int fc,vec3 p){ return texture(tGlow,tile(fc,faceUV(fc,p),8.)).rgb; }
vec3 lin(vec3 c){ return c*c*(c*.305+.682)+c*.0125; }
#define RGB(r,g,b) lin(vec3(r,g,b)/255.)
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),g=fract(p); g=g*g*(3.-2.*g);
  return mix(mix(h21(i),h21(i+vec2(1,0)),g.x),mix(h21(i+vec2(0,1)),h21(i+1.),g.x),g.y); }

// ---- exact shapes
void take(float t,vec3 n,int m,vec2 u,inout float best){ if(t>1e-4&&t<best){best=t;hN=n;hM=m;hU=u;} }
void box(vec3 ro,vec3 rd,vec3 c,vec3 h,int m,inout float best){
  vec3 iv=1./rd,n=iv*(ro-c),k=abs(iv)*h,a=-n-k,b=-n+k;
  float tn=max(max(a.x,a.y),a.z),tf=min(min(b.x,b.y),b.z);
  if(tn>tf||tn<1e-4||tn>best) return;
  vec3 nn=-sign(rd)*step(a.yzx,a.xyz)*step(a.zxy,a.xyz);
  vec3 q=ro+rd*tn-c; best=tn; hN=nn; hM=m;
  hU=abs(nn.x)>.5?q.zy:abs(nn.y)>.5?q.xz:q.xy;
}
bool aabb(vec3 ro,vec3 rd,vec3 a,vec3 b,float best){
  vec3 iv=1./rd,t0=(a-ro)*iv,t1=(b-ro)*iv,n=min(t0,t1),x=max(t0,t1);
  float tn=max(max(n.x,n.y),n.z),tf=min(min(x.x,x.y),x.z);
  return tf>max(tn,0.)&&tn<best;
}
void frustum(vec3 ro,vec3 rd,float y0,float r0,float y1,float r1,int m,inout float best){
  float k=(r1-r0)/(y1-y0),a0=r0+k*(ro.y-y0),kd=k*rd.y;
  float a=dot(rd.xz,rd.xz)-kd*kd,b=dot(ro.xz,rd.xz)-a0*kd,c=dot(ro.xz,ro.xz)-a0*a0,d=b*b-a*c;
  if(d>0.){ d=sqrt(d); for(int i=0;i<2;i++){ float t=(-b+(i==0?-d:d))/a; float y=ro.y+rd.y*t;
    if(t>1e-4&&t<best&&y>y0&&y<y1){ vec3 q=ro+rd*t; vec3 n=normalize(vec3(q.x,-k*length(q.xz),q.z));
      take(t,dot(n,rd)>0.?-n:n,m,vec2(atan(q.z,q.x),y),best); } } }
  float yc=rd.y<0.?y1:y0,rc=rd.y<0.?r1:r0,t=(yc-ro.y)/rd.y; vec3 q=ro+rd*t;
  if(dot(q.xz,q.xz)<rc*rc) take(t,vec3(0.,-sign(rd.y),0.),m,vec2(length(q.xz)/rc,9.),best);
}
void capsule(vec3 ro,vec3 rd,vec3 pa,vec3 pb,float r,int m,inout float best){
  vec3 ba=pb-pa,oa=ro-pa; float baba=dot(ba,ba),bard=dot(ba,rd),baoa=dot(ba,oa),rdoa=dot(rd,oa),oaoa=dot(oa,oa);
  float a=baba-bard*bard,b=baba*rdoa-baoa*bard,c=baba*oaoa-baoa*baoa-r*r*baba,h=b*b-a*c;
  if(h<0.) return;
  float t=(-b-sqrt(h))/a,y=baoa+t*bard;
  if(y>0.&&y<baba){ vec3 q=oa+rd*t; take(t,(q-ba*y/baba)/r,m,vec2(0.,y),best); return; }
  vec3 oc=y<=0.?oa:ro-pb; b=dot(rd,oc); c=dot(oc,oc)-r*r; h=b*b-c;
  if(h>0.){ t=-b-sqrt(h); take(t,(oc+rd*t)/r,m,vec2(0.),best); }
}

// ---- distance shapes, for the chair and the coat
float sdBox(vec3 p,vec3 b,float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float sdCap(vec3 p,vec3 a,vec3 b,float r){ vec3 pa=p-a,ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.))-r; }
float sdCap2(vec3 p,vec3 a,vec3 b,float r0,float r1){ vec3 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h)-mix(r0,r1,h); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }

const vec3 CHP=vec3(1.4,0.,-1.42); const vec2 CHR=vec2(.819,.574); // chair place, cos and sin of its turn
vec3 toChair(vec3 p){ p-=CHP; return vec3(CHR.x*p.x+CHR.y*p.z,p.y,-CHR.y*p.x+CHR.x*p.z); }
vec3 dirChair(vec3 p){ return vec3(CHR.x*p.x+CHR.y*p.z,p.y,-CHR.y*p.x+CHR.x*p.z); }
vec3 unChair(vec3 p){ return vec3(CHR.x*p.x-CHR.y*p.z,p.y,CHR.y*p.x+CHR.x*p.z); }
// x: distance to cushions, y: distance to wood
vec2 chair(vec3 p){
  vec3 s=p-vec3(0.,.395,.0); s.yz=mat2(.995,-.0998,.0998,.995)*s.yz;
  float cu=sdBox(s,vec3(.30,.075,.31),.055);
  vec3 b=p-vec3(0.,.70,-.33); b.yz=mat2(.956,.292,-.292,.956)*b.yz;
  float bk=sdBox(b,vec3(.30,.30,.07),.055);
  float bt=length(vec2(length(b.xy-vec2(clamp(b.x,-.12,.12),clamp(b.y,-.1,.12))),b.z-.075))-.0; // buttons live in paint
  cu=min(cu,bk);
  vec3 q=vec3(abs(p.x),p.yz);
  float w=sdBox(q-vec3(.365,.565,-.03),vec3(.035,.014,.30),.013);
  w=min(w,sdCap2(q,vec3(.36,.56,.20),vec3(.40,.0,.31),.021,.013));
  w=min(w,sdCap2(q,vec3(.36,.56,-.24),vec3(.40,.0,-.42),.021,.013));
  w=min(w,sdBox(q-vec3(.0,.30,-.02),vec3(.37,.02,.02),.01));
  w=min(w,sdBox(q-vec3(.345,.30,-.03),vec3(.016,.026,.29),.01));
  return vec2(cu,w);
}
#define LEAF0 ${NU - LEAVES * 2}
const vec3 PLP=vec3(-1.5,0.,-1.62);
void plant(vec3 ro,vec3 rd,inout float best){
  ro-=PLP;
  if(!aabb(ro,rd,vec3(-.62,0.,-.56),vec3(.62,1.98,.62),best)) return;
  frustum(ro,rd,.16,.15,.46,.205,20,best);
  capsule(ro,rd,vec3(.12,.17,.12),vec3(.17,.0,.17),.013,10,best);
  capsule(ro,rd,vec3(-.12,.17,.12),vec3(-.17,.0,.17),.013,10,best);
  capsule(ro,rd,vec3(.12,.17,-.12),vec3(.17,.0,-.17),.013,10,best);
  capsule(ro,rd,vec3(-.12,.17,-.12),vec3(-.17,.0,-.17),.013,10,best);
  capsule(ro,rd,vec3(0.,.4,0.),vec3(.03,1.45,.02),.012,22,best);
  for(int i=0;i<${LEAVES};i++){
    vec4 D=U[LEAF0+i],S=U[LEAF0+${LEAVES}+i]; float y=.62+.062*float(i);
    vec3 o=ro-vec3(.012+.0012*float(i),y,.008); vec3 n0=cross(D.xyz,S.xyz);
    for(int k=0;k<2;k++){
      vec3 s=normalize(S.xyz*(k==0?1.:-1.)+n0*.34),n=cross(D.xyz,s); float dn=dot(rd,n),t=-dot(o,n)/dn;
      if(t<1e-4||t>best) continue;
      vec3 q=o+rd*t; float u=dot(q,D.xyz)/D.w,v=dot(q,s);
      if(u<0.||u>1.||v<0.) continue;
      float pet=.16; float w=u<pet?.006:S.w*pow(clamp((u-pet)/(1.-pet),0.,1.),.55)*pow(1.-u,.62)*1.9;
      if(v<w){ best=t; hN=dn>0.?-n:n; hM=21; hU=vec2(u,v/max(w,.001)); hK=float(i); }
    }
  }
}
void still(vec3 ro,vec3 rd,inout float best){
  // chair
  { vec3 o=toChair(ro),d=dirChair(rd);
    if(aabb(o,d,vec3(-.43,0.,-.55),vec3(.43,1.03,.36),best)){
      vec3 iv=1./d,t0=(vec3(-.43,0.,-.55)-o)*iv,t1=(vec3(.43,1.03,.36)-o)*iv,n=min(t0,t1),x=max(t0,t1);
      float t=max(max(max(n.x,n.y),n.z),0.),tf=min(min(min(x.x,x.y),x.z),best);
      for(int i=0;i<44;i++){ vec2 c=chair(o+d*t); float m=min(c.x,c.y); if(m<.0009){ if(t>1e-3){best=t; hM=c.x<c.y?9:10; hN=vec3(0.); hU=vec2(0.);} break; } t+=m; if(t>tf) break; }
    } }
  plant(ro,rd,best);
  // the two door leaves, folded back against the walls
  { vec3 o=ro-vec3(.70,1.09,2.27); vec2 r=vec2(.9877,-.1564); // front door leaf, hinged on the back wall
    vec3 p=vec3(r.x*o.x+r.y*o.z,o.y,-r.y*o.x+r.x*o.z),d=vec3(r.x*rd.x+r.y*rd.z,rd.y,-r.y*rd.x+r.x*rd.z);
    float b0=best; box(p,d,vec3(.655,0.,0.),vec3(.655,1.09,.02),11,best);
    frustum(p.xzy-vec3(1.22,0.,-.06),d.xzy,-.075,.03,-.02,.022,12,best);
    if(best<b0) hN=vec3(r.x*hN.x-r.y*hN.z,hN.y,r.y*hN.x+r.x*hN.z); }
  { vec3 o=ro-vec3(-2.05,1.065,-.64); vec2 r=vec2(.9877,.1564); // side door leaf, on the left wall
    vec3 p=vec3(r.x*o.x+r.y*o.z,o.y,-r.y*o.x+r.x*o.z),d=vec3(r.x*rd.x+r.y*rd.z,rd.y,-r.y*rd.x+r.x*rd.z);
    float b0=best; box(p,d,vec3(0.,0.,-.60),vec3(.02,1.065,.60),13,best);
    frustum(p.yxz-vec3(-.06,0.,-1.1),d.yxz,.02,.022,.075,.03,12,best);
    if(best<b0){ if(hM==12) hN=hN.yxz; hN=vec3(r.x*hN.x-r.y*hN.z,hN.y,r.y*hN.x+r.x*hN.z);} }
  // sideboard and what stands on it
  if(aabb(ro,rd,vec3(-2.0,0.,1.8),vec3(-.78,1.35,2.3),best)){
    box(ro,rd,vec3(-1.4,.47,2.06),vec3(.56,.25,.21),14,best);
    box(ro,rd,vec3(-1.4,.735,2.06),vec3(.585,.015,.225),10,best);
    for(int i=0;i<4;i++){ vec3 c=vec3(i<2?-1.88:-.92,.22,(i&1)==0?1.9:2.24); capsule(ro,rd,c,c+vec3(i<2?-.03:.03,-.22,0.),.014,10,best); }
    float x=-1.86;
    for(int i=0;i<6;i++){ float w=.018+.012*fract(float(i)*.618+.3),h=.12+.035*fract(float(i)*.38+.1); x+=w;
      float b=best; box(ro,rd,vec3(x,.75+h,2.1),vec3(w-.0015,h,.09),15,best); if(best<b) hK=float(i)+.5; x+=w; }
    box(ro,rd,vec3(-1.45,.775,2.07),vec3(.13,.022,.09),16,best);
    frustum(ro-vec3(-1.05,0.,2.07),rd,.75,.075,.93,.045,17,best);
    frustum(ro-vec3(-1.05,0.,2.07),rd,.93,.018,1.04,.026,17,best);
  }
  // lamp
  if(aabb(ro,rd,vec3(1.2,0.,-.0),vec3(2.2,1.8,2.3),best)&&aabb(ro,rd,vec3(1.45,0.,1.55),vec3(2.17,1.75,2.17),best)){
    vec3 o=ro-vec3(1.8,0.,1.85);
    frustum(o,rd,1.30,.255,1.62,.15,18,best);
    capsule(o,rd,vec3(0.,1.36,0.),vec3(.27,.0,.12),.013,10,best);
    capsule(o,rd,vec3(0.,1.36,0.),vec3(-.24,.0,.16),.013,10,best);
    capsule(o,rd,vec3(0.,1.36,0.),vec3(-.02,.0,-.28),.013,10,best);
  }
  // clock, on the front wall
  if(ro.z+rd.z*min(best,20.)<I0.z+.2||ro.z<I0.z+.2){
    vec3 o=ro-vec3(1.27,2.2,I0.z);
    frustum(o.xzy,rd.xzy,-.01,.285,.055,.285,19,best);
    if(hM==19){ hN=hN.xzy; if(hU.y>8.) hU=(o+rd*best).xy/.285; hM=hU.y>8.||abs(hN.z)<.5?12:19; if(abs(hN.z)<.5) hM=23; }
    // note
    float t=(I0.z+.012-ro.z)/rd.z; vec2 q=ro.xy+rd.xy*t-vec2(1.27,1.36); q=mat2(.9990,.0436,-.0436,.9990)*q;
    float cu=.0; if(abs(q.x)<.35&&abs(q.y)<.35&&t>1e-4&&t<best&&rd.z<0.){ best=t; hN=vec3(0.,0.,1.); hM=24; hU=q/.35; }
    capsule(ro,rd,vec3(1.257,1.67,I0.z+.01),vec3(1.257,1.67,I0.z+.03),.014,12,best);
  }
  // poster, on the right wall
  if(ro.x+rd.x*min(best,20.)>I1.x-.1) box(ro,rd,vec3(I1.x-.01,1.5,1.36),vec3(.014,.61,.44),25,best);
  // small picture on the left wall
  if(ro.x+rd.x*min(best,20.)<I0.x+.1) box(ro,rd,vec3(I0.x+.01,1.55,1.42),vec3(.014,.36,.46),26,best);
}

#ifdef BODY
// ---- the one body. Local frame: x right, y up, z backwards.
#define ELR U[7].xyz
#define HAR U[8].xyz
#define ELL U[9].xyz
#define HAL U[10].xyz
#define FTL U[11]
#define FTR U[12]
#define KNL U[13].xyz
#define KNR U[14].xyz
vec3 toHead(vec3 p){ // head turns about the neck
  p-=vec3(0.,1.47,.0); vec4 h=U[16];
  p=vec3(h.x*p.x-h.y*p.z,p.y,h.y*p.x+h.x*p.z);
  p.yz=mat2(h.z,h.w,-h.w,h.z)*p.yz; return p; }
vec3 toHat(vec3 h){ vec3 p=h-vec3(0.,.205+U[7].w,.012); vec4 t=U[17]; p.yz=mat2(t.x,t.y,-t.y,t.x)*p.yz; p.xy=mat2(t.z,t.w,-t.w,t.z)*p.xy; return p; }
float ell(vec3 p,vec3 r){ float k0=length(p/r),k1=length(p/(r*r)); return k0*(k0-1.)/k1; }
float coatD(vec3 p){
  float k=clamp((1.05-p.y)/.58,0.,1.1); p.xz-=U[15].xy*k*k;
  vec3 q=vec3(p.x,p.y,p.z*(1.28-.32*U[6].w*min(k,1.)));
  float a=atan(q.z,q.x),r=length(q.xz);
  // skirt: cone with soft folds and a vent down the back
  float fold=(sin(a*6.+.7)*.6+sin(a*9.-1.3)*.4)*.013*k*k*1.6;
  float R=mix(.158,.282,smoothstep(0.,1.05,k)*.55+.45*k)+fold;
  float sk=(r-R)*.93; float y0=.47+.012*sin(a*3.);
  sk=max(sk,y0-p.y); sk=max(sk,p.y-1.27);
  float ch=sdCap2(q,vec3(0.,1.06,.0),vec3(0.,1.29,.005),.155,.178);
  float sh=sdCap2(vec3(abs(p.x),p.y,p.z*1.12),vec3(0.,1.375,.0),vec3(.155,1.335,.005),.085,.072);
  return smin(smin(sk,ch,.14),sh,.10);
}
float armD(vec3 p){
  float r=smin(sdCap2(p,vec3(.19,1.335,.005),ELR,.066,.055),sdCap2(p,ELR,mix(ELR,HAR,.86),.054,.046),.02);
  float l=smin(sdCap2(p,vec3(-.19,1.335,.005),ELL,.066,.055),sdCap2(p,ELL,mix(ELL,HAL,.86),.054,.048),.02);
  return min(r,l);
}
float shoeD(vec3 p,vec4 f){ vec3 q=p-f.xyz; float c=cos(f.w),s=sin(f.w); q.yz=mat2(c,-s,s,c)*q.yz;
  float d=sdCap2(q*vec3(1.,1.,1.),vec3(0.,.04,.075),vec3(0.,.026,-.135),.047,.05); return max(d,.004-q.y); }
#define THUMB (-1.)
float handsD(vec3 p){ // a mitten on the left, a pinching thumb and finger on the right
  vec3 g=p-HAL; float l=length(g);
  if(l<.16){ vec3 a=normalize(HAL-ELL),b=normalize(cross(a,vec3(.25,.0,1.))); // palm, four fingers, thumb towards the head
    float u=dot(g,a),v=dot(g,b),w=dot(g,cross(a,b)); vec3 m=vec3(u,v,w); l=sdBox(m-vec3(.012,0.,0.),vec3(.038,.036,.016),.015);
    float k=clamp(floor(v/.0185+2.),0.,3.); float fv=(k-1.5)*.0185; l=smin(l,sdCap2(m,vec3(.04,fv,0.),vec3(.098-.006*abs(k-1.),fv*1.45,0.),.0105,.0085),.012);
    l=smin(l,sdCap2(m,vec3(-.005,.026*THUMB,0.),vec3(.044,.066*THUMB,-.006),.0125,.0095),.014); } else l-=.11;
  vec3 q=p-HAR; float r=length(q);
  if(r<.13) r=smin(length(q*vec3(1.12,1.,.86))-.036,min(sdCap2(q,vec3(-.012,.008,-.02),vec3(-.013,.052,-.058),.016,.0125),min(sdCap2(q,vec3(.012,.0,-.024),vec3(.013,.046,-.068),.016,.012),sdCap2(q,vec3(.010,-.018,-.022),vec3(.010,.012,-.072),.016,.013))),.018); else r-=.075;
  return min(l,r); }
float hatD(vec3 t){
  float lip=t.y-.19*t.x*t.x+.16*min(t.z,0.)*min(t.z,0.)*2.-.12*max(t.z,0.)*max(t.z,0.)*2.+.004;
  float br=max(length(vec2(t.x,t.z*.93))-.188,abs(lip)-.006)-.004;
  float cr=sdCap2(vec3(t.x*1.06,t.y,t.z*.94),vec3(0.,-.01,0.),vec3(0.,.062,.0),.114,.093);
  cr=max(cr,-t.y-.005); float pin=length(vec2(t.x,(t.y-.21)*.75))-.062; cr=-smin(-cr,pin,.03);
  vec3 e=t-vec3(.112,.03,.03); e.yz=mat2(.90,-.43,.43,.90)*e.yz; e.xy=mat2(.98,-.2,.2,.98)*e.xy; // feather, right side only
  return min(min(br,cr),ell(e-vec3(0.,.075,0.),vec3(.007,.092,.024))*.8);
}
// your own hat, seen from under it. Only there after it has been knocked over your eyes.
#define MYHAT (U[9].w<.28)
vec3 myHat(vec3 p){ vec3 h=toHead(p); h.y-=U[9].w; return toHat(h); }
float bodyD(vec3 p,bool head){
  float d=min(smin(coatD(p),armD(p),.03),99.);
  d=min(d,handsD(p)*.9);
  if(p.y<.95){
    vec3 hp=vec3(.085,.86,.0);
    float lg=min(sdCap2(p,hp,KNR,.075,.062),sdCap2(p,KNR,FTR.xyz+vec3(0.,.06,.03),.062,.05));
    hp.x=-hp.x; lg=min(lg,min(sdCap2(p,hp,KNL,.075,.062),sdCap2(p,KNL,FTL.xyz+vec3(0.,.06,.03),.062,.05))); d=min(d,max(lg,p.y-.56));
    d=min(d,min(shoeD(p,FTR),shoeD(p,FTL)));
  }
  if(p.y>1.0){
    // tail of the scarf, over the left shoulder and down the back
    vec3 s=p-vec3(-.085,1.40,.075); float dn=clamp(-s.y/.42,0.,1.); s.xz-=U[15].zw*dn*dn; s.z-=.085+.035*dn-.07*(1.-dn)*(1.-dn); s.x+=.045*dn;
    float tl=sdBox(s-vec3(0.,-.19,0.),vec3(.05,.21,.013),.012); d=min(d,tl*.85);
  }
  if(!head&&MYHAT&&p.y>1.4) d=min(d,hatD(myHat(p)));
  if(head&&p.y>1.3){
    vec3 r=p-vec3(0.,1.445,.0); r.y+=r.z*.18; float sc=length(vec2(length(r.xz*vec2(1.,1.08))-.082,r.y*.82))-.048; d=min(d,sc);
    vec3 h=toHead(p);
    float he=ell(h-vec3(0.,.145,-.012),vec3(.098,.132,.112)); he=min(he,sdCap(p,vec3(0.,1.40,0.),vec3(0.,1.52,.0),.056));
    he=min(he,ell(vec3(abs(h.x),h.yz)-vec3(.1,.13,.005),vec3(.016,.032,.022)));
    d=min(d,min(he,hatD(toHat(h))));
  }
  return d;
}
int bodyM(vec3 p,bool head){
  const float e=.007; // a little more than the ray's own tolerance
  if(handsD(p)<e) return 33;
  if(!head&&MYHAT&&p.y>1.4&&hatD(myHat(p))<.012) return 31;
  if(p.y>1.0){
    vec3 s=p-vec3(-.085,1.40,.075); float dn=clamp(-s.y/.42,0.,1.); s.xz-=U[15].zw*dn*dn; s.z-=.085+.035*dn-.07*(1.-dn)*(1.-dn); s.x+=.045*dn;
    if(sdBox(s-vec3(0.,-.19,0.),vec3(.05,.21,.013),.012)<e){ hU=s.xy; return 34; }
  }
  if(head&&p.y>1.3){
    vec3 r=p-vec3(0.,1.445,.0); r.y+=r.z*.18; if(length(vec2(length(r.xz*vec2(1.,1.08))-.082,r.y*.82))-.048<e){ hU=vec2(9.,atan(r.z,r.x)); return 34; }
    if(armD(p)<.012||p.y<1.47&&smin(coatD(p),armD(p),.03)<e) return 30;
    vec3 h=toHead(p),t=toHat(h); hU=t.xz;
    if(hatD(t)<.009){ // felt, or its band, or the feather
      vec3 e3=t-vec3(.112,.03,.03); e3.yz=mat2(.90,-.43,.43,.90)*e3.yz; e3.xy=mat2(.98,-.2,.2,.98)*e3.xy;
      if(ell(e3-vec3(0.,.075,0.),vec3(.007,.092,.024))<e) return 38;
      return length(vec2(t.x,t.z*.93))<.128&&t.y>-.004&&t.y<.034?32:31; }
    if(h.y>.045&&h.z>-.02+.25*max(0.,.10-h.y)&&length(vec3(abs(h.x),h.yz)-vec3(.1,.13,.005))>.034) return 35;
    return 33;
  }
  if(p.y<.95){
    if(min(shoeD(p,FTR),shoeD(p,FTL))<.006) return 37;
    if(smin(coatD(p),armD(p),.03)>.012) return 36;
  }
  return 30;
}
vec3 toLocal(vec3 r,vec4 b){ vec3 q=r-b.xyz; q.z*=b.w; q.y-=U[6].z*smoothstep(.55,1.,q.y); return vec3(U[6].x*q.x+U[6].y*q.z,q.y,-U[6].y*q.x+U[6].x*q.z); }
vec3 dirLocal(vec3 q,float s){ q.z*=s; return vec3(U[6].x*q.x+U[6].y*q.z,q.y,-U[6].y*q.x+U[6].x*q.z); }
vec3 unLocal(vec3 q,float s){ vec3 r=vec3(U[6].x*q.x-U[6].y*q.z,q.y,U[6].y*q.x+U[6].x*q.z); r.z*=s; return r; }
bool isSelf(vec4 b,vec3 eye){ vec3 d=eye-(b.xyz+vec3(0.,1.6,0.)); return dot(d,d)<.09; }
vec4 hB; bool hSelf;
void body(vec3 ro,vec3 rd,vec4 b,vec3 eye,int steps,inout float best){
  vec3 c=b.xyz+vec3(0.,.94,0.),oc=ro-c;
  // upright cylinder around the figure
  float R=max(U[17+1].x,.42),a=dot(rd.xz,rd.xz),h1=dot(oc.xz,rd.xz),h2=dot(oc.xz,oc.xz)-R*R,d=h1*h1-a*h2;
  if(d<0.) return; d=sqrt(d); float t0=(-h1-d)/a,t1=(-h1+d)/a;
  float ya=(-.95-oc.y)/rd.y,yb=(U[18].y-.94-oc.y)/rd.y; t0=max(max(t0,min(ya,yb)),0.); t1=min(min(t1,max(ya,yb)),best);
  if(t0>=t1) return;
  bool self=isSelf(b,eye);
  vec3 o=toLocal(ro,b),dd=dirLocal(rd,b.w); float t=t0+(self?.02:0.);
  if(self&&MYHAT) steps=150;
  for(int i=0;i<steps;i++){ float m=bodyD(o+dd*t,!self); if(m<.0011+.0004*t){ if(t>2e-3){ best=t; hM=30; hB=b; hSelf=self; } return; } t+=m*.86; if(t>t1) return; }
}
void planes(vec3 ro,vec3 rd,vec3 eye,inout float best){
  int n=int(U[18].w);
  for(int i=0;i<${MAXPL};i++){ if(i>=n) break;
    vec4 P=U[20+i*4]; vec3 oc=ro-P.xyz; float b=dot(oc,rd),c=dot(oc,oc)-.05*P.w*P.w; if(b*b<c||(b>0.&&c>0.)) continue;
    vec3 X=U[21+i*4].xyz,Y=U[22+i*4].xyz,Z=U[23+i*4].xyz;
    vec3 o=vec3(dot(oc,X),dot(oc,Y),dot(oc,Z))/P.w,d=vec3(dot(rd,X),dot(rd,Y),dot(rd,Z))/P.w;
    const vec3 N=vec3(0.,0.,-.17),T=vec3(0.,.0,.15);
    for(int k=0;k<4;k++){ float s=k<2?1.:-1.; vec3 a,e;
      if((k&1)==0){ a=vec3(s*.010,.0,.15); e=vec3(s*.118,.026,.15); } else { a=vec3(s*.010,.0,.15); e=vec3(0.,-.062,.15); }
      vec3 e1=a-N,e2=e-N,pv=cross(d,e2); float det=dot(e1,pv); vec3 tv=o-N; float u=dot(tv,pv)/det; if(u<0.||u>1.) continue;
      vec3 qv=cross(tv,e1); float v=dot(d,qv)/det; if(v<0.||u+v>1.) continue; float t=dot(e2,qv)/det;
      if(t>1e-4&&t<best){ best=t; vec3 nl=normalize(cross(e1,e2)); vec3 nn=X*nl.x+Y*nl.y+Z*nl.z; hN=dot(nn,rd)>0.?-nn:nn; hM=39; vec3 l=o+d*t; hU=vec2(l.x,l.z); hK=(k&1)==0?s:0.; hO=vec3(v/(u+v+1e-4),u+v,0.); }
    }
  }
}
void dots(vec3 ro,vec3 rd,inout float best){
  int n=int(U[4].w);
  for(int i=0;i<${DOTS};i++){ if(i>=n) break; vec4 D=U[${DOT0}+i]; vec3 o=D.xyz-ro; float b=dot(o,rd); if(b<0.||b>best) continue;
    float far=hDist+b,r=max(D.w,far*.0012*step(.004,D.w))*smoothstep(.4,1.8,far),k=r*r-dot(o,o)+b*b; if(k<=0.||r<.002) continue;
    best=b; hM=40; hN=normalize(rd*(b-sqrt(k))-o); }
}
#endif

// ---- the ray. Leaves through a door or the glass, comes back in on the other side.
// shadow: true asks only whether the sun in the skylight can be seen.
void tunnel(vec3 ro,vec3 rd,vec3 a,vec3 b,out float t,out int ax){
  vec3 iv=1./rd,x=max((a-ro)*iv,(b-ro)*iv); ax=x.x<x.y?(x.x<x.z?0:2):(x.y<x.z?1:2); t=x[ax]; }
const vec3 TX0=vec3(-HX,0.,-SW),TX1=vec3(I0.x,SH,SW),TY0=vec3(GL.x,CEIL,GL.y),TY1=vec3(GL.z,LY,GL.w),TZ0=vec3(-DW,0.,-HZ),TZ1=vec3(DW,DH,I0.z);
void bars(vec3 ro,vec3 rd,inout float best){
  const float y=2.96;
  box(ro,rd,vec3(-.25,y,(GL.y+GL.w)*.5),vec3(.016,.03,(GL.w-GL.y)*.5),27,best);
  box(ro,rd,vec3(.25,y,(GL.y+GL.w)*.5),vec3(.016,.03,(GL.w-GL.y)*.5),27,best);
  box(ro,rd,vec3(0.,y,.42),vec3(.75,.03,.016),27,best);
}
bool trace(vec3 ro,vec3 rd,bool shadow,int maxw,float tmax){
  rd=rd+vec3(1e-6)*vec3(lessThan(abs(rd),vec3(1e-6))); vec3 iv;
  hTint=vec3(1.); hSheen=vec3(0.); hDist=0.; hM=0; hW=0; int tun=-1;
  for(int i=0;i<MAXW;i++){ if(i>=maxw) break;
    iv=1./rd; vec3 eye=ro-rd*hDist; float t=0.; bool solid=false; int ax,m=0; vec3 n=vec3(0.); vec3 q;
    if(tun>=0){
      if(tun==0) tunnel(ro,rd,TX0,TX1,t,ax); else if(tun==1) tunnel(ro,rd,TY0,TY1,t,ax); else tunnel(ro,rd,TZ0,TZ1,t,ax);
      if(ax!=tun){ solid=true; m=tun==0?28:tun==1?29:8; if(tun!=1&&ax==1&&rd.y<0.) m=7; }
    }
    int out_=-1;
    if(!solid){
      vec3 x=max((I0-ro)*iv,(I1-ro)*iv); ax=x.x<x.y?(x.x<x.z?0:2):(x.y<x.z?1:2); t=x[ax]; q=ro+rd*t;
      bool open=ax==0?(abs(q.z)<SW&&q.y<SH):ax==2?(abs(q.x)<DW&&q.y<DH):(q.x>GL.x&&q.x<GL.z&&q.z>GL.y&&q.z<GL.w);
      if(!open){ solid=true; m=ax==0?(rd.x<0.?3:4):ax==1?(rd.y<0.?6:5):(rd.z<0.?1:2); }
      else { out_=ax; bool far=ax==1?rd.y>0.:rd[ax]<0.;
        if(far){ int a2; float t2; if(ax==0) tunnel(q,rd,TX0,TX1,t2,a2); else if(ax==1) tunnel(q,rd,TY0,TY1,t2,a2); else tunnel(q,rd,TZ0,TZ1,t2,a2);
          t+=t2; if(a2!=ax){ solid=true; m=ax==0?28:ax==1?29:8; ax=a2; if(m!=29&&ax==1&&rd.y<0.) m=7; } } }
    }
    if(solid) n[ax]=-sign(rd[ax]);
    float best=t; hM=m; hN=n; hU=vec2(0.);
    if(tun==1||(out_==1&&rd.y>0.)||(solid&&m==29)) bars(ro,rd,best);
    still(ro,rd,best);
#ifdef BODY
    body(ro,rd,U[5],eye,shadow?26:60,best); if(U[19].w!=0.) body(ro,rd,U[19],eye,shadow?20:60,best);
    planes(ro,rd,eye,best); if(!shadow) dots(ro,rd,best);
#endif
    if(best<t||solid){ hT=best; hDist+=best; hP=ro+rd*best; hW=i; return true; }
    hDist+=t; q=ro+rd*t; hW=i+1;
    if(shadow&&out_==1&&rd.y>0.){ hM=0; return false; }
    // the gluing
    if(out_==0){ float s=sign(rd.x); q.x=-s*HX; q.z=-q.z; rd.z=-rd.z; tun=s>0.?0:-1; }
    else if(out_==2){ float s=sign(rd.z); q.z=-s*HZ; tun=s>0.?2:-1; }
    else { q.y=rd.y>0.?0.:LY; tun=rd.y<0.?1:-1; if(!shadow){ float F=.03+.6*pow(1.-abs(rd.y),4.); hSheen+=hTint*F*glow(rd.y<0.?3:2,ro+rd*t); hTint*=1.-F; } hTint*=mix(vec3(.80,.93,.90),vec3(.97,.99,.985),abs(rd.y)); }
    ro=q; hO=rd; if(hDist>tmax) break;
  }
  hM=0; return false;
}

float sunSeen(vec3 p,vec3 n){
  // cheap test first: does the line towards the sun reach the skylight at all
  float k=(CEIL-p.y)/SUN.y; vec2 q=p.xz+SUN.xz*k; q.y=mod(q.y+HZ,LZ)-HZ;
  if(p.y<CEIL&&(q.x<GL.x-.01||q.x>GL.z+.01||q.y<GL.y-.01||q.y>GL.w+.01)) return 0.;
  // hits are kept by the caller
  bool h=trace(p+n*.004,SUN,true,2,9.); return h?0.:1.;
}

// ---- bounced light
int faceOf(vec3 n){ vec3 a=abs(n); return a.x>a.y&&a.x>a.z?(n.x>0.?1:0):a.y>a.z?(n.y>0.?3:2):(n.z>0.?5:4); }
vec3 wallLight(int fc,vec3 p){ return texture(tLight,tile(fc,faceUV(fc,p),${f(o.lm)})).rgb; }
vec3 ambient(vec3 p,vec3 n){ vec3 a=max(n+.8,0.),b=max(.8-n,0.); a*=a; b*=b; float s=dot(a,vec3(1.))+dot(b,vec3(1.));
  return (glow(1,p)*a.x+glow(0,p)*b.x+glow(3,p)*a.y*1.35+glow(2,p)*b.y+glow(5,p)*a.z+glow(4,p)*b.z)/s; }

vec4 art(vec2 uv,vec4 r,float px,float w){ // r: tile in 1/2048, px: texels per metre, w: metres per pixel
  vec2 p=(r.xy+vec2(uv.x,1.-uv.y)*r.zw)/2048.; return textureLod(tArt,p,clamp(log2(max(px*w,1e-3))+${f(o.lodBias || 0)},0.,7.)); }
float stripe(float x,float half_,float w){ return clamp((half_-abs(x))/w+.5,0.,1.); }

// colour of a surface. e: light it gives off by itself. w: size of a pixel there, in metres
vec3 paint(vec3 p,vec3 n,vec3 rd,float w,out vec3 e){
  e=vec3(0.); int m=hM; vec3 c=vec3(.5);
  if(m==1){ c=RGB(38.,128.,126.); vec2 q=vec2(abs(p.x)-DW,p.y-DH); float d=max(q.x,q.y); c=mix(c,RGB(238.,226.,200.),stripe(d,.085,w)); c*=1.-.30*stripe(d-.085,.004,w); c=mix(c,RGB(238.,226.,200.),stripe(p.y,.10,w)); c*=1.-.3*stripe(p.y-.10,.004,w); }
  else if(m==2){ c=RGB(226.,166.,58.); vec2 q=vec2(abs(p.x)-DW,p.y-DH); float d=max(q.x,q.y); c=mix(c,RGB(238.,226.,200.),stripe(d,.085,w)); c*=1.-.30*stripe(d-.085,.004,w); c=mix(c,RGB(238.,226.,200.),stripe(p.y,.10,w)); c*=1.-.3*stripe(p.y-.10,.004,w); }
  else if(m==3||m==4){ c=RGB(240.,222.,192.); vec2 q=vec2(abs(p.z)-SW,p.y-SH); float d=max(q.x,q.y); c=mix(c,RGB(226.,92.,68.),stripe(d,.085,w)); c*=1.-.25*stripe(d-.085,.004,w); float b=stripe(p.y,.10,w)*step(.085,d); c=mix(c,RGB(238.,226.,200.),b); c*=1.-.25*step(.085,d)*stripe(p.y-.10,.004,w); }
  else if(m==5||m==29){ c=RGB(249.,244.,232.); }
  else if(m==6||m==7){
    // planks run away from you
    float px=p.x/.118+40.; float id=floor(px); float fx=(fract(px)-.5)*.118; float off=h21(vec2(id,3.1))*1.7; float pz=(p.z+off)/1.7+20.; float jd=floor(pz); float fz=(fract(pz)-.5)*1.7;
    float r=h21(vec2(id,jd)); c=mix(RGB(212.,166.,112.),RGB(229.,190.,138.),r); c=mix(c,RGB(200.,146.,96.),.35*step(.82,h21(vec2(jd,id))));
    float g=vn(vec2(p.x*90.+r*40.,p.z*3.+r*9.))*.6+vn(vec2(p.x*210.,p.z*7.+r*5.))*.4; c*=1.-.16*(g-.5)*clamp(.02/w,0.,1.);
    c*=1.-.42*stripe(abs(fx)-.059,.0018,w)*clamp(.006/w,.25,1.); c*=1.-.42*stripe(abs(fz)-.85,.0018,w)*clamp(.006/w,.25,1.);
    vec2 f2=max(vec2(GL.x-p.x,GL.y-p.z),vec2(p.x-GL.z,p.z-GL.w)); float d=max(f2.x,f2.y); if(m==6) c=mix(c,RGB(238.,226.,200.),stripe(d-.02,.035,w));
    vec2 u=(p.xz-vec2(-.02,-1.33))/vec2(1.24,.62)*.5+.5; if(m==6&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.) { vec4 a=art(vec2(u.x,1.-u.y),vec4(4.,900.,1272.,632.),516.,w*pow(max(abs(rd.y),.02),.55)); c=mix(c,a.rgb,a.a); }
  }
  else if(m==8){ c=RGB(238.,226.,200.); }
  else if(m==28){ c=RGB(226.,92.,68.); }
  else if(m==9){ c=RGB(226.,98.,74.); vec3 q=toChair(p); vec3 b=q-vec3(0.,.70,-.33); b.yz=mat2(.956,.292,-.292,.956)*b.yz;
    if(b.y>-.27&&b.z>.03){ vec2 g=vec2(abs(b.x)-.13,abs(b.y)-.12); float d=length(g)-.013; c=mix(c,RGB(150.,52.,44.),clamp(.5-d/w,0.,1.)); } c*=1.-.05*vn(q.xy*260.)*clamp(.004/w,0.,1.); }
  else if(m==10){ c=RGB(158.,96.,56.); }
  else if(m==11){ c=RGB(38.,72.,84.); vec2 q=abs(vec2(hU.x,abs(hU.y)-.52))-vec2(.47,.40); float d=max(q.x,q.y); c*=1.-.35*stripe(d,.006,w); }
  else if(m==13){ c=RGB(226.,92.,68.); vec2 q=abs(vec2(hU.x,abs(hU.y)-.51))-vec2(.42,.39); float d=max(q.x,q.y); c*=1.-.3*stripe(d,.006,w); }
  else if(m==12){ c=RGB(214.,170.,86.); }
  else if(m==14){ c=RGB(196.,136.,84.); float g=vn(vec2(p.x*5.,p.y*70.)); c*=1.-.12*(g-.5)*2.*clamp(.012/w,0.,1.); if(abs(n.z)>.5){ float x=p.x+1.4; if(abs(x)<.53&&abs(p.y-.47)<.225){ if(x>-.17&&x<.17) c=RGB(38.,128.,126.); else if(x>=.17) c=RGB(238.,226.,200.); c*=1.-.6*stripe(abs(x)-.17,.004,w); float k=min(length(vec2(x+.22,p.y-.47)),min(length(vec2(x-.12,p.y-.47)),length(vec2(x-.22,p.y-.47)))); c=mix(c,RGB(60.,40.,30.),clamp(.5-(k-.014)/w,0.,1.)); } } }
  else if(m==15){ int i=int(hK); vec3 cs[6]=vec3[6](RGB(226.,92.,68.),RGB(238.,226.,200.),RGB(38.,72.,84.),RGB(226.,166.,58.),RGB(38.,128.,126.),RGB(238.,226.,200.)); c=n.y>.5?RGB(240.,232.,214.):cs[i]; if(n.z<-.5) c*=1.-.35*stripe(abs(hU.y)-.075,.005,w); }
  else if(m==16){ c=abs(n.y)>.5?RGB(38.,128.,126.):RGB(240.,232.,214.); if(n.z<-.5){ c=RGB(38.,128.,126.); vec2 u=vec2(-hU.x/.26+.5,hU.y/.044+.5); u.x=1.-u.x; vec4 a=art(vec2(1.-u.x,u.y),vec4(1408.,660.,632.,108.),2430.,w); c=mix(c,a.rgb,a.a);} }
  else if(m==17){ c=RGB(38.,72.,84.); }
  else if(m==18){ c=RGB(246.,226.,180.); e=vec3(1.75,1.12,.52)*(.75+.25*smoothstep(1.62,1.3,p.y))*(hU.y>8.?1.6:1.); }
  else if(m==19){ // clock face with real time on it
    vec2 q=hU; c=art(q*.5+.5,vec4(1408.,0.,640.,640.),1122.,w).rgb; float W=w/.285; vec3 ink=RGB(34.,44.,50.); q.y=q.y;
    vec3 an=vec3(U[18].z,U[2].w,U[3].w);
    vec2 d=vec2(sin(an.x),cos(an.x)); float al=dot(q,d),ac=dot(q,vec2(d.y,-d.x)); c=mix(c,ink,stripe(ac,.045,W)*stripe(al-.20,.30,W));
    d=vec2(sin(an.y),cos(an.y)); al=dot(q,d); ac=dot(q,vec2(d.y,-d.x)); c=mix(c,ink,stripe(ac,.032,W)*stripe(al-.32,.44,W));
    d=vec2(sin(an.z),cos(an.z)); al=dot(q,d); ac=dot(q,vec2(d.y,-d.x)); c=mix(c,RGB(222.,78.,54.),stripe(ac,.014,W)*stripe(al-.26,.52,W)); c=mix(c,RGB(222.,78.,54.),clamp(.5-(length(q)-.07)/W,0.,1.)); c=mix(c,RGB(222.,78.,54.),clamp(.5-(length(q-d*.60)-.055)/W,0.,1.)); }
  else if(m==23){ c=RGB(158.,96.,56.); }
  else if(m==20){ c=RGB(244.,236.,220.); if(hU.y>8.) c=RGB(70.,46.,34.); else c=mix(c,RGB(38.,128.,126.),stripe(hU.y-.31-.03*asin(sin(hU.x*7.))*.64,.022,w)); }
  else if(m==21){ float u=hU.x,v=hU.y; float r=fract(hK*.618); c=mix(RGB(36.,104.,76.),RGB(82.,142.,82.),r*r); c=mix(c,c*.72,step(0.,-n.y)*.5); c=mix(c,RGB(176.,196.,122.),stripe(v,.05,.02+w*9.)*.7*(1.-u)); if(u<.16) c=RGB(96.,124.,66.); }
  else if(m==22){ c=RGB(110.,96.,60.); }
  else if(m==24){ vec4 a=art(hU*.5+.5,vec4(0.,0.,768.,768.),1097.,w); c=a.rgb; }
  else if(m==25){ if(n.x<-.5){ vec2 u=vec2(hU.x/.88+.5,hU.y/1.22+.5); c=art(vec2(u.x,u.y),vec4(768.,0.,640.,896.),730.,w).rgb; vec2 q=abs(u-.5)*vec2(.88,1.22)-vec2(.44,.61)+.018; c=mix(c,RGB(158.,96.,56.),clamp(.5+max(q.x,q.y)/w,0.,1.)); } else c=RGB(158.,96.,56.); }
  else if(m==26){ if(n.x>.5){ vec2 u=vec2(-hU.x/.92+.5,hU.y/.72+.5); c=art(u,vec4(1284.,900.,752.,588.),817.,w).rgb; vec2 q=abs(u-.5)*vec2(.92,.72)-vec2(.46,.36)+.018; c=mix(c,RGB(158.,96.,56.),clamp(.5+max(q.x,q.y)/w,0.,1.)); } else c=RGB(158.,96.,56.); }
  else if(m==27){ c=RGB(238.,226.,200.); }
#ifdef BODY
  else if(m==30){ vec3 q=toLocal(p,hB); float k=clamp((1.05-q.y)/.58,0.,1.1); q.xz-=U[15].xy*k*k; c=RGB(236.,174.,54.);
    if(armD(q)>.01){ float bk=step(0.,q.z); if(q.y<.6&&(dot(n,vec3(0.,1.,0.))<-.75||length(q.xz)<.1)) return RGB(150.,52.,48.);
      c*=1.-.45*bk*stripe(q.x,.0028,w)*step(q.y,.86);                                  // vent
      c*=1.-.22*bk*stripe(q.x,.0016,w)*step(.86,q.y);                                  // back seam
      float belt=stripe(q.y-1.035,.026,w)*step(abs(q.x),.105); c=mix(c,RGB(214.,148.,38.),bk*belt); c*=1.-.4*bk*step(abs(q.x),.107)*stripe(abs(q.y-1.035)-.027,.0022,w);
      float bt=length(vec2(abs(q.x)-.082,q.y-1.035))-.013; c=mix(c,RGB(92.,52.,34.),bk*clamp(.5-bt/w,0.,1.));
      float fb=min(length(q.xy-vec2(.03,1.16)),min(length(q.xy-vec2(.03,.98)),length(q.xy-vec2(.03,.80))))-.014; c=mix(c,RGB(92.,52.,34.),(1.-bk)*clamp(.5-fb/w,0.,1.)); c*=1.-.35*(1.-bk)*stripe(q.x+.0,.0022,w);
      c*=1.-.25*stripe(q.y-.51,.002,w);
    } else { float d=min(length(q-HAR),length(q-HAL)); c=mix(c,RGB(214.,148.,38.),stripe(d-.075,.020,w)); c*=1.-.35*stripe(d-.096,.0016,w); }
    c*=1.-.05*vn(q.xy*vec2(300.,300.))*clamp(.004/w,0.,1.); }
  else if(m==31){ c=RGB(32.,66.,78.); }
  else if(m==32){ c=RGB(238.,226.,200.); }
  else if(m==33){ c=RGB(232.,170.,132.); }
  else if(m==34){ c=RGB(224.,86.,62.); float s=hU.x>5.?1.-smoothstep(.0,.01,abs(fract(hU.y*1.9)-.5)-.13):stripe(abs(hU.y+.33)-.022,.008,w); c=mix(c,RGB(244.,226.,192.),s*(hU.x>5.?0.:1.)); if(hU.x<5.&&hU.y<-.375) c*=.72+.28*step(.4,fract(hU.x*70.)); }
  else if(m==35){ c=RGB(86.,48.,32.); }
  else if(m==36){ c=RGB(48.,60.,72.); }
  else if(m==37){ vec3 q=toLocal(p,hB); c=RGB(122.,62.,40.); if(n.y<-.7||q.y<.012){ vec4 F=q.x>0.?FTR:FTL; vec3 s=q-F.xyz; c=RGB(214.,166.,112.); float heel=step(.018,s.z); c=mix(c,RGB(62.,40.,34.),heel*step(.03,s.z)); c*=1.-.35*(1.-heel)*smoothstep(.35,.5,abs(fract(s.z*42.)-.5))*step(abs(s.x),.034)*step(s.z,-.05); } }
  else if(m==38){ c=RGB(226.,92.,68.); }
  else if(m==39){ c=RGB(250.,246.,236.); if(hK>.5){ c=mix(c,RGB(224.,86.,62.),stripe(hO.x-.66,.10,.01+w*8.)); } c*=1.-.12*stripe(hO.x-.33,.006,.004+w*8.); }
  else if(m==40){ c=vec3(.0); e=vec3(1.02,.92,.72)*.95; }
#endif
  return c;
}

vec3 normalAt(){
  if(hM==9||hM==10&&dot(hN,hN)<.5){ vec3 q=toChair(hP); vec2 k=vec2(1,-1); float e=.0012; vec3 n=vec3(0.);
    #define CH(v) min(chair(v).x,chair(v).y)
    n=k.xyy*CH(q+k.xyy*e)+k.yyx*CH(q+k.yyx*e)+k.yxy*CH(q+k.yxy*e)+k.xxx*CH(q+k.xxx*e); return unChair(normalize(n)); }
#ifdef BODY
  if(hM==30){ vec3 q=toLocal(hP,hB); vec2 k=vec2(1,-1); float e=.0016; bool h=!hSelf;
    vec3 n=normalize(k.xyy*bodyD(q+k.xyy*e,h)+k.yyx*bodyD(q+k.yyx*e,h)+k.yxy*bodyD(q+k.yxy*e,h)+k.xxx*bodyD(q+k.xxx*e,h));
    hM=bodyM(q,h); return unLocal(n,hB.w); }
#endif
  return normalize(hN);
}
// light of a surface point: sun, bounced light, and small dark corners
vec3 shade(vec3 rd,float pix,int bounces,out vec3 nrm){
  vec3 n=normalAt(); nrm=n; vec3 p=hP; int m=hM; float dist=hDist,w=max(dist*pix/max(abs(dot(n,rd)),.12),1e-4);
  vec3 e; vec3 c=paint(p,n,rd,w,e); vec3 tint=hTint; int wr=hW; int sm=m;
#ifdef BODY
  vec4 b=hB;
#endif
  vec3 amb; bool flat_=(m>=1&&m<=6);
  if(flat_) amb=wallLight(faceOf(-n),p); else if(m==19||m==24||m==25||m==26) amb=wallLight(m==25?1:m==26?0:4,p); else amb=ambient(p,n);
  float ao=1.;
  if(m==9||(m==10&&p.x>.8&&p.z<0.)){ vec3 q=toChair(p),nl=dirChair(n); float a=0.,s=1.; for(int i=1;i<4;i++){ float h=.045*float(i); vec2 k=chair(q+nl*h); a+=(h-min(k.x,k.y))*s; s*=.6; } ao*=clamp(1.-3.2*a,.25,1.); ao*=.55+.45*smoothstep(0.,.5,p.y+max(n.y,0.)); }
  else if(m==21) ao*=.55+.45*smoothstep(.0,.45,hU.x);
#ifdef BODY
  // the body darkens what it stands near
  if(m<30||m==39){ for(int i=0;i<2;i++){ vec4 B2=i==0?U[5]:U[19]; if(B2.w==0.) continue; vec3 q=toLocal(p,B2); float d2=dot(q.xz,q.xz); if(d2<1.&&q.y<1.9){
      vec3 nl=dirLocal(n,B2.w); float a=0.; if(m==6||m==7){ float fr=length((q.xz-FTR.xz)*vec2(1.3,.8)),fl=length((q.xz-FTL.xz)*vec2(1.3,.8)); a=.62*exp(-fr*fr*60.-FTR.y*14.)+.62*exp(-fl*fl*60.-FTL.y*14.)+.38*exp(-d2*7.); }
      else { vec3 v=vec3(0.,clamp(q.y,.5,1.6),0.)-q; float l=length(v); a=.10*max(dot(nl,v/l),0.)/(l*l+.12); } ao*=1.-clamp(a,0.,.85); } } }
  else { vec3 q=toLocal(p,b),nl=dirLocal(n,b.w); float a=0.,s=1.; for(int i=1;i<4;i++){ float h=.035*float(i); a+=(h-bodyD(q+nl*h,true))*s; s*=.65; } ao*=clamp(1.-3.4*a,.22,1.); if(m!=37) ao*=.62+.38*smoothstep(.1,.9,p.y); }
#endif
  float nl=dot(n,SUN); float sun=0.; bool two=m==21||m==39;
  if(two) nl=nl>0.?nl:nl*-.55;
  if(nl>0.&&bounces>0&&m!=40){ sun=sunSeen(p,two?(dot(n,SUN)>0.?n:-n):n)*nl; }
  if(m==18) sun*=.3;
  hTint=tint; hW=wr; hM=sm; hDist=dist; hP=p;
  amb+=vec3(.06,.08,.10);
  return c*(SUNC*sun+amb*ao)+e;
}
`;

// The light that bounces round the room, gathered on the six inner faces.
export const bakeFS = (lm) => COMMON({ wraps: 4, body: false, lm }) + `
uniform vec2 uB; // pass number, weight of this pass
layout(location=0) out vec4 o0;
vec3 cosDir(vec3 n,vec2 r){ float a=6.2831853*r.x,z=1.-2.*r.y; vec3 s=vec3(sqrt(max(0.,1.-z*z))*vec2(cos(a),sin(a)),z); return normalize(n+s*.999); }
void main(){
  ivec2 px=ivec2(gl_FragCoord.xy); int N=${lm}; int fc=(px.x/N)+3*(px.y/N); vec2 u=(vec2(px%N)+.5)/float(N);
  vec3 p,n=vec3(0.); float s=(fc&1)==0?0.:1.;
  if(fc<2){ p=vec3(s,u.y,u.x); n.x=1.-2.*s; } else if(fc<4){ p=vec3(u.x,s,u.y); n.y=1.-2.*s; } else { p=vec3(u.x,u.y,s); n.z=1.-2.*s; }
  p=mix(I0,I1,p)+n*.003;
  vec3 sum=vec3(0.); uvec2 z=uvec2(px)*uvec2(1664525u,22695477u)+1013904223u; z.x+=z.y*1664525u; z.y+=z.x*1664525u; z^=z>>16u; z.x+=z.y*1664525u; z.y+=z.x*1664525u; z^=z>>16u; vec2 h0=vec2(z&0xffffu)/65536.;
  for(int i=0;i<4;i++){ float k=uB.x*4.+float(i); vec2 r=fract(h0+k*vec2(.7548776662,.5698402910));
    vec3 d=cosDir(n,r); if(trace(p,d,true,4,20.)){ vec3 q; sum+=min(hTint*shade(d,.02,1,q),vec3(5.)); } else sum+=SKY*(hM==0?1.:.2); }
  o0=vec4(mix(texelFetch(tLight,px,0).rgb,sum/4.,uB.y),1.);
}`;

export const blurFS = (lm) => COMMON({ wraps: 1, body: false, lm }) + `
layout(location=0) out vec4 o0;
void main(){ // 8 x 8 per face: how bright each part of the room looks from inside
  ivec2 px=ivec2(gl_FragCoord.xy); int fc=(px.x/8)+3*(px.y/8); vec2 c=(vec2(px%8)+.5)/8.; vec3 sum=vec3(0.); float ws=0.;
  hDist=1.; hW=0;
  for(int j=0;j<6;j++) for(int i=0;i<6;i++){ vec2 u=clamp(c+(vec2(i,j)-2.5)*.055,.01,.99); vec3 p,n=vec3(0.); float s=(fc&1)==0?0.:1.;
    if(fc<2){ p=vec3(s,u.y,u.x); n.x=1.-2.*s; } else if(fc<4){ p=vec3(u.x,s,u.y); n.y=1.-2.*s; } else { p=vec3(u.x,u.y,s); n.z=1.-2.*s; }
    p=mix(I0,I1,p); hM=fc==0?3:fc==1?4:fc==2?6:fc==3?5:fc==4?1:2; vec3 e,col=paint(p,n,-n,.06,e);
    bool open=fc<2?(abs(p.z)<SW&&p.y<SH):fc<4?(p.x>GL.x&&p.x<GL.z&&p.z>GL.y&&p.z<GL.w):(abs(p.x)<DW&&p.y<DH);
    float nl=max(dot(n,SUN),0.); int keep=hM; vec3 L=wallLight(fc,p); if(nl>0.&&!open) L+=SUNC*nl*sunSeen(p,n); hM=keep;
    if(open){ col=vec3(.52,.50,.44); }
    sum+=col*L; ws+=1.; }
  o0=vec4(sum/ws,1.);
}`;

const VIEW = `
uniform sampler2D tPrev;
layout(location=0) out vec4 o0;
vec3 tone(vec3 c){ c*=U[1].w*vec3(.94,1.,1.10); float m=max(c.r,max(c.g,c.b)),k=m*(1.+m*.16)/(1.+m*.72); if(k>.72) k=.72+.28*(1.-exp((.72-k)/.28)); c=mix(c*(1.+c*.16)/(1.+c*.72),c*k/max(m,1e-4),.7); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.12-.34*smoothstep(.30,.95,l)); c=max(c,0.); return pow(c,vec3(1./2.2)); }
vec3 look(vec2 fc,out float key){
  vec2 s=(fc*2.-U[0].xy)/U[0].y; float th=U[0].z; vec3 rd=normalize(s.x*th*U[2].xyz+s.y*th*U[3].xyz+U[4].xyz); vec3 n; vec3 c;
  const vec3 FOG=vec3(.92,.80,.60); float fog=1.;
  if(trace(U[1].xyz,rd,false,int(U[0].w),60.)){ int m=hM; vec3 sheen=hSheen; c=hTint*shade(rd,2.*th/U[0].y,1,n)+sheen; fog=1.-exp(-pow(hDist*.030,1.6)); key=fract(float(hM)*.137+float(hW)*.271+dot(n,vec3(.31,.17,.23))); key=.02+.96*key; }
  else { c=vec3(0.); key=0.; }
  c=mix(c,FOG*mix(vec3(1.),hTint,.6),fog); return tone(c); }
`;
export const viewFS = (o) => COMMON({ body: true, ...o }) + VIEW + `
void main(){ float k; vec3 c=look(gl_FragCoord.xy,k); o0=vec4(c,k); }`;

// Second pass: only pixels on an edge are looked at again, with more rays.
export const edgeFS = (o) => COMMON({ body: true, ...o }) + VIEW + `
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),mx=ivec2(U[0].xy)-1; vec4 c=texelFetch(tPrev,p,0);
  vec4 a=texelFetch(tPrev,min(p+ivec2(1,0),mx),0),b=texelFetch(tPrev,max(p-ivec2(1,0),ivec2(0)),0),d=texelFetch(tPrev,min(p+ivec2(0,1),mx),0),e=texelFetch(tPrev,max(p-ivec2(0,1),ivec2(0)),0);
  float k=max(max(abs(a.a-c.a),abs(b.a-c.a)),max(abs(d.a-c.a),abs(e.a-c.a)));
  vec3 g=max(max(abs(a.rgb-c.rgb),abs(b.rgb-c.rgb)),max(abs(d.rgb-c.rgb),abs(e.rgb-c.rgb))); float l=max(g.r,max(g.g,g.b));
  vec3 o=c.rgb;
  if(l>.085||(k>.02&&l>.026)){ float q; vec2 f=gl_FragCoord.xy; const vec2 A[4]=vec2[4](vec2(.375,.125),vec2(-.125,.375),vec2(-.375,-.125),vec2(.125,-.375));
    for(int i=0;i<${o.aa - 1};i++) o+=look(f+A[i],q); o/=${o.aa}.; }  // one call in a loop: four would take the driver four times as long to compile
  // paper: a very light grain, and dither so nothing bands
  uvec2 z=uvec2(gl_FragCoord.xy); uint n=z.x*1664525u^z.y*22695477u; n=(n^(n>>15u))*2246822519u; n=(n^(n>>13u))*3266489917u; n^=n>>16u; float g1=float(n&0xffffu)/65535.,g2=float(n>>16u)/65535.; o+=(g1+g2-1.)*.0125;
  vec2 v=gl_FragCoord.xy/U[0].xy-.5; o*=1.-.16*dot(v,v);
  o0=vec4(o,1.);
}`;

// takes the last grain out of the gathered light without smearing the corners
export const smoothFS = (lm) => `#version 300 es
precision highp float; precision highp sampler2D; uniform sampler2D tPrev; layout(location=0) out vec4 o0;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy),a=(p/${lm})*${lm},b=a+${lm - 1}; vec3 c=texelFetch(tPrev,p,0).rgb,s=vec3(0.); vec3 m=vec3(0.); float n=0.;
  for(int j=-1;j<2;j++) for(int i=-1;i<2;i++) m+=texelFetch(tPrev,clamp(p+ivec2(i,j),a,b),0).rgb/9.; float l=dot(m,vec3(.33));
  for(int j=-4;j<5;j++) for(int i=-4;i<5;i++){ vec3 q=texelFetch(tPrev,clamp(p+ivec2(i,j),a,b),0).rgb; float d=(dot(q,vec3(.33))-l)/(l+.02),w=exp(-float(i*i+j*j)*.07-d*d*16.); s+=q*w; n+=w; }
  o0=vec4(s/n,1.); }`;
