// The machine: drawn in millimetres around the middle of the die, so that the chip in its window is the real one.
export const MM = 1000 / 1.5;      // lambda in a millimetre
export const BODY = { x: 0, y: 15.5, w: 33, h: 52.5 };
export const SCREEN = { x: 0, y: 38, half: 22.4 };
export const KEYS = [[-21, -23, 0], [-7, -23, 2], [7, -23, 3], [21, -23, 1]];   // x, y, key number: left, up, down, right
export const KEY_HALF = 5.6;

export const MACHINE_FS = `
in vec2 uv; out vec4 o; uniform vec2 uRes; uniform vec4 uCam; uniform float uK,uGlow; uniform vec4 uKeys,uDie; uniform vec2 uLight; uniform sampler2D uPix; uniform vec2 uPads[12]; uniform vec3 uSig;
float rb(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float seg(vec2 p,vec2 a,vec2 b,out float t){vec2 d=b-a;t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*t);}
vec2 grad(vec2 p,vec2 h,float r){vec2 e=vec2(.02,0.);return normalize(vec2(rb(p+e.xy,h,r)-rb(p-e.xy,h,r),rb(p+e.yx,h,r)-rb(p-e.yx,h,r))+1e-6);}
// the engraved line from a key to the chip, and the length of the way walked on it
vec2 track(vec2 p,int i){ float kx=i==0?-21.:i==1?-7.:i==2?7.:21., tx=i==0?-4.6:i==1?-1.6:i==2?1.6:4.6, ym=(i==0||i==3)?-12.:-14.2; float t; vec2 A=vec2(kx,-16.6),B=vec2(kx,ym),C=vec2(tx,ym),D=vec2(tx,-8.6);
  float a=seg(p,A,B,t), l1=ym+16.6, l2=abs(tx-kx), l3=-8.6-ym, s=t*l1, b=seg(p,B,C,t); if(b<a){a=b;s=l1+t*l2;} float c=seg(p,C,D,t); if(c<a){a=c;s=l1+l2+t*l3;} return vec2(a,s/(l1+l2+l3)); }
float tri(vec2 p,int k){ if(k==0)p=vec2(-p.x,p.y); else if(k==1)p=vec2(p.y,p.x); else if(k==2)p=vec2(-p.y,p.x); p.y=abs(p.y); return max(dot(p-vec2(1.55,0.),normalize(vec2(.62,1.))),-p.x-1.05); }
void main(){
  vec2 C=(uDie.xy+uDie.zw)*.5; vec2 p=((gl_FragCoord.xy-uRes*.5)/uK+uCam.zw+(uCam.xy-C))*.0015; float px=.0015/uK; float aa=.75*px;
  #define IN(d) (1.-smoothstep(-aa,aa,d))
  vec2 Ld=normalize(vec2(-.62,.78)+uLight*.25);
  float close=smoothstep(.02,.16,uK/max(uRes.x,uRes.y)*1000.);   // the eye adapts to the chip as it fills the view
  // the table
  float n1=noise(p*.9)*.5+noise(p*3.1)*.3;
  vec3 c=lin(vec3(.118,.158,.208));
  c*=1.05+.75*exp(-dot(p-vec2(-34.,60.),p-vec2(-34.,60.))*.00016)-.25*smoothstep(60.,170.,length(p-vec2(0.,20.)));
  c*=.97+.06*n1;
  vec2 bp=p-vec2(0.,15.5); vec2 bh=vec2(33.,52.5);
  float sd=rb(bp,bh,8.);
  float s1=rb(bp-vec2(4.5,-6.),bh,9.), s2=rb(bp-vec2(1.,-1.6),bh,8.);
  c*=1.-.62*(1.-smoothstep(-9.,11.,s1)); c*=1.-.6*(1.-smoothstep(-1.5,2.2,s2));
  // body
  if(sd<aa){
    vec3 base=lin(vec3(.775,.785,.760));
    vec3 b=base*(.90+.16*smoothstep(-60.,60.,dot(bp,Ld)));
    b*=.985+.03*hash(floor(p*7.));
    float bev=smoothstep(-2.6,0.,sd); vec2 g=grad(bp,bh,8.); float l=dot(g,Ld);
    b*=1.+bev*bev*(l>0.?.34:.52)*l; b+=pow(bev,3.)*max(l,0.)*.10;
    // the lines from the keys to the chip and on to the screen, with the press running along them
    { for(int i=0;i<4;i++){ vec2 h=track(p,i); vec2 h2=track(p-Ld*.16,i); b*=1.-.42*(1.-smoothstep(.16,.30,h.x)); b*=1.+.16*(1.-smoothstep(.16,.30,h2.x))*smoothstep(.16,.30,h.x);
        int id=i==0?0:i==1?2:i==2?3:1; if(id==int(uSig.x+.5)&&uSig.y>0.){ float u=uSig.y*1.35-h.y; float w=smoothstep(-.05,.02,u)*exp(-max(u,0.)*2.4)*(1.-smoothstep(1.,1.35,uSig.y)); b=mix(b,lin(vec3(1.,.80,.36))*1.25,w*(1.-smoothstep(.20,.42,h.x))); b+=vec3(1.,.55,.16)*w*(.55*exp(-h.x*1.1)+.10*exp(-h.x*.28)); } }
      float t; for(int i=0;i<3;i++){ vec2 o=vec2((float(i)-1.)*2.,0.); float h=seg(p,vec2(0.,8.6)+o,vec2(0.,12.8)+o,t); b*=1.-.42*(1.-smoothstep(.16,.30,h)); if(uSig.z>0.){ float u=uSig.z*1.4-t; float w=smoothstep(-.10,.04,u)*exp(-max(u,0.)*2.)*(1.-smoothstep(1.,1.4,uSig.z)); b=mix(b,lin(vec3(1.,.80,.36))*1.25,w*(1.-smoothstep(.20,.42,h))); b+=vec3(1.,.55,.16)*w*(.4*exp(-h*1.1)+.08*exp(-h*.28)); } } }
    // screen
    vec2 q=p-vec2(0.,38.); float d=rb(q,vec2(25.4),3.4);
    vec2 gq=grad(q,vec2(25.4),3.4);
    b=mix(b,b*(1.-.5*dot(gq,Ld)),(1.-smoothstep(.0,1.1,d))*step(0.,d));
    if(d<aa){
      vec3 gl=lin(vec3(.055,.075,.095))*(1.+.5*smoothstep(20.,-30.,dot(q,-Ld)));
      gl*=1.-.55*(1.-smoothstep(0.,3.,-d-0.))*max(0.,dot(gq,Ld)+.35);
      vec2 g2=(q+22.4)/44.8*16.; vec2 id=floor(g2);
      vec3 on=lin(vec3(1.,.93,.76));
      float glow=0.;
      if(all(greaterThan(g2,vec2(-2.)))&&all(lessThan(g2,vec2(18.)))) for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ vec2 k=id+vec2(i,j); if(k.x<0.||k.y<0.||k.x>15.||k.y>15.)continue; float v=texelFetch(uPix,ivec2(int(k.x),15-int(k.y)),0).r; vec2 e=g2-k-.5; glow+=v*exp(-dot(e,e)*1.1); }
      gl+=on*glow*.052;
      if(all(greaterThanEqual(id,vec2(0.)))&&all(lessThan(id,vec2(16.)))){
        float v=texelFetch(uPix,ivec2(int(id.x),15-int(id.y)),0).r; vec2 e=(fract(g2)-.5)*2.8; float t=rb(e,vec2(1.21),.22);
        float a=IN(t); gl=mix(gl,mix(lin(vec3(.085,.112,.138)),on*(1.02-.10*dot(e,e)*.4),v),a);
      }
      // the glass catches the window
      float re=smoothstep(-6.,-5.6,q.x*.8+q.y-14.)*(1.-smoothstep(9.,9.4,q.x*.8+q.y-14.));
      gl+=vec3(.55,.68,.8)*(.012*re+.010*smoothstep(-20.,40.,dot(q,Ld)));
      b=mix(b,gl,IN(d));
    }
    // keys
    for(int i=0;i<4;i++){
      float kx=i==0?-21.:i==1?-7.:i==2?7.:21.; int id=i==0?0:i==1?2:i==2?3:1; float dn=id==0?uKeys.x:id==1?uKeys.y:id==2?uKeys.z:uKeys.w;
      vec2 q=p-vec2(kx,-23.); float well=rb(q,vec2(6.3),2.2); vec2 gw=grad(q,vec2(6.3),2.2);
      b=mix(b,b*(.50-.18*dot(gw,Ld)),IN(well));
      float sh=rb(q-vec2(.9,-1.2)*(1.-.75*dn),vec2(5.7),1.9);
      b*=1.-.55*(1.-smoothstep(-.6,1.5,sh))*(1.-.5*dn);
      vec2 qq=q-vec2(-.18,.28)*(1.-dn); float k=rb(qq,vec2(5.7-.12*dn),1.8);
      vec3 kc=id==0?lin(vec3(.27,.60,.36)):id==2?lin(vec3(.84,.30,.24)):id==3?lin(vec3(.27,.47,.80)):lin(vec3(.86,.71,.27));
      vec2 gk=grad(qq,vec2(5.7),1.8); float kb=smoothstep(-1.5,0.,k), ll=dot(gk,Ld);
      kc*=(.94+.10*dot(qq,Ld)/6.)*(1.-.16*dn); kc*=1.-.10*(1.-smoothstep(0.,5.,length(qq+Ld*1.5)))*.6;
      kc*=1.+kb*ll*(ll>0.?.42:.55); kc+=pow(kb,4.)*max(ll,0.)*.12;
      float ar=tri(qq,i==0?0:i==1?1:i==2?2:3); vec3 ink=lin(vec3(.97,.96,.92)); kc=mix(kc,ink*(.92-.1*dn),IN(ar));
      b=mix(b,kc,IN(k));
    }
    // the window with the chip
    { vec2 q=p; float w=rb(q,vec2(9.3,8.8),2.6); vec2 gq=grad(q,vec2(9.3,8.8),2.6);
      b=mix(b,b*(1.-.5*dot(gq,Ld)),(1.-smoothstep(0.,.8,w))*step(0.,w));
      if(w<aa){
        vec3 ce=lin(vec3(.205,.232,.275))*(.95+.08*noise(p*3.)); ce*=1.-.5*(1.-smoothstep(0.,2.2,-w))*max(0.,dot(gq,Ld)+.3);
        // gold fingers on the ceramic shelf
        vec3 gold=lin(vec3(.86,.70,.36));
        float side=sign(q.x); vec2 f=vec2(abs(q.x),q.y); float pitch=1.02; float fy=(fract(f.y/pitch)-.5)*pitch; float fi=floor(f.y/pitch);
        float ff=max(abs(fy)-.33,max(4.75-f.x,f.x-7.8)); ff=max(ff,abs(f.y)-4.6);
        float spec=.55+.75*pow(.5+.5*sin(f.x*1.1+fi*.3+uLight.x*2.+q.y*.25),4.);
        ce*=1.-.35*(1.-smoothstep(-.05,.22,max(abs(fy-.0+.10)-.33,max(4.7-f.x,f.x-7.85))))*step(abs(f.y)-4.6,0.);
        ce=mix(ce,gold*spec,IN(ff));
        // cavity with a gold floor
        float cv=rb(q,vec2(4.35,4.05),.35); vec2 gc=grad(q,vec2(4.35,4.05),.35);
        vec3 fl=mix(gold,lin(vec3(.30,.40,.52)),close)*mix(.34+.30*noise(p*vec2(3.,16.))+.35*exp(-pow(dot(q,Ld)-1.5+uLight.x*2.,2.)*.25),.085+.10*exp(-pow(dot(q,Ld)-3.4+uLight.x*2.,2.)*.10),close); fl*=1.-.72*(1.-smoothstep(0.,1.0,-cv))*max(0.,dot(gc,Ld)+.45);
        vec2 dh=(uDie.zw-uDie.xy)*.00075; float ds=rb(q-vec2(.10,-.14),dh,.05); fl*=1.-.7*(1.-smoothstep(-.05,.28,ds));
        ce=mix(ce,ce*1.7,(1.-smoothstep(0.,.10,cv))*step(0.,cv)*max(0.,-dot(gc,Ld)+.4)); ce=mix(ce,fl,IN(cv));
        ce*=mix(1.,.24,close);
        // bond wires
        for(int i=0;i<12;i++){ vec2 A=(uPads[i]-C)*.0015; float s=sign(A.x); vec2 B=vec2(s*5.15,(floor(A.y*1.32/1.02)+.5)*1.02); float t;
          float ws=seg(q-vec2(.22,-.30)*1.,A,B,t); ce*=1.-.5*(1.-smoothstep(.0,.11,ws))*sin(t*3.14);
          float wd=seg(q,A,B,t); float e=wd-.032; float sp=.6+1.6*exp(-pow((t-.45-.1*uLight.x)*5.,2.)); ce=mix(ce,gold*sp*(1.-.5*smoothstep(0.,.032,wd))*mix(1.,.62,close),IN(e)); }
        // quartz
        float re=smoothstep(3.0,3.06,q.x*.55+q.y+1.5)*(1.-smoothstep(6.4,6.46,q.x*.55+q.y+1.5));
        ce+=vec3(.6,.75,.9)*(.022*re+.008)*smoothstep(.4,2.,uGlow+.0);
        b=mix(b,ce,IN(w));
      } }
    // two screws
    c=mix(c,b,IN(sd));
  }
  o=vec4(toneOut(c,gl_FragCoord.xy),1.);
}`;
