// Everything that is drawn with WebGL2: sky, country, trees, cloud, airplane, pencil.
// World axes here: x ahead, y right, z up, metres. Colours are linear until the last line of a shader.
import { paintGround, TILE, SUN } from "./ground.js";
import { buildPlane } from "./plane.js";
import { BASE } from "./sim.js";

const HEAD = `#version 300 es
precision highp float;
precision highp sampler3D;
`;
const COMMON = `
uniform vec3 uEye, uR, uU, uF, uSun;
uniform vec4 uView;   // cx, cy, 1/focal, focal (pixels, from the lower left of the viewport)
uniform vec4 uPort;   // viewport x, y, w, h
uniform float uSketch, uTime, uExpo, uGloom;
vec3 lin(vec3 c){ return c*c*(c*0.305306011+0.682171111)+c*0.012522878; }
vec3 enc(vec3 c){ c=max(c,0.0); return max(1.055*pow(c,vec3(0.416666667))-0.055,0.0); }
float h12(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=0.5,s=0.0; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=0.5; } return s; }
// Colour of the far air in a direction: warm near the sun, cool away from it.
vec3 airlight(vec3 d){
  float s=max(dot(normalize(vec3(d.xy,0.05)),normalize(vec3(uSun.xy,0.05))),0.0);
  return mix(lin(vec3(0.735,0.80,0.835)), lin(vec3(0.945,0.905,0.825)), 0.10+0.90*s*s*s*s);
}
vec3 tone(vec3 c){ c*=uExpo; c=c/(1.0+c*0.18)*1.06; return enc(c); }
#define dither() ((h12(gl_FragCoord.xy+fract(uTime)*61.0)+h12(gl_FragCoord.yx+7.7)-1.0)/255.0)
const vec3 PAPER=vec3(0.905,0.915,0.91);
const vec3 LEAD=vec3(0.25,0.275,0.30);
// Tooth of the paper, fixed on the screen like real paper.
float tooth(vec2 p){ return 0.55*vn(p*0.55)+0.45*h12(floor(p*0.8)); }
`;
const QUAD = `${HEAD}
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.0-1.0,0.999,1.0); }`;

const SKY = `${HEAD}${COMMON}
uniform sampler2D uGround, uWater;
uniform float uTile;
out vec4 o;
float hill(float a,float k,float s){ return fbm(vec2(a*k+s,s*3.7)); }
vec3 sky(vec3 d){
  float e=max(d.z,0.0);
  vec3 air=airlight(d);
  vec3 c=mix(air, lin(vec3(0.66,0.765,0.83)), smoothstep(0.0,0.24,e));
  c=mix(c, lin(vec3(0.52,0.655,0.765)), smoothstep(0.16,0.75,e));
  float s=max(dot(d,uSun),0.0);
  // High thin cloud, laid on in long flat strokes.
  vec2 q=d.xy/(d.z+0.09);
  float f=fbm(vec2(q.x*0.42+q.y*0.12,q.y*1.05-q.x*0.3)+1.7);
  float g=fbm(vec2(q.x*0.9+q.y*0.5,q.y*2.6)+f*1.4);
  float m=smoothstep(0.42,0.72,f*0.62+g*0.44)*smoothstep(0.015,0.12,d.z);
  vec3 cl=mix(lin(vec3(0.86,0.88,0.89)), lin(vec3(1.0,0.965,0.89)), s*s);
  c=mix(c,cl*1.05,m*0.72);
  c+=lin(vec3(1.0,0.90,0.70))*(0.20*pow(s,7.0)+0.30*pow(s,70.0));
  float disc=smoothstep(0.99925,0.99965,s);
  c=mix(c,lin(vec3(1.0,0.975,0.90))*1.9,disc*0.9);
  return c;
}
void main(){
  vec2 px=gl_FragCoord.xy-uPort.xy-uView.xy;
  vec3 d=normalize(uF+(px.x*uR+px.y*uU)*uView.z);
  float pix=uView.z;
  if(uSketch>0.5){
    // The felt world: the same country as a pencil drawing.
    vec3 c=lin(PAPER);
    float ink=0.0;
    if(d.z<-0.0004){
      float t=uEye.z/-d.z; vec2 p=uEye.xy+d.xy*t;
      float foot=max(3.2,t*pix*1.25), fl=foot/max(-d.z,0.05);
      vec2 al=normalize(d.xy), ac=vec2(-al.y,al.x);
      float lod=log2(max(foot,3.0)/3.0);
      float a=dot(textureLod(uGround,(p+al*min(fl,60.0))/uTile,lod).rgb-textureLod(uGround,(p-al*min(fl,60.0))/uTile,lod).rgb,vec3(1.0));
      float b=dot(textureLod(uGround,(p+ac*foot)/uTile,lod).rgb-textureLod(uGround,(p-ac*foot)/uTile,lod).rgb,vec3(1.0));
      float e=length(vec2(a,b));
      ink=smoothstep(0.035,0.30,e)*exp(-t/3800.0)*0.6;
      float w=textureLod(uWater,p/uTile,lod-2.0).r;
      ink=max(ink*(1.0-w*0.6),0.32*w*smoothstep(0.3,0.0,abs(fract(px.y/6.0)-0.5))*exp(-t/2600.0)*vn(vec2(px.x*0.02,floor(px.y/6.0))*1.7));
    } else {
      float az=atan(d.y,d.x);
      float y1=0.006+0.022*hill(az,3.1,4.0), y2=0.003+0.013*hill(az,6.0,9.0);
      ink=0.5*smoothstep(pix*1.3,0.0,abs(d.z-y1))+0.4*smoothstep(pix*1.3,0.0,abs(d.z-y2))*step(d.z,y1);
    }
    ink=max(ink,0.7*smoothstep(pix*1.2,0.0,abs(d.z)));
    float tt=tooth(gl_FragCoord.xy);
    ink=clamp(ink*(0.35+1.15*tt),0.0,1.0);
    c=mix(c*(0.985+0.03*tt),lin(LEAD),ink*0.85);
    o=vec4(enc(c)+dither(),1.0);
    return;
  }
  vec3 c;
  if(d.z>-0.0002){
    c=sky(d);
    float az=atan(d.y,d.x);
    vec3 air=airlight(d);
    float aa=pix*1.2;
    float y1=0.006+0.022*hill(az,3.1,4.0), y2=0.003+0.013*hill(az,6.0,9.0), y3=0.001+0.008*hill(az,11.0,2.0);
    float mist=smoothstep(0.022,0.0,d.z);
    c=mix(c,mix(lin(vec3(0.58,0.685,0.75)),air,0.55+0.40*mist),smoothstep(aa,-aa,d.z-y1));
    c=mix(c,mix(lin(vec3(0.50,0.615,0.665)),air,0.48+0.42*smoothstep(0.014,0.0,d.z)),smoothstep(aa,-aa,d.z-y2));
    c=mix(c,mix(lin(vec3(0.46,0.565,0.565)),air,0.45+0.35*smoothstep(0.008,0.0,d.z)),smoothstep(aa,-aa,d.z-y3));
  } else {
    float t=uEye.z/-d.z; vec2 p=uEye.xy+d.xy*t;
    vec2 wob=vec2(vn(p*0.045),vn(p.yx*0.045+9.0))-0.5;
    vec2 uv=(p+wob*9.0)/uTile;
    float foot=t*pix, along=foot/max(-d.z,0.02);
    vec2 dir=normalize(d.xy);
    c=textureGrad(uGround,uv,vec2(-dir.y,dir.x)*foot/uTile,dir*along/uTile).rgb;
    float w=smoothstep(0.35,0.65,textureLod(uWater,uv,log2(max(foot,12.0)/12.0)).r);
    // Brush marks that only show up close.
    float near=exp(-t/520.0);
    float b1=fbm(p*vec2(0.16,0.05)), b2=fbm(p*vec2(0.5,1.7)+b1*3.0), b3=vn(p*4.5);
    c*=1.0+near*((b1-0.47)*0.55+(b2-0.47)*0.45+(b3-0.5)*0.12*exp(-t/90.0));
    float patchy=fbm(p*0.0011+4.0);
    c*=0.86+0.30*patchy;
    // Low sun: side light.
    c*=lin(vec3(1.0,0.965,0.90))*1.10;
    if(w>0.001){
      vec2 rp=(vec2(vn(p*0.09+uTime*0.12),vn(p*0.08-uTime*0.1+5.0))-0.5)*0.05/(1.0+t*0.0006);
      vec3 rd=normalize(vec3(d.xy+rp,-d.z+0.015));
      float fr=0.12+0.88*pow(1.0-min(rd.z,1.0),4.0);
      vec3 wc=mix(lin(vec3(0.42,0.53,0.56)),sky(rd),fr);
      float gl=pow(max(dot(rd,uSun),0.0),160.0);
      wc+=lin(vec3(1.0,0.90,0.70))*gl*1.2;
      c=mix(c,wc,w);
    }
    c*=mix(vec3(1.0),lin(vec3(0.90,0.925,0.95)),uGloom);
    float h=1.0-exp(-t/7600.0-t*t/2.6e8); h*=0.96;
    c=mix(c,airlight(d)*0.985,h);
  }
  o=vec4(tone(c)+dither(),1.0);
}`;

const TREEV = `${HEAD}${COMMON}
layout(location=0) in vec4 aT; // x, y, size, seed
uniform float uTile;
out vec2 vQ; out float vSeed, vDist, vFade; out vec3 vDir, vSunV;
void main(){
  vec2 q=vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.0-1.0;
  vec2 b=aT.xy+uTile*floor((uEye.xy-aT.xy)/uTile+0.5);
  vec3 rel=vec3(b,aT.z*0.72)-uEye;
  float t=length(rel);
  vDist=t; vDir=rel/t; vQ=q; vSeed=aT.w;
  vFade=smoothstep(2900.0,2100.0,t);
  // Keep the round face towards the eye, whatever way up the eye is.
  vec3 up=abs(vDir.z)>0.92?uU:vec3(0,0,1);
  vec3 r=normalize(cross(vDir,up)), u=cross(r,vDir);
  float s=aT.z*(0.7+0.6*fract(aT.w*7.3));
  rel+=(r*q.x*s*1.02+u*q.y*s)*1.05*step(0.001,vFade);
  vSunV=vec3(dot(uSun,r),dot(uSun,u),-dot(uSun,vDir));
  vec3 c=vec3(dot(rel,uR),dot(rel,uU),dot(rel,uF));
  gl_Position=vec4(c.x*2.0*uView.w/uPort.z+(2.0*uView.x/uPort.z-1.0)*c.z, c.y*2.0*uView.w/uPort.w+(2.0*uView.y/uPort.w-1.0)*c.z, c.z*1.00005-1.0, c.z);
}`;
const TREEF = `${HEAD}${COMMON}
in vec2 vQ; in float vSeed, vDist, vFade; in vec3 vDir, vSunV;
out vec4 o;
void main(){
  float a=atan(vQ.y,vQ.x), r=length(vQ);
  float edge=0.70+0.07*sin(a*2.0+vSeed*40.0)+0.15*abs(sin(a*2.5+vSeed*90.0))+0.07*abs(sin(a*6.0+vSeed*17.0+0.6*sin(a*3.0)));
  float w=fwidth(r)+0.001;
  float al=smoothstep(edge+w,edge-w,r)*vFade;
  if(al<0.03) discard;
  if(uSketch>0.5){
    float ring=smoothstep(0.16+w,0.05,abs(r-edge+0.07));
    float sh=step(0.0,-(vQ.x*vSunV.x+vQ.y*vSunV.y))*smoothstep(0.5,0.0,abs(fract((gl_FragCoord.x+gl_FragCoord.y)/5.0)-0.5))*0.45;
    float ink=clamp(max(ring*0.75,sh)*(0.35+1.1*tooth(gl_FragCoord.xy)),0.0,1.0)*exp(-vDist/1900.0);
    vec3 c=mix(lin(PAPER),lin(LEAD),ink*0.8);
    o=vec4(enc(c),al*smoothstep(0.0,0.2,exp(-vDist/1900.0)));
    return;
  }
  float big=smoothstep(420.0,60.0,vDist);
  vec2 q=vQ+0.30*(vec2(vn(vQ*3.0+vSeed*50.0),vn(vQ*3.0+vSeed*80.0+4.0))-0.5)+big*(0.20*(vec2(vn(vQ*9.0+vSeed*30.0),vn(vQ*9.0+vSeed*60.0+4.0))-0.5)+0.22*(vec2(vn(vQ*23.0+vSeed*30.0),vn(vQ*23.0+vSeed*60.0+4.0))-0.5));
  vec3 n=vec3(q,sqrt(max(0.0,1.0-dot(q,q))));
  float l=dot(n,vSunV);
  float f=smoothstep(-0.05,0.10,l)*0.55+smoothstep(0.42,0.56,l)*0.45;
  vec3 dark=lin(vec3(0.27,0.36,0.315)), lite=mix(lin(vec3(0.53,0.60,0.39)),lin(vec3(0.68,0.655,0.42)),fract(vSeed*13.7)*fract(vSeed*5.1));
  dark=mix(dark,lin(vec3(0.33,0.41,0.38)),fract(vSeed*3.3));
  vec3 c=mix(dark,lite,f);
  // Dabs of leaf light, larger when near.
  float dab=mix(vn(vQ*3.0+vSeed*70.0),0.45*vn(vQ*6.0+vSeed*70.0)+0.3*vn(vQ*15.0+vSeed*20.0)+0.25*vn(vQ*34.0+vSeed*9.0),big)+0.22*(vQ.y-0.1);
  c=mix(c,c*1.25+lite*0.07,smoothstep(0.44,0.66,dab)*0.8);
  c*=1.0-0.22*big*smoothstep(0.62,0.35,dab);
  c*=mix(vec3(1.0),lin(vec3(0.88,0.91,0.95)),uGloom);
  float h=0.96*(1.0-exp(-vDist/7600.0-vDist*vDist/2.6e8));
  c=mix(c,airlight(vDir)*0.985,h);
  o=vec4(tone(c),al);
}`;

const HOUSEV = `${HEAD}${COMMON}
layout(location=0) in vec4 aP; // position, part
layout(location=1) in vec3 aN;
layout(location=2) in vec4 aI; // x, y, turn, size
layout(location=3) in float aS;
uniform float uTile;
out vec3 vN, vDir; out float vPart, vDist, vSeed;
void main(){
  float c=cos(aI.z), s=sin(aI.z);
  vec3 p=aP.xyz*aI.w; p.xy=mat2(c,s,-s,c)*p.xy; vN=aN; vN.xy=mat2(c,s,-s,c)*vN.xy;
  vec2 b=aI.xy+uTile*floor((uEye.xy-aI.xy)/uTile+0.5);
  vec3 rel=vec3(b,0.0)+p-uEye; vDist=length(rel); vDir=rel/vDist; vPart=aP.w; vSeed=aS;
  vec3 q=vec3(dot(rel,uR),dot(rel,uU),dot(rel,uF));
  gl_Position=vec4(q.x*2.0*uView.w/uPort.z+(2.0*uView.x/uPort.z-1.0)*q.z, q.y*2.0*uView.w/uPort.w+(2.0*uView.y/uPort.w-1.0)*q.z, q.z*1.00005-1.0, q.z);
}`;
const HOUSEF = `${HEAD}${COMMON}
in vec3 vN, vDir; in float vPart, vDist, vSeed; out vec4 o;
void main(){
  float l=max(dot(normalize(vN),uSun),0.0);
  if(uSketch>0.5){ o=vec4(enc(mix(lin(PAPER),lin(LEAD),(vPart>0.5?0.25:0.06)*exp(-vDist/1500.0))),1.0); return; }
  vec3 wall=lin(mix(vec3(0.86,0.835,0.77),vec3(0.80,0.77,0.71),vSeed)), roof=lin(vSeed>0.45?vec3(0.60,0.42,0.35):vec3(0.45,0.48,0.51));
  vec3 c=(vPart>0.5?roof:wall)*(lin(vec3(0.72,0.77,0.82))*1.1+lin(vec3(1.0,0.93,0.80))*l*0.9);
  float h=0.96*(1.0-exp(-vDist/7600.0-vDist*vDist/2.6e8));
  o=vec4(tone(mix(c,airlight(vDir)*0.97,h)),1.0);
}`;

const CLOUD = `${HEAD}${COMMON}
uniform sampler3D uNoise;
uniform vec4 uFront;   // point x, y of the cloud front, how solid the air around us is, how much of the picture is deep inside
uniform vec3 uFlow;    // distance flown (wrapped), steps, how fast they grow
uniform float uBase, uRush; // uRush: shreds of cloud tearing past at the edges of it
out vec4 o;
float dens(vec3 p, float lo){
  vec3 n1=textureLod(uNoise,p/vec3(1150.0,1150.0,800.0),lo).rgb;
  vec3 n2=textureLod(uNoise,p/270.0,lo).rgb;
  float n=n1.r*0.62+n2.g*0.38;
  // Signed distance into the bank ahead, whose face runs across our way at an angle.
  float s=dot(p.xy-uFront.xy,vec2(0.62,0.785));
  float top=1050.0+n1.g*700.0;
  float far=smoothstep(-260.0,420.0,s+(n1.r*0.7+n2.g*0.3-0.5)*1250.0)*smoothstep(top+160.0,top-160.0,p.z);
  far=smoothstep(0.32,0.66,far*0.66+n*0.42)*step(0.02,far);
  float near=smoothstep(0.92-uFront.z*0.92,1.05-uFront.z*0.75,n*0.9+0.10);
  float d=max(far,near*step(0.001,uFront.z));
  float hang=(n2.r-0.5)*74.0+(n1.r-0.5)*60.0;
  return d*smoothstep(uBase-16.0,uBase+44.0,p.z+hang);
}
void main(){
  vec2 px=gl_FragCoord.xy-uView.xy;
  vec3 d=normalize(uF+(px.x*uR+px.y*uU)*uView.z);
  float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  vec3 col=vec3(0.0); float T=1.0;
  if(uFront.w<0.995){
    float sun=max(dot(d,uSun),0.0);
    vec3 lit=mix(lin(vec3(0.97,0.972,0.96)),lin(vec3(1.0,0.965,0.885)),0.35+0.65*sun*sun)*1.22;
    vec3 shade=lin(vec3(0.60,0.685,0.75));
    float t=6.0+jit*16.0, dt=16.0;
    int N=int(uFlow.y);
    for(int i=0;i<64;i++){
      if(i>=N||T<0.02) break;
      vec3 p=uEye+d*t;
      if(p.z<0.0||(p.z>2100.0&&d.z>0.0)) break;
      float lo=clamp(log2(dt/22.0),0.0,2.2);
      float q=dens(p,lo);
      if(q>0.004){
        float toward=dens(p+uSun*110.0+vec3(0,0,30.0),lo+0.7);
        float a=1.0-exp(-q*dt*0.016);
        float above=uFront.z<0.9?dens(p+vec3(-40.0,20.0,170.0),lo+0.4):1.0;
        // Sun through the edges, and sky light that reaches the tops of the billows more than their undersides.
        float l=exp(-toward*2.4)*0.62+exp(-above*1.5)*0.40+0.16*smoothstep(150.0,1100.0,p.z)-0.06;
        l=mix(l,0.55+0.22*(l-0.4),uFront.z*uFront.z);
        vec3 c=mix(shade,lit,l);
        if(uFront.z>0.01){ float m=textureLod(uNoise,vec3(p.xy/760.0,0.3),lo).r*0.6+textureLod(uNoise,vec3(p.yx/250.0,0.7),lo).g*0.4;
          vec3 un=mix(lin(vec3(0.60,0.655,0.69)),lin(vec3(0.835,0.855,0.86)),smoothstep(0.25,0.75,m));
          c=mix(c,un,uFront.z*smoothstep(uBase+230.0,uBase+40.0,p.z)); }
        c=mix(airlight(d),c,exp(-t/9000.0));
        col+=T*a*c; T*=1.0-a;
      }
      t+=dt; dt*=uFlow.z;
    }
  }
  if(uFront.w>0.002){
    // Deep inside. The drifting light is sampled in the airplane's own axes, so that it shows
    // speed and never the bank: real cloud gives nothing away either.
    vec3 b=normalize(vec3(uView.w,px.x,px.y));
    float t=18.0+jit*7.0, w=1.0, s=0.0, sw=0.0;
    for(int i=0;i<9;i++){
      vec3 p=b*t+vec3(uFlow.x,0.0,0.0);
      float n=textureLod(uNoise,p/vec3(420.0,300.0,300.0),0.0).r*0.65+textureLod(uNoise,p/vec3(170.0,120.0,120.0)+0.37,0.0).g*0.35;
      s+=w*n; sw+=w; w*=0.80; t*=1.30;
    }
    float n=s/sw;
    float v=0.5+(n-0.5)*3.0;
    vec3 g=mix(lin(vec3(0.69,0.73,0.755)),lin(vec3(0.93,0.932,0.92)),clamp(v,0.0,1.0));
    vec2 e=(px)*uView.z;
    g*=1.03-0.09*dot(e,e);
    col=mix(col,g,uFront.w); T=mix(T,0.0,uFront.w);
  }
  if(uRush>0.003){
    // Shreds on three tubes around the flight path, so they grow and stretch the way things do that fly past.
    vec2 q=px*uView.z+vec2(0.0,0.05); float r=max(length(q),0.02); vec2 an=q/r;
    for(int i=0;i<3;i++){
      float R=i==0?46.0:i==1?24.0:11.0, z=R/r;
      vec3 p=vec3(z+uFlow.x*1.7+float(i)*310.0,an*R*2.2);
      float n=textureLod(uNoise,p/vec3(330.0,96.0,96.0),0.0).r*0.55+textureLod(uNoise,p/vec3(150.0,40.0,40.0),0.0).g*0.45;
      float w=smoothstep(0.50,0.80,n)*smoothstep(0.05,0.42,r)*exp(-z/260.0)*uRush*(i==2?0.52:0.42)*smoothstep(0.30,0.62,vn(an*1.7+vec2(z*0.012+uFlow.x*0.012,float(i)*5.0)));
      vec3 c=mix(lin(vec3(0.70,0.755,0.79)),lin(vec3(0.985,0.975,0.945)),smoothstep(0.52,0.74,n+0.10*an.y))*1.04;
      col=mix(col,c,w); T*=1.0-w;
    }
  }
  float a=1.0-T;
  o=vec4(tone(col/max(a,0.001))*a,a);
}`;
const BLIT = `${HEAD}${COMMON}
uniform sampler2D uTex; uniform vec2 uSize; out vec4 o;
void main(){
  vec2 uv=(gl_FragCoord.xy-uPort.xy)/uPort.zw, e=1.0/uSize;
  // Small tent filter: hides the noise of the march.
  vec4 c=texture(uTex,uv)*0.28;
  c+=(texture(uTex,uv+e*vec2(1,0))+texture(uTex,uv-e*vec2(1,0))+texture(uTex,uv+e*vec2(0,1))+texture(uTex,uv-e*vec2(0,1)))*0.12;
  c+=(texture(uTex,uv+e)+texture(uTex,uv-e)+texture(uTex,uv+e*vec2(1,-1))+texture(uTex,uv-e*vec2(1,-1)))*0.06;
  o=vec4(c.rgb+dither()*1.5*c.a,c.a);
}`;

const PLANEV = `${HEAD}${COMMON}
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in float aM;
uniform mat3 uRot; uniform vec3 uPos; uniform float uScale;
out vec3 vN, vRel, vB; flat out float vM;
void main(){
  vec3 w=uRot*aP*uScale; vN=uRot*aN; vB=aP; vM=aM;
  vec3 rel=uPos+w-uEye; vRel=rel;
  vec3 q=vec3(dot(rel,uR),dot(rel,uU),dot(rel,uF));
  gl_Position=vec4(q.x*2.0*uView.w/uPort.z+(2.0*uView.x/uPort.z-1.0)*q.z, q.y*2.0*uView.w/uPort.w+(2.0*uView.y/uPort.w-1.0)*q.z, q.z*1.00005-1.0, q.z);
}`;
const PLANEF = `${HEAD}${COMMON}
in vec3 vN, vRel, vB; flat in float vM; out vec4 o;
uniform float uHaze;
void main(){
  // The stripe along the side is painted here, so that its edge stays clean.
  float M=vM; if(M>2.5){ float zc=-0.02-0.035*vB.x, w=0.085+0.012*vB.x; float s=abs(vB.z-zc)-w; float q=fwidth(vB.z)+0.002; M=vB.x>2.3?0.0:smoothstep(q,-q,s); }
  vec3 v=-normalize(vRel), n=normalize(vN); if(dot(n,v)<0.0) n=-n;
  float l=dot(n,uSun);
  if(uSketch>0.5){
    float tt=tooth(gl_FragCoord.xy);
    float lum=0.5+0.5*l; vec2 p=gl_FragCoord.xy;
    float h1=smoothstep(0.42,0.1,abs(fract((p.x+p.y*0.9)/6.5+0.4*vn(p*0.02))-0.5));
    float h2=smoothstep(0.42,0.1,abs(fract((p.x-p.y*0.7)/7.0)-0.5));
    float ink=0.0;
    ink+=(1.0-h1)*smoothstep(0.55,0.25,lum)*0.75;
    ink+=(1.0-h2)*smoothstep(0.32,0.1,lum)*0.7;
    if(M>0.5&&M<1.5) ink=max(ink,0.34+0.2*(1.0-h1));
    if(M>1.5&&M<2.5) ink=max(ink,0.22+0.3*(1.0-h2));
    ink=clamp(ink*(0.3+1.2*tt),0.0,1.0);
    o=vec4(enc(mix(lin(vec3(0.945,0.95,0.945)),lin(LEAD),ink*0.8)),1.0);
    return;
  }
  vec3 base=lin(vec3(0.94,0.935,0.91));
  base=mix(base,lin(vec3(0.20,0.36,0.50)),min(M,1.0));
  if(M>1.5) base=lin(vec3(0.30,0.40,0.46));
  // Gouache: light in a few soft steps.
  float s=smoothstep(-0.04,0.10,l)*0.5+smoothstep(0.30,0.46,l)*0.3+smoothstep(0.68,0.82,l)*0.2;
  vec3 amb=mix(lin(vec3(0.68,0.70,0.66)),lin(vec3(0.80,0.87,0.92)),0.5+0.5*n.z);
  vec3 c=base*(amb*0.85+lin(vec3(1.0,0.93,0.80))*s*0.85);
  if(M>1.5&&M<2.5){ vec3 r=reflect(-v,n); float f=pow(1.0-max(dot(n,v),0.0),3.0);
    c=mix(c,airlight(r)*0.95,0.22+0.6*f+0.25*smoothstep(0.25,0.35,r.z)); c+=pow(max(dot(r,uSun),0.0),60.0)*0.9; }
  else c+=base*0.12*pow(1.0-max(dot(n,v),0.0),3.0);
  c=mix(c,airlight(normalize(vRel))*0.97,uHaze);
  o=vec4(tone(c)+dither(),1.0);
}`;
const PROPV = PLANEV.replace("uRot*aP*uScale", "uRot*vec3(2.62,vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*1.9-0.95+vec2(0.0,0.02))*uScale")
  .replace("vB=aP;", "vB=vec3(0.0,vec2(gl_VertexID&1,(gl_VertexID>>1)&1)*2.0-1.0);");
const PROPF = `${HEAD}${COMMON}
in vec3 vN, vRel, vB; flat in float vM; out vec4 o; uniform float uHaze;
void main(){ float r=length(vB.yz); if(r>1.0) discard;
  float a=atan(vB.z,vB.y)-uTime*3.0; float bl=0.5+0.5*cos(a*2.0);
  float al=smoothstep(1.0,0.96,r)*(0.10+0.16*bl*bl+0.10*smoothstep(0.90,0.94,r));
  vec3 c=uSketch>0.5?LEAD:enc(lin(vec3(0.42,0.47,0.50))*uExpo);
  if(uSketch>0.5) al*=0.55*step(0.45,tooth(gl_FragCoord.xy)); o=vec4(c,al*(1.0-uHaze)); }`;

// Ribbon behind the airplane. It is as wide as the wing and turns with it, so its twist is the bank.
const RIBV = `${HEAD}${COMMON}
layout(location=0) in vec4 aP; // position, age 0 now .. 1 oldest
layout(location=1) in vec4 aW; // half width direction, side
uniform float uScale;
out float vAge, vSide, vLen; out vec3 vRel, vNr;
void main(){ vec3 rel=aP.xyz+aW.xyz*aW.w*uScale-uEye; vRel=rel; vAge=aP.w; vSide=aW.w; vNr=aW.xyz;
  vec3 q=vec3(dot(rel,uR),dot(rel,uU),dot(rel,uF));
  gl_Position=vec4(q.x*2.0*uView.w/uPort.z+(2.0*uView.x/uPort.z-1.0)*q.z, q.y*2.0*uView.w/uPort.w+(2.0*uView.y/uPort.w-1.0)*q.z, q.z*1.00005-1.0, q.z);
}`;
const RIBF = `${HEAD}${COMMON}
uniform float uFlat, uNear;
in float vAge, vSide, vLen; in vec3 vRel, vNr; out vec4 o;
void main(){
  float e=abs(vSide), w=fwidth(vSide);
  float fade=smoothstep(1.0,0.75,vAge)*smoothstep(0.0,0.012,vAge)*smoothstep(uNear*0.35,uNear*0.75,length(vRel));
  if(uSketch>0.5){
    float line=smoothstep(w*1.6,w*0.5,1.0-e);
    float ink=(line*0.9+0.10)*(0.35+1.1*tooth(gl_FragCoord.xy));
    o=vec4(LEAD,clamp(ink,0.0,1.0)*fade*0.85); return;
  }
  vec3 n=normalize(cross(dFdx(vRel),dFdy(vRel)));
  float up=abs(n.z);
  float line=smoothstep(max(w*3.0,0.10),max(w*1.6,0.05),1.0-e);
  vec3 c=mix(vec3(0.17,0.35,0.49),vec3(0.96,0.97,0.96),0.30+0.35*up);
  c=mix(c,vec3(0.13,0.29,0.42),line);
  if(uFlat>0.5){ o=vec4(0.12,0.20,0.20,fade*0.30); return; }
  o=vec4(c,fade*mix(0.55,0.95,line));
}`;

// Pencil strokes: instanced quads in pixels. Used for the body line and the drawn airplane.
const PENV = `${HEAD}${COMMON}
layout(location=0) in vec3 aA; layout(location=1) in vec3 aB; layout(location=2) in vec3 aS; // width, weight, start
out vec2 vC; out float vW, vLen, vHalf;
void main(){
  vec2 a=aA.xy, b=aB.xy, d=b-a; float L=max(length(d),0.001); vec2 t=d/L, n=vec2(-t.y,t.x);
  float e=float(gl_VertexID&1), s=float((gl_VertexID>>1)&1)*2.0-1.0;
  float hw=aS.x*0.5+1.5;
  vec2 p=mix(a-t*aS.x*0.35,b+t*aS.x*0.35,e)+n*s*hw;
  vC=vec2(aS.z+e*L,s*hw); vW=aS.y; vHalf=aS.x*0.5; vLen=L;
  gl_Position=vec4(p/uPort.zw*2.0-1.0,mix(aA.z,aB.z,e),1.0);
}`;
const PENF = `${HEAD}${COMMON}
in vec2 vC; in float vW, vLen, vHalf; uniform float uFree; out vec4 o;
void main(){
  float px=vC.x, w=vHalf;
  float y=vC.y; float ends=1.0;
  if(uFree>0.5){ // the long line: a hand is never quite straight, and presses harder in the middle
    y+=(vn(vec2(px*0.006,3.0))-0.5)*2.6*uFree+(vn(vec2(px*0.03,8.0))-0.5)*0.8*uFree;
    float u=px/vLen; ends=smoothstep(0.0,0.05,u)*smoothstep(1.0,0.93,u);
    w*=0.62+0.5*vn(vec2(px*0.018,1.0)); }
  float body=smoothstep(w+0.7,w-0.6,abs(y));
  float grain=tooth(gl_FragCoord.xy*(uFree>0.5?1.0/max(1.0,uFree):1.0))*0.8+0.35*vn(vec2(px*0.5,y*1.6));
  float a=body*vW*ends*smoothstep(0.12,0.62,grain+0.30*vW);
  o=vec4(LEAD*0.86,a);
}`;

export class World {
  constructor(canvas, { small }) {
    this.canvas = canvas;
    const gl = (this.gl = canvas.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false }));
    if (!gl) throw new Error("no webgl2");
    this.small = small;
    this.par = gl.getExtension("KHR_parallel_shader_compile");
    this.programs = {};
    const P = { sky: [QUAD, SKY], tree: [TREEV, TREEF], house: [HOUSEV, HOUSEF], cloud: [QUAD, CLOUD], blit: [QUAD, BLIT], plane: [PLANEV, PLANEF], prop: [PROPV, PROPF], rib: [RIBV, RIBF], pen: [PENV, PENF] };
    for (const k in P) {
      const p = gl.createProgram();
      P[k].forEach((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); p["s" + i] = s; });
      gl.linkProgram(p);
      this.programs[k] = { p };
    }
    this.empty = gl.createVertexArray();
    this.expo = 1; this.gloom = 0; this.rush = 0;
    this.cloudSize = [0, 0];
  }
  compiled() {
    const gl = this.gl;
    if (!this.par) return true;
    return Object.values(this.programs).every((q) => gl.getProgramParameter(q.p, this.par.COMPLETION_STATUS_KHR));
  }
  finish() {
    const gl = this.gl;
    for (const k in this.programs) {
      const q = this.programs[k];
      if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(k + ": " + (gl.getShaderInfoLog(q.p.s0) || "") + (gl.getShaderInfoLog(q.p.s1) || "") + gl.getProgramInfoLog(q.p));
      q.u = {};
      const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name] = gl.getUniformLocation(q.p, a.name); }
    }
    this.textures(); this.meshes();
  }
  textures() {
    const gl = this.gl;
    const g = paintGround(this.small ? 1536 : 2048);
    const aniso = gl.getExtension("EXT_texture_filter_anisotropic");
    const tex = (img, fmt, a, b) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, fmt, a, b, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return t;
    };
    this.ground = tex(g.canvas, gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE);
    this.water = tex(g.water, gl.R8, gl.RED, gl.UNSIGNED_BYTE);
    g.canvas.width = g.water.width = 1;
    this.trees = g.trees; this.houses = g.houses;

    // Tiling 3D noise: billows in red, finer detail in green, a slow wave in blue.
    const S = this.small ? 48 : 64, data = new Uint8Array(S * S * S * 4);
    const lattice = (n, seed) => { const a = new Float32Array(n * n * n); let s = seed; for (let i = 0; i < a.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) | 0; a[i] = (s >>> 8) / 16777216; } return { a, n }; };
    const at = (L, x, y, z) => {
      const n = L.n, X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
      let u = x - X, v = y - Y, w = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
      const x0 = X % n, x1 = (X + 1) % n, y0 = (Y % n) * n, y1 = ((Y + 1) % n) * n, z0 = (Z % n) * n * n, z1 = ((Z + 1) % n) * n * n, a = L.a;
      const l = (p, q, t) => p + (q - p) * t;
      return l(l(l(a[x0 + y0 + z0], a[x1 + y0 + z0], u), l(a[x0 + y1 + z0], a[x1 + y1 + z0], u), v), l(l(a[x0 + y0 + z1], a[x1 + y0 + z1], u), l(a[x0 + y1 + z1], a[x1 + y1 + z1], u), v), w);
    };
    const L = [lattice(4, 11), lattice(8, 23), lattice(16, 37), lattice(32, 51)];
    let i = 0;
    for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const p = (n) => at(L[n], (x / S) * L[n].n, (y / S) * L[n].n, (z / S) * L[n].n);
      const a = p(0), b = p(1), c = p(2), d = p(3);
      const bil = (q) => 1 - Math.abs(2 * q - 1);
      const f = a * 0.5 + bil(b) * 0.3 + bil(c) * 0.2, g2 = b * 0.45 + c * 0.35 + d * 0.2;
      data[i++] = Math.max(0, Math.min(255, ((f - 0.5) * 1.5 + 0.5) * 255)); data[i++] = Math.max(0, Math.min(255, ((g2 - 0.5) * 1.6 + 0.5) * 255)); data[i++] = a * 255; data[i++] = 255;
    }
    const t = (this.noise = gl.createTexture());
    gl.bindTexture(gl.TEXTURE_3D, t);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, S, S, S, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    this.fbo = gl.createFramebuffer(); this.ftex = gl.createTexture();
  }
  meshes() {
    const gl = this.gl;
    const buf = (d, target = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(target, b); gl.bufferData(target, d, gl.STATIC_DRAW); return b; };
    const attr = (i, n, stride, off, div = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride * 4, off * 4); gl.vertexAttribDivisor(i, div); };
    // Trees
    this.treeVao = gl.createVertexArray(); gl.bindVertexArray(this.treeVao);
    const T = new Float32Array(this.trees.length * 4);
    this.trees.forEach((t, i) => T.set([t[0], t[1], t[2], (i * 0.61803) % 1], i * 4));
    buf(T); attr(0, 4, 4, 0, 1); this.nTrees = this.trees.length;
    // Houses: a box with a gable roof.
    this.houseVao = gl.createVertexArray(); gl.bindVertexArray(this.houseVao);
    const L = 7, W = 4, H = 5, R = 8.5, V = [];
    const quad = (a, b, c, d, n, m) => { for (const p of [a, b, c, a, c, d]) V.push(...p, m, ...n); };
    quad([-L, -W, 0], [L, -W, 0], [L, -W, H], [-L, -W, H], [0, -1, 0], 0); quad([-L, W, 0], [L, W, 0], [L, W, H], [-L, W, H], [0, 1, 0], 0);
    quad([L, -W, 0], [L, W, 0], [L, W, H], [L, -W, H], [1, 0, 0], 0); quad([-L, -W, 0], [-L, W, 0], [-L, W, H], [-L, -W, H], [-1, 0, 0], 0);
    for (const s of [-1, 1]) V.push(s * L, -W, H, 0, s, 0, 0, s * L, W, H, 0, s, 0, 0, s * L, 0, R, 0, s, 0, 0);
    quad([-L - 0.5, -W - 0.5, H - 0.3], [L + 0.5, -W - 0.5, H - 0.3], [L + 0.5, 0, R], [-L - 0.5, 0, R], [0, -0.66, 0.75], 1);
    quad([-L - 0.5, W + 0.5, H - 0.3], [L + 0.5, W + 0.5, H - 0.3], [L + 0.5, 0, R], [-L - 0.5, 0, R], [0, 0.66, 0.75], 1);
    buf(new Float32Array(V)); attr(0, 4, 7, 0); attr(1, 3, 7, 4); this.nHouseV = V.length / 7;
    const I = new Float32Array(this.houses.flat()); buf(I); attr(2, 4, 5, 0, 1); attr(3, 1, 5, 4, 1); this.nHouses = this.houses.length;
    // Airplane
    const m = (this.mesh = buildPlane());
    this.planeVao = gl.createVertexArray(); gl.bindVertexArray(this.planeVao);
    buf(m.position); attr(0, 3, 3, 0); buf(m.normal); attr(1, 3, 3, 0); buf(m.material); attr(2, 1, 1, 0);
    buf(m.index, gl.ELEMENT_ARRAY_BUFFER);
    // Ribbon and pencil: rewritten every frame.
    this.ribVao = gl.createVertexArray(); gl.bindVertexArray(this.ribVao);
    this.ribData = new Float32Array(1400 * 2 * 8); this.ribBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ribBuf); gl.bufferData(gl.ARRAY_BUFFER, this.ribData.byteLength, gl.DYNAMIC_DRAW);
    attr(0, 4, 8, 0); attr(1, 4, 8, 4);
    this.penVao = gl.createVertexArray(); gl.bindVertexArray(this.penVao);
    this.penMax = 4000; this.penData = new Float32Array(this.penMax * 9); this.penBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.penBuf); gl.bufferData(gl.ARRAY_BUFFER, this.penData.byteLength, gl.DYNAMIC_DRAW);
    attr(0, 3, 9, 0, 1); attr(1, 3, 9, 3, 1); attr(2, 3, 9, 6, 1);
    gl.bindVertexArray(null);
  }

  use(name, cam, sketch = 0) {
    const gl = this.gl, q = this.programs[name], u = q.u;
    gl.useProgram(q.p);
    if (u.uEye) gl.uniform3fv(u.uEye, cam.p);
    if (u.uR) gl.uniform3fv(u.uR, cam.r);
    if (u.uU) gl.uniform3fv(u.uU, cam.u);
    if (u.uF) gl.uniform3fv(u.uF, cam.f);
    if (u.uSun) gl.uniform3fv(u.uSun, SUN);
    if (u.uView) gl.uniform4f(u.uView, cam.cx, cam.cy, 1 / cam.foc, cam.foc);
    if (u.uPort) gl.uniform4f(u.uPort, cam.vp[0], cam.vp[1], cam.vp[2], cam.vp[3]);
    if (u.uSketch) gl.uniform1f(u.uSketch, sketch);
    if (u.uTime) gl.uniform1f(u.uTime, this.time % 1000);
    if (u.uExpo) gl.uniform1f(u.uExpo, this.expo);
    if (u.uTile) gl.uniform1f(u.uTile, TILE);
    if (u.uGloom) gl.uniform1f(u.uGloom, this.gloom);
    if (u.uGround) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.ground); gl.uniform1i(u.uGround, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.water); gl.uniform1i(u.uWater, 1); gl.activeTexture(gl.TEXTURE0); }
    return u;
  }
  port(cam) { this.gl.viewport(...cam.vp); this.gl.scissor(...cam.vp); }

  begin(time) { const gl = this.gl; this.time = time; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.clearColor(0.902, 0.914, 0.91, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); }

  land(cam, sketch = 0) {
    const gl = this.gl;
    this.port(cam);
    gl.depthMask(true); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    this.use("sky", cam, sketch); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    this.use("house", cam, sketch); gl.bindVertexArray(this.houseVao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.nHouseV, this.nHouses);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    this.use("tree", cam, sketch); gl.bindVertexArray(this.treeVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nTrees);
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  }

  // front: [x, y] of the bank, near: 0..1 cloud closing in around us, deep: 0..1 only grey
  cloud(cam, front, near, deep, flown, quality) {
    const gl = this.gl;
    const s = quality, w = Math.max(16, Math.round(cam.vp[2] * s)), h = Math.max(16, Math.round(cam.vp[3] * s));
    if (this.cloudSize[0] !== w || this.cloudSize[1] !== h) {
      this.cloudSize = [w, h];
      gl.bindTexture(gl.TEXTURE_2D, this.ftex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.ftex, 0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, w, h); gl.scissor(0, 0, w, h);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    const k = w / cam.vp[2];
    const c2 = { ...cam, cx: cam.cx * k, cy: cam.cy * k, foc: cam.foc * k, vp: [0, 0, w, h] };
    const u = this.use("cloud", c2);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, this.noise); gl.uniform1i(u.uNoise, 2); gl.activeTexture(gl.TEXTURE0);
    gl.uniform4f(u.uFront, front[0], front[1], near, deep);
    gl.uniform3f(u.uFlow, flown % 25704, this.small ? 40 : 54, this.small ? 1.1 : 1.072);
    gl.uniform1f(u.uBase, BASE); gl.uniform1f(u.uRush, this.rush);
    gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.port(cam);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const b = this.use("blit", cam);
    gl.bindTexture(gl.TEXTURE_2D, this.ftex); gl.uniform1i(b.uTex, 0); gl.uniform2f(b.uSize, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  // rot: columns are the body axes (ahead, right, up) in the world
  plane(cam, rot, pos, scale, sketch, haze, px) {
    const gl = this.gl;
    this.port(cam);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    const set = (u) => { gl.uniformMatrix3fv(u.uRot, false, rot); gl.uniform3fv(u.uPos, pos); gl.uniform1f(u.uScale, scale); if (u.uHaze) gl.uniform1f(u.uHaze, haze); };
    if (sketch) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); }
    set(this.use("plane", cam, sketch));
    gl.bindVertexArray(this.planeVao); gl.drawElements(gl.TRIANGLES, this.mesh.index.length, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    if (sketch) this.outline(cam, rot, pos, scale, px);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    set(this.use("prop", cam, sketch)); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true);
  }

  // Outline of the drawn airplane: edges where one side faces us and the other does not.
  outline(cam, m, pos, scale, px) {
    const E = this.mesh.edges, st = this.mesh.edgeStride, D = this.penData;
    // Eye in body axes.
    const rx = cam.p[0] - pos[0], ry = cam.p[1] - pos[1], rz = cam.p[2] - pos[2];
    const ex = (rx * m[0] + ry * m[1] + rz * m[2]) / scale, ey = (rx * m[3] + ry * m[4] + rz * m[5]) / scale, ez = (rx * m[6] + ry * m[7] + rz * m[8]) / scale;
    const proj = (x, y, z, o, i) => {
      const wx = (m[0] * x + m[3] * y + m[6] * z) * scale - rx, wy = (m[1] * x + m[4] * y + m[7] * z) * scale - ry, wz = (m[2] * x + m[5] * y + m[8] * z) * scale - rz;
      const cz = wx * cam.f[0] + wy * cam.f[1] + wz * cam.f[2];
      o[i] = ((wx * cam.r[0] + wy * cam.r[1] + wz * cam.r[2]) / cz) * cam.foc + cam.cx;
      o[i + 1] = ((wx * cam.u[0] + wy * cam.u[1] + wz * cam.u[2]) / cz) * cam.foc + cam.cy;
      o[i + 2] = 1.00005 - 1 / cz - 0.0000; // same depth as the mesh, which is pushed back a little
    };
    let n = 0;
    for (let i = 0; i < E.length && n < this.penMax; i += st) {
      const vx = ex - E[i], vy = ey - E[i + 1], vz = ez - E[i + 2];
      const a = vx * E[i + 6] + vy * E[i + 7] + vz * E[i + 8], b = vx * E[i + 9] + vy * E[i + 10] + vz * E[i + 11];
      const sil = a * b <= 0, k = E[i + 12];
      if (!sil && !k) continue;
      const o = n * 9;
      proj(E[i], E[i + 1], E[i + 2], D, o); proj(E[i + 3], E[i + 4], E[i + 5], D, o + 3);
      D[o + 6] = (sil ? 1.7 : 1.1) * px; D[o + 7] = sil ? 0.95 : 0.6; D[o + 8] = i * 3.7;
      n++;
    }
    this.pen(cam, n, 0, true);
  }

  pen(cam, n, free, depth) {
    const gl = this.gl;
    this.port(cam);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.penBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.penData, 0, n * 9);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (depth) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    const u = this.use("pen", cam); gl.uniform1f(u.uFree, free);
    gl.bindVertexArray(this.penVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    gl.depthMask(true);
  }

  // The body line: from a to b in pixels of the viewport.
  line(cam, ax, ay, bx, by, width, weight, px) {
    const D = this.penData;
    // Two passes of the pencil, a hair apart.
    D.set([ax, ay, 0, bx, by, 0, width, weight, 0], 0);
    this.pen(cam, 1, px, false);
  }

  // pts: function (i, out) fills position xyz, age, half wing vector
  ribbon(cam, n, scale, sketch, dist, flat = 0) {
    const gl = this.gl;
    if (n < 2) return;
    this.port(cam);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.ribBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ribData, 0, n * 16);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.enable(gl.DEPTH_TEST);
    const u = this.use("rib", cam, sketch); gl.uniform1f(u.uScale, scale); gl.uniform1f(u.uFlat, flat); gl.uniform1f(u.uNear, dist);
    gl.depthMask(false); gl.bindVertexArray(this.ribVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2); gl.depthMask(true);
  }
}
