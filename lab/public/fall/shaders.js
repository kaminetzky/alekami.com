// All GLSL. Three jobs: bake the sky once, draw the view, grade it.

import { NX, NY, PHI_MAX } from "./physics.js";

export const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube;
`;

const NOISE = `
uint hash(uvec3 v){ v = v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v.x^v.z; }
float h1(ivec3 p){ return float(hash(uvec3(p+4096))>>8u)/16777216.; }
float vnoise(vec3 p){ ivec3 i=ivec3(floor(p)); vec3 f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h1(i),h1(i+ivec3(1,0,0)),f.x),mix(h1(i+ivec3(0,1,0)),h1(i+ivec3(1,1,0)),f.x),f.y),
             mix(mix(h1(i+ivec3(0,0,1)),h1(i+ivec3(1,0,1)),f.x),mix(h1(i+ivec3(0,1,1)),h1(i+ivec3(1,1,1)),f.x),f.y),f.z); }
`;

// The unlensed sky: r = glow of unresolved stars, g = how much light the dust lets through.
export const SKY = HEAD + NOISE + `
uniform int uFace; uniform float uSize; out vec4 o;
float fbm(vec3 p, int n){ float a=.5,s=0.,t=0.; for(int i=0;i<n;i++){ s+=a*vnoise(p); t+=a; p=p.yzx*2.03+vec3(17.1,3.7,9.2); a*=.55; } return s/t; }
void main(){
  vec2 q = gl_FragCoord.xy/uSize*2.-1.; vec3 d;
  if(uFace==0) d=vec3(1.,-q.y,-q.x); else if(uFace==1) d=vec3(-1.,-q.y,q.x);
  else if(uFace==2) d=vec3(q.x,1.,q.y); else if(uFace==3) d=vec3(q.x,-1.,-q.y);
  else if(uFace==4) d=vec3(q.x,-q.y,1.); else d=vec3(-q.x,-q.y,-1.);
  d = normalize(d);
  vec3 n = normalize(vec3(.38,.55,.74));                    // pole of the dusty plane
  vec3 w = vec3(fbm(d*2.1+7.,5),fbm(d*2.1+31.,5),fbm(d*2.1+53.,5))-.5;
  float h = dot(d,n)+w.x*.22;
  float band = exp(-h*h*9.);                               // the crowded plane
  float core = exp(-h*h*46.);
  float clouds = fbm(d*3.2+w*1.7,7);
  float fine = fbm(d*9.+w*3.,6);
  float ridge = 1.-abs(2.*fbm(d*4.3+w*2.4+90.,7)-1.);
  float glow = .03 + .74*band*pow(clouds*1.5,2.6) + .05*smoothstep(.45,.8,clouds);
  float dust = core*smoothstep(.35,.72,clouds*.55+fine*.25+ridge*.3)*3.6
             + band*smoothstep(.74,.97,ridge)*1.9 + smoothstep(.55,.8,fine*.4+clouds*.6)*.9;
  float t = exp(-dust);
  o = vec4(sqrt(clamp(glow*(.75+.5*fine)*mix(.12,1.,t),0.,1.)), sqrt(t), 0., 1.);
}`;

// Tileable noise for the gas: four independent fields.
export const GASNOISE = HEAD + `
uniform float uSize; out vec4 o;
uint hash(uvec3 v){ v = v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v.x^v.z; }
float h(ivec2 p, int per, int s){ p=((p%per)+per)%per; return float(hash(uvec3(p,s*977+per))>>8u)/16777216.; }
float vn(vec2 p, int per, int s){ ivec2 i=ivec2(floor(p)); vec2 f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h(i,per,s),h(i+ivec2(1,0),per,s),f.x),mix(h(i+ivec2(0,1),per,s),h(i+ivec2(1,1),per,s),f.x),f.y); }
float f(vec2 u, int base, int s){ float a=.5,t=0.,r=0.; for(int i=0;i<6;i++){ r+=a*vn(u*float(base),base,s+i); t+=a; a*=.56; base*=2; } return r/t; }
void main(){ vec2 u=gl_FragCoord.xy/uSize;
  o=vec4(f(u,4,1),1.-abs(2.*f(u,5,11)-1.),f(u,8,21),f(u,3,31)); }`;

export const SCENE = HEAD + `
uniform sampler2D uRays, uEnds, uBB, uGasN, uFlow; uniform samplerCube uSky;
uniform vec2 uRes, uShift; uniform mat3 uCam;   // columns: right, up, forward
uniform float uScale;                           // stereographic units per pixel
uniform float uR, uEdge, uNow, uStarPx, uSkyLod, uGain, uFine; uniform vec3 uUp; uniform int uSheets;
out vec4 o;
const float PI=3.14159265; const float NX=${NX}.; const float NY=${NY}.; const float PM=${PHI_MAX};

uint hash(uvec3 v){ v = v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v.x^v.z; }

// light of a black body, exact under any Doppler or gravitational shift: the shifted
// spectrum of a body at T is the spectrum of a body at g T
vec3 bb(float T){ float x=log2(max(T,500.)/500.)/8.; vec3 c=texture(uBB,vec2(min(x,1.)*(511./512.)+.5/512.,.5)).rgb; return x>1.?c*exp2((x-1.)*8.):c; }

// state of the ray in column x after sweeping phi: u, du/dphi, travel time
vec4 along(float x, float phi, float base, out float dT){
  float y=sqrt(phi/PM)*(NY-1.); int j=int(min(floor(y),NY-2.));
  float p0=PM*float(j*j)/((NY-1.)*(NY-1.)), p1=PM*float((j+1)*(j+1))/((NY-1.)*(NY-1.)); float h=p1-p0, q=(phi-p0)/h;
  float xx=x*(NX-1.); int i=int(min(floor(xx),NX-2.)); float f=xx-float(i); i+=int(base);
  vec3 a=mix(texelFetch(uRays,ivec2(i,j),0).xyz,texelFetch(uRays,ivec2(i+1,j),0).xyz,f);
  vec3 b=mix(texelFetch(uRays,ivec2(i,j+1),0).xyz,texelFetch(uRays,ivec2(i+1,j+1),0).xyz,f);
  float q2=q*q,q3=q2*q;
  float u=(2.*q3-3.*q2+1.)*a.x+(q3-2.*q2+q)*h*a.y+(3.*q2-2.*q3)*b.x+(q3-q2)*h*b.y;
  float v=((6.*q2-6.*q)*(a.x-b.x))/h+(3.*q2-4.*q+1.)*a.y+(3.*q2-2.*q)*b.y;
  float du=mix(texelFetch(uRays,ivec2(i+1,j),0).x-texelFetch(uRays,ivec2(i,j),0).x,texelFetch(uRays,ivec2(i+1,j+1),0).x-texelFetch(uRays,ivec2(i,j+1),0).x,q)*(NX-1.);
  dT=mix(texelFetch(uRays,ivec2(i+1,j),0).z-texelFetch(uRays,ivec2(i,j),0).z,texelFetch(uRays,ivec2(i+1,j+1),0).z-texelFetch(uRays,ivec2(i,j+1),0).z,q)*(NX-1.);
  return vec4(u,v,mix(a.z,b.z,q),du);
}

// one thin layer of gas: returns light and opacity
vec4 gasAt(float r, float az, float te, float g, float cosi, float dr, float dtime, float layer){
  float fx=sqrt(min(r/40.,.9999))*1023.; int fi=int(fx); vec2 fl=mix(texelFetch(uFlow,ivec2(fi,0),0).xy,texelFetch(uFlow,ivec2(fi+1,0),0).xy,fx-float(fi));   // swirl and time since r=40 along the flow
  float a0=(az-fl.x)/(2.*PI), t0=(te-fl.y);
  float x=max(6./r-1.,0.), fallv=pow(x,1.5)/3.;
  float k=layer*.045, tex=log2(max((dr/(.03+fallv)+dtime)*640.,1e-4))-.7;   // texels crossed by one pixel, per unit of period
  vec4 n1=textureLod(uGasN,vec2(a0,t0/150.+k),max(tex-7.2,0.));
  vec4 n2=textureLod(uGasN,vec2(a0*2.+k,t0/47.+k*.7),max(tex-5.5,0.));
  vec4 n3=textureLod(uGasN,vec2(a0*5.+k*3.,t0/21.+k),max(tex-4.4,0.));
  vec4 n4=textureLod(uGasN,vec2(a0*3.+k*2.,t0/8.+.4),max(tex-3.,0.));
  float big=smoothstep(.36,.66,n1.x*.6+n2.w*.4);
  // threads: ridges of the noise, drawn out along the flow by the shear
  float th1=pow(n2.y,7.), th2=pow(n3.y,6.), th3=pow(n4.y,5.);
  float knot=smoothstep(.45,.8,n4.z)*th2;
  float d=.004+big*(.02+3.6*th1+1.8*th2*n2.z+1.6*th3)+1.6*knot;
  // close to the end of the plunge the threads are pulled apart, so finer ones have to carry the texture
  vec4 n5=textureLod(uGasN,vec2(a0*17.+k*5.,t0/6.+k),max(tex-2.6,0.));
  float deep=smoothstep(4.6,2.4,r); d=mix(d,(.004+big*.5+.12)*(pow(n5.y,5.)*2.4+pow(n3.y,5.)*1.8+.05)*(.3+1.4*n5.x),deep*.8);
  d*=.12+3.4*pow(n3.x*n1.z*2.,1.6);
  // column density from mass conservation in the plunge, smooth disc outside
  float col=1./(1.+fallv*14.)*pow(6./max(r,1.2),.8);
  col*=smoothstep(26.,8.,r);
  float tau=1.5*d*col;
  tau*=min(1./max(cosi,.12),4.5);
  float al=1.-exp(-tau);
  float T=6900.*pow(6./max(r,3.),.5)*(.74+.40*n2.x+.30*min(th1+th2+knot,1.));
  return vec4(bb(T*g)*al,al);
}

vec3 starLayer(vec3 U, vec3 s, vec3 t, vec3 bn, float Phi, float dPhi, float sth, float g, float px, float N, int seed, float dens, float flux){
  vec3 a=abs(s); vec2 q; int face; float ma;
  if(a.x>=a.y&&a.x>=a.z){ face=s.x>0.?0:1; ma=a.x; q=s.yz/ma; }
  else if(a.y>=a.z){ face=s.y>0.?2:3; ma=a.y; q=s.zx/ma; }
  else { face=s.z>0.?4:5; ma=a.z; q=s.xy/ma; }
  q=atan(q)*(4./PI);
  vec2 cell=(q*.5+.5)*N; ivec2 ic=ivec2(floor(cell));
  float sPhi=sin(Phi), stretch=abs(sPhi)/max(sth,1e-4);
  float sig=.62*max(px,uStarPx);
  float foot=3.*sig*max(dPhi,stretch)*N/(PI*.5);              // source footprint in cells
  float keep=1.-smoothstep(.22,.6,foot);
  float mu=min(1./max(dPhi*stretch,1e-4),40.);
  vec3 mean=bb(5200.*g)*flux*dens*2.2*(N*N*6./(4.*PI));
  vec3 sum=mean*(1.-keep);
  if(keep<=0.) return sum;
  float cp=dot(s,U);
  for(int k=0;k<4;k++){
    ivec2 c=ic+ivec2(k&1,k>>1)-ivec2(fract(cell.x)<.5?1:0,fract(cell.y)<.5?1:0);
    if(c.x<0||c.y<0||c.x>=int(N)||c.y>=int(N)) continue;
    uint h=hash(uvec3(uvec2(c),uint(seed*8+face)));
    float pr=float(h&1023u)/1023.; if(pr>dens) continue;
    vec2 jit=vec2(float((h>>10u)&2047u),float((h>>21u)&2047u))/2047.;
    uint h2=hash(uvec3(h,seed,71)); float m=float(h2&65535u)/65535., tc=float(h2>>16u)/65535.;
    vec2 w=tan(((vec2(c)+.15+.7*jit)/N*2.-1.)*(PI/4.));
    vec3 p=face<2?vec3(face==0?1.:-1.,w):face<4?vec3(w.y,face==2?1.:-1.,w.x):vec3(w,face==4?1.:-1.);
    p=normalize(p);
    // where does this star land in the picture, relative to this pixel
    float cs=dot(p,U), side=dot(p,t)*(sPhi<0.?-1.:1.);
    float dr=(acos(clamp(cs,-1.,1.))-acos(clamp(cp,-1.,1.)))*(sPhi<0.?-1.:1.)/dPhi;
    float dt=atan(dot(p,bn),abs(side)<1e-6?1e-6:side)*sth;
    float d2=(dr*dr+dt*dt)/(sig*sig);
    if(d2>18.) continue;
    float f=flux*min(pow(m+.004,-.95),90.);
    float T=tc<.62?mix(3900.,6200.,tc/.62):mix(7000.,24000.,pow((tc-.62)/.38,1.6));
    sum+=keep*f*mu*exp(-.5*d2)/(2.*PI*sig*sig)*bb(T*g)*mix(1.,.45,smoothstep(6500.,20000.,T));
  }
  return sum;
}

vec3 view(vec3 l){
  float px=uScale;                                             // angle per pixel, set in main
  float c=dot(l,uUp); vec3 t=l-uUp*c; float s=length(t); if(s<1e-5){ t=uCam[0]; s=1e-5; } else t/=s;
  float th=atan(s,c);
  bool dark=th>uEdge;
  float x=dark?pow((th-uEdge)/(PI-uEdge),1./3.):pow((uEdge-th)/uEdge,1./3.);
  float base=dark?NX:0.;
  float xx=x*(NX-1.); int i=int(min(floor(xx),NX-2.)); float fx=xx-float(i);
  vec2 e0=texelFetch(uEnds,ivec2(i+int(base),0),0).xy, e1=texelFetch(uEnds,ivec2(i+1+int(base),0),0).xy;
  vec2 e=mix(e0,e1,fx);
  if(!dark&&i==0) e.x=e1.x-3.*log(max(xx,1e-4))*.98;          // the endless winding at the very edge
  float beta0=sqrt(2./uR), E=1.+beta0*c, L=uR*s;
  float Lz=-uR*(uUp.x*l.y-uUp.y*l.x);
  vec3 bn=cross(uUp,t);
  vec3 col=vec3(0.); float tr=1.;

  // every place where this ray passes a sheet of gas. Sheets are shallow cones around the plane.
  float A=length(vec2(uUp.z,t.z)), ph0=atan(uUp.z,t.z);        // z along the ray = A sin(phi + ph0)
  float last=0.;
  for(int k=0;k<3;k++){
    for(int m=0;m<uSheets;m++){
      float mm=float(m)-.5*float(uSheets-1);
      float zc=mm*.052;                                        // sine of the cone's latitude
      float q=clamp(zc/max(A,1e-3),-1.,1.); if(abs(zc)>A) continue;
      // crossings alternate between going down and going up
      bool down=(k&1)==0; if(uUp.z<0.) down=!down;
      float base0=down?PI-asin(q):asin(q);
      float ph=base0-ph0; ph=mod(ph,2.*PI)+(k>=2?2.*PI:0.);
      if(ph>=e.x||ph<=1e-3||ph>PM) continue;
      float dT; vec4 st=along(x,ph,base,dT); if(st.x<=.038) continue;
      float r=1./st.x, b=sqrt(2.*st.x);
      // radial speed of the light from the conserved energy, so that no interpolation error can turn into a false flash
      float rd=(st.y<0.?-1.:1.)*sqrt(max(E*E-(1.-b*b)*L*L*st.x*st.x,0.));
      float w=rd<0.?(L*L*st.x*st.x+rd*rd)/(E-b*rd):(E+b*rd)/(1.-b*b);
      if(!(w>0.)) continue;                                    // light always runs forward in time
      float pr=rd+b*w, gE,gL,gr; w=max(w,sqrt(pr*pr+L*L*st.x*st.x));
      if(r>=6.){ float kk=1./sqrt(1.-3./r); gE=(1.-2./r)*kk; gL=sqrt(r)*kk; gr=0.; }
      else { gE=.94280904; gL=3.46410162; gr=-pow(6./r-1.,1.5)/3.; }
      float gg=(1.+gL*gL/(r*r)+gr*gr)/(gE-b*gr), ur=gr+b*gg;
      float we=gg*w-ur*pr-gL*Lz*st.x*st.x;
      if(!(we>1e-3)) continue;
      float g=1./we;
      float pz=st.x*sqrt(max(L*L-Lz*Lz,0.));
      vec3 P=uUp*cos(ph)+t*sin(ph);
      float te=uNow-st.z;
      float dxdt=pow(max(x,.02),-2.)/(3.*(dark?PI-uEdge:uEdge));
      float dr=r*r*px*length(vec2(st.w*dxdt, st.y*uUp.z*bn.z/max(A*A*s,1e-3)));
      vec4 G=gasAt(r,atan(P.y,P.x),te,g,pz*g,dr*float(1+3*k*k),abs(dT)*dxdt*px*float(1+3*k*k),float(m));   // far images: average their texture
      G/=1.; float sh=1./sqrt(float(uSheets)); G.a=1.-pow(1.-G.a,sh); G.rgb*=sh*mix(1.,.8,abs(mm));
      col+=tr*G.rgb*.155; tr*=1.-G.a*.82;
    }
  }
  if(!dark){
    float Phi=e.x, dxdth=-pow(max(x,1e-3),-2.)/(3.*uEdge), dPhi=max(abs(e.y*dxdth),1e-3);
    float g=1./(1.+beta0*c);
    vec3 S=uUp*cos(Phi)+t*sin(Phi);
    float stretch=abs(sin(Phi))/max(s,1e-4);
    float lod=clamp(log2(px*max(sqrt(dPhi*max(stretch,.05)),dPhi*.5)*uSkyLod),0.,8.);
    vec4 sk=textureLod(uSky,S,lod); float glow=sk.r*sk.r, dust=sk.g*sk.g;
    vec3 far=bb(4000.*g)*glow*.085;
    vec3 stars=starLayer(uUp,S,t,bn,Phi,dPhi,s,g,px,96.,1,.8,1.5e-8)
             +(uFine>0.?starLayer(uUp.zxy,S.zxy,t.zxy,bn.zxy,Phi,dPhi,s,g,px,190.,5,.75,3.2e-9):vec3(0.))
             +starLayer(uUp.yzx,S.yzx,t.yzx,bn.yzx,Phi,dPhi,s,g,px,47.,2,.7,7.5e-8)*1.
             ;
    stars+=starLayer(uUp,S,t,bn,Phi,dPhi,s,g,px,17.,3,.6,5.2e-7);
    far+=stars*(.06+.94*dust)*(.4+2.6*glow);
    col+=tr*far*1.45;
  }
  return col;
}

void main(){
  vec2 p=(gl_FragCoord.xy-.5*uRes+uShift)*uScale;
  float d=dot(p,p); vec3 l=vec3(4.*p,4.-d)/(4.+d);
  l=uCam*l;
  float th=acos(clamp(dot(l,uUp),-1.,1.)), px=uScale/(1.+d*.25);
  vec3 col;
  float hw=.75*px, lo=th-hw, hi=th+hw;
  if(th<uEdge+4.*px&&th>uEdge-max(.075,4.*px)){
    // the edge holds infinitely many images, each about 23 times thinner than the one before.
    // Take samples evenly in the logarithm of the distance to it, on both sides, and weigh them.
    vec3 t=normalize(l-uUp*dot(l,uUp)); col=vec3(0.);
    for(int side=0;side<2;side++){
      float a=side==0?uEdge-min(hi,uEdge):max(lo,uEdge)-uEdge, b=side==0?uEdge-lo:hi-uEdge;
      if(b<=0.) continue;
      a=max(a,2e-4*px); float q=log(b/a), sg=side==0?-1.:1.; vec3 part=vec3(0.); int n=int(clamp(ceil(q*5.),3.,16.));
      for(int i=0;i<n;i++){ float d=a*exp(q*(float(i)+.5)/float(n)), an=uEdge+sg*d; part+=min(view(uUp*cos(an)+t*sin(an)),vec3(60.))*d; }
      col+=part*q/float(n)/(2.*hw);
    }
  } else col=view(l);
  o=vec4(min(col*uGain,vec3(300.)),1.);
}`;

export const DOWN = HEAD + `
uniform sampler2D uT; uniform vec2 uPx; uniform float uFirst; out vec4 o;
vec3 s(vec2 u){ vec3 c=texture(uT,u).rgb; return uFirst>0.?c/(1.+max(c.r,max(c.g,c.b))*.02):c; }
void main(){ vec2 u=gl_FragCoord.xy*uPx;
  vec2 h=uPx*.5;
  o=vec4((s(u)*4.+s(u+vec2(-h.x,-h.y)*2.)+s(u+vec2(h.x,-h.y)*2.)+s(u+vec2(-h.x,h.y)*2.)+s(u+vec2(h.x,h.y)*2.))/8.,1.); }`;

export const UPS = HEAD + `
uniform sampler2D uT; uniform vec2 uPx; uniform float uAmt; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy*uPx; vec2 h=uPx*1.;
  vec3 c=texture(uT,u+vec2(-h.x,0.)).rgb+texture(uT,u+vec2(h.x,0.)).rgb+texture(uT,u+vec2(0.,h.y)).rgb+texture(uT,u-vec2(0.,h.y)).rgb;
  c=c*2.+texture(uT,u+h*.5*vec2(-1,-1)).rgb+texture(uT,u+h*.5*vec2(1,-1)).rgb+texture(uT,u+h*.5*vec2(-1,1)).rgb+texture(uT,u+h*.5).rgb;
  o=vec4(c/12.*uAmt,1.); }`;

export const GRADE = HEAD + `
uniform sampler2D uT, uB; uniform vec2 uRes; uniform float uExp, uFade, uSeed, uLow, uFeather; uniform vec4 uBox[3]; out vec4 o;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031+uSeed); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){ vec2 u=gl_FragCoord.xy/uRes;
  vec3 c=texture(uT,u).rgb, b=texture(uB,u).rgb;
  c=(c*.80+b*.2)*uExp*uFade;
  float low=gl_FragCoord.y/uLow; c*=mix(.4,1.,smoothstep(0.,1.,low));
  float L=dot(c,vec3(.2126,.7152,.0722));
  // film like shoulder on luminance, colour thins out as it burns
  float X=1.5*pow(L,1.42), M=X*(1.+X/60.)/(X+.66);
  // behind words the picture is held down softly, so that they can always be read
  float w=0.; for(int i=0;i<3;i++){ vec2 q=max(abs(gl_FragCoord.xy-uBox[i].xy)-uBox[i].zw,0.); float d=clamp(1.-length(q)/(uFeather*(i==0?2.7:2.6)),0.,1.); w=max(w,d*d*(3.-2.*d)); }
  M=mix(M,.125*pow(min(M,1.),.62),w);
  vec3 k=c/max(L,1e-6); k=mix(k,vec3(1.),smoothstep(.45,1.15,M)*.75); k=mix(vec3(1.),k,mix(.85,1.2,smoothstep(.0,.3,M)));
  c=clamp(k*M,0.,1.);
  c=mix(12.92*c,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
  float n=h(gl_FragCoord.xy)+h(gl_FragCoord.yx+17.)-1.;
  c+=n*(1.2+3.4*smoothstep(.0,.25,M)*(1.-M))/255.*step(1e-5,uFade);
  o=vec4(c,1.); }`;
