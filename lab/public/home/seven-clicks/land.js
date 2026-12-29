// The sky and the country at dusk, as a program for the graphics chip. It is dear, so it is painted once, a sample at a time, into a
// picture a little larger than the window. In linear light. Colours are written as they look on the screen.
export const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
export const hex = s => [1, 3, 5].map(i => lin(parseInt(s.slice(i, i + 2), 16) / 255));
const v3 = s => `vec3(${hex(s).map(v => v.toFixed(5))})`, list = a => `vec3[${a.length}](${a.map(v3)})`;

// Height over the horizon in heights of the drawing, and the colour there: where the sun went down, and far away from it.
const SKY = [[0, "#ffce80", "#c87a86"], [.010, "#ffae62", "#c0758a"], [.028, "#f88a5c", "#a86b8e"], [.055, "#d06d75", "#826092"], [.090, "#93608c", "#655791"], [.135, "#5f538f", "#4c4c88"], [.19, "#3d4883", "#36437c"], [.25, "#2a3a72", "#27376d"], [.36, "#1e2d5e", "#1c2b5a"], [.6, "#172450", "#17244f"], [1, "#131e45", "#131e45"]];
export function strip(N = 512) {
  const out = new Float32Array(N * 8);
  for (const side of [1, 2]) {
    const p = SKY.map(s => [s[0], hex(s[side]).map(Math.cbrt)]), raw = [];
    for (let i = 0; i < N; i++) { const e = ((i + .5) / N) ** 2; let k = 0; while (k < p.length - 2 && e > p[k + 1][0]) k++; const t = Math.min(1, Math.max(0, (e - p[k][0]) / (p[k + 1][0] - p[k][0]))); raw.push([0, 1, 2].map(c => p[k][1][c] + (p[k + 1][1][c] - p[k][1][c]) * t)); }
    // Round the corners between the colours, or they would show as bands.
    for (let i = 0; i < N; i++) { const s = [0, 0, 0]; let w = 0; for (let d = -17; d <= 17; d++) { const g = Math.exp(-d * d / 105), q = raw[Math.abs(Math.min(N - 1, i + d))]; w += g; for (let c = 0; c < 3; c++) s[c] += g * q[c]; } for (let c = 0; c < 4; c++) out[((side - 1) * N + i) * 4 + c] = c < 3 ? (s[c] / w) ** 3 : 1; }
  }
  return out;
}

export const NOISE = `
float hash(ivec2 p){ uint h = uint(p.x)*374761393u+uint(p.y)*668265263u; h = (h^(h>>13))*1274126177u; return float(h^(h>>16))/4294967296.; }
float hash(int x, int y){ return hash(ivec2(x,y)); }
float noise(vec2 p){ ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+ivec2(1,0)),f.x),mix(hash(i+ivec2(0,1)),hash(i+ivec2(1,1)),f.x),f.y); }
float noise(float x, float y){ return noise(vec2(x,y)); }`;

// How far it is to the river (red) and to the next road (green): 400 at their middle, 0 at 400 steps and beyond.
export const GUIDE = [`layout(location=0) in vec2 c; layout(location=1) in vec4 s; uniform vec4 lens, rect; flat out vec4 seg; out vec2 at;
void main(){ vec2 d = s.zw-s.xy; float l = max(length(d),1e-3); vec2 t = d/l, n = vec2(-t.y,t.x); vec2 p = mix(s.xy,s.zw,c.x)+t*(c.x*2.-1.)*400.+n*c.y*400.; p.y = max(p.y,300.); at = p; seg = s;
  gl_Position = vec4(((lens.z+lens.x*p.x/p.y-rect.x)/rect.z*2.-1.)*p.y,((lens.w+lens.x*lens.y/p.y-rect.y)/rect.w*2.-1.)*p.y,0.,p.y); }`,
`flat in vec4 seg; in vec2 at; out vec4 o; void main(){ vec2 d = seg.zw-seg.xy, q = at-seg.xy; o = vec4(400.-length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))); }`];

// What the lamps throw on the ground: a round patch each. From the air a round patch is four to eight times as wide as it is high: that
// is what lays the letters down.
export const POOL = [`layout(location=0) in vec2 c; layout(location=1) in vec4 a; layout(location=2) in vec4 b; uniform vec4 lens, rect; uniform vec2 size; out vec2 at; flat out vec3 col;
void main(){ at = c*size.x*b.w; vec2 p = a.xy+at; col = b.rgb*a.z*.66*pow(min(1.15,size.y/a.y),.6);
  gl_Position = vec4(((lens.z+lens.x*p.x/p.y-rect.x)/rect.z*2.-1.)*p.y,((lens.w+lens.x*lens.y/p.y-rect.y)/rect.w*2.-1.)*p.y,0.,p.y); }`,
`in vec2 at; flat in vec3 col; uniform vec2 size; uniform float r; out vec4 o; void main(){ float e = dot(at,at), v = 1./(1.+e/(r*r)), z = 1./(1.+size.x*size.x/(r*r)); o = vec4(col*max(0.,v*v-z*z),0.); }`];

export const LAND = `
// lens: focal length, height, straight ahead, horizon. pic: size of the drawing, scale of small things, metres in a step.
uniform vec4 lens, pic, rect, look, peak, moon, apron, ridges; uniform vec2 res, jitter, glow, veil; uniform float tall, taxiwide, row;
uniform vec4 A[40], B[40], taxi[30], clouds[6], yard[7]; uniform vec2 port[11]; uniform float seeds[6]; uniform sampler2D guide, lut; out vec4 o; ${NOISE}
const vec3 CROP[7] = ${list(["#3b3a78", "#2b336e", "#252f69", "#33387a", "#292d64", "#273f73", "#463f80"])}, HILL[3] = ${list(["#7d5a90", "#5d4b87", "#403a74"])};
const vec3 WOOD0 = ${v3("#12163c")}, WOOD1 = ${v3("#2c3166")}, GRASS0 = ${v3("#292e64")}, GRASS1 = ${v3("#2d3369")}, HAZE0 = ${v3("#4a4683")}, HAZE1 = ${v3("#8a6094")}, HAZE2 = ${v3("#dc8482")}, MIST = ${v3("#8d7db4")}, FOG = ${v3("#6d6aad")};
const vec3 WATER0 = ${v3("#8679b8")}, WATER1 = ${v3("#4456a2")}, ASPHALT = ${v3("#353560")}, PAINT = ${v3("#aeaad4")}, ROAD = ${v3("#52518a")}, TAXI = ${v3("#3b3d6d")}, PEAK0 = ${v3("#4d4685")}, SNOW = ${v3("#9c93c2")}, TRACK = ${v3("#3a3b70")};
float ss(float a, float b, float x){ return smoothstep(0.,1.,(x-a)/(b-a)); }
vec3 sky(float e, float g){ float u = sqrt(clamp(e,0.,1.)); return mix(texture(lut,vec2(u,.75)).rgb,texture(lut,vec2(u,.25)).rgb,g); }

// ---------- the plain. A country of districts, each with a direction of its own, in them rows of fields. Far out the fields are long strips.
float inPort(vec2 p){ float m = 1e9, s = 1.; for(int i=0,j=10;i<11;j=i++){ vec2 e = port[j]-port[i], w = p-port[i], b = w-e*clamp(dot(w,e)/dot(e,e),0.,1.); m = min(m,dot(b,b)); bvec3 c = bvec3(p.y>=port[i].y,p.y<port[j].y,e.x*w.y>e.y*w.x); if(all(c)||all(not(c))) s = -s; } return s*sqrt(m); }
float edge(vec2 p){ return 96.*(noise(p/310.)-.5)+34.*(noise(p/95.+vec2(3.,9.))-.5); }
struct Field { float id, d, u, border; bool wood, hedge, port; };
Field field(vec2 p){
  const float D = 1300.; Field q; vec2 w = p+(vec2(noise(p/700.),noise(p/700.+vec2(40.,0.)))-.5)*160.+look.yz; ivec2 i = ivec2(floor(w/D)), b = i; float near = 1e18, next = 1e18; vec2 c0 = w;
  for(int n=-1;n<=1;n++) for(int m=-1;m<=1;m++){ ivec2 c = i+ivec2(m,n); vec2 z = (vec2(c)+.1+.8*vec2(hash(c),hash(c.y,c.x+31)))*D, d = z-w; float l = dot(d,d); if(l<near){ next = near; near = l; b = c; c0 = z; } else next = min(next,l); }
  float far = c0.y-look.z, k = hash(b.x*7+3,b.y*13+1); bool strips = hash(b.x+5,b.y*3+8)<(far>3300.?.72:.10);
  float a = look.x+(k-.5)*1.1; if(strips&&hash(b.x*5+1,b.y+60)<.62) a += 1.25;
  q.border = (sqrt(next)-sqrt(near))*.5; float c = cos(a), s = sin(a), u = w.x*c+w.y*s, v = w.y*c-w.x*s;
  float rh = row*(strips?.42+.40*hash(b.x,b.y+9):.7+.8*hash(b.x,b.y+9)), r = v/rh, rf = fract(r); int ri = int(floor(r));
  float cw = row*(strips?3.4+3.4*hash(ri+b.x*17,b.y*5+2):1.15+1.7*hash(ri+b.x*17,b.y*5+2)), off = hash(ri*3+b.x,b.y+77)*5., cc = u/cw+off, cf = fract(cc); int ci = int(floor(cc));
  float id = hash(ci*31+b.x*7,ri*17+b.y*3), e = min(min(min(rf,1.-rf)*rh,min(cf,1.-cf)*cw),q.border); q.id = id; q.u = v;
  // some fields are cut in two or three
  if(!strips&&id>.55){ float m = id>.82?3.:2., t = cf*m, tf = fract(t); e = min(e,min(tf,1.-tf)*cw/m); q.id = hash(int(floor(t))+ci*13,ri+b.x*5+11); q.u = u; }
  q.d = e; vec2 m = vec2((float(ci)+.5-off)*cw,(float(ri)+.5)*rh), mid = vec2(m.x*c-m.y*s,m.x*s+m.y*c)-look.yz;
  // The airfield ends where a field ends. The fields next to it are hedged.
  float o = inPort(mid), here = inPort(p)+edge(p); q.port = here<0.||o<-.30*min(rh,cw)&&here<rh*.8;
  float wooded = noise(p/2300.+vec2(3.+look.y/900.,8.)); q.wood = !q.port&&q.id<.05+.55*ss(.52,.74,wooded);
  q.hedge = !q.wood&&!q.port&&hash(ri+b.x*3,b.y*11+(cf<.5?ci:ci+1))<(here<330.&&!strips?.72:.36); return q;
}
vec2 ways(vec2 p){ vec2 q = vec2(lens.z+lens.x*p.x/p.y,lens.w+lens.x*lens.y/p.y); return 400.-textureLod(guide,(q-rect.xy)/rect.zw,0.).rg; }
float banks(vec2 p){ return 38.+14.*sin(p.x/330.+p.y/410.)+9.*sin(p.x/97.+2.)*sin(p.y/131.)+min(240.,max(0.,p.y-3500.)*.016); }
#ifndef ROUGH
// crowns of trees: round tops of different height
float crown(vec2 p, float s){ p /= s; ivec2 i = ivec2(floor(p)); float m = 0.; for(int n=-1;n<=1;n++) for(int k=-1;k<=1;k++){ ivec2 c = i+ivec2(k,n); vec2 d = vec2(c)+.15+.7*vec2(hash(c),hash(c.y+57,c.x))-p; m = max(m,(.62+.38*hash(c.x+9,c.y))*sqrt(max(0.,1.-dot(d,d)*1.35))); } return m; }
float height(vec2 p){
  vec2 g = ways(p); float w = g.x-banks(p); if(w<6.) return 0.; Field q = field(p); float z = 0.; if(q.port) return 0.;
  if(q.wood) z = 15.*ss(0.,6.,q.d)*(.40+.42*crown(p,4.6)+.18*noise(p/13.));
  else if(q.hedge&&q.d<5.) z = 5.5*ss(4.,1.6,q.d)*crown(p,5.)*ss(.24,.44,noise(p/62.+7.));
  if(w<34.&&p.y<9000.){ float n = ss(.40,.74,noise(p/75.)*.7+noise(p/26.)*.3); z = max(z,12.*ss(4.,9.,w)*ss(12.+26.*n,8.+10.*n,w)*crown(p,6.)*sqrt(n)); }
  return z*ss(5.,12.,g.y);
}
#endif

// ---------- air: the warmth of the last light that lies on the ground, haze, and mist over the low land. a: how much of a lamp's light comes back
vec4 air(vec3 c, float back, vec2 p, float d, float x, float g, float thick, float z, float w){
  float e = d/pic.y, vx = p.x/p.y*lens.x/pic.x, light = 1.22*(1.-.26*ss(.22,.78,abs(vx))*ss(.2,.7,e)), warm = exp(-e/.15)*(.30+.70*g)*.42; c *= light*(1.+warm*vec3(2.6,.9,.8));
  float t = (1.-exp(-max(0.,p.y-1200.)/look.w))*thick, far = ss(3500.,16000.,p.y); vec3 hz = mix(mix(HAZE0,HAZE1,far),HAZE2,far*far*g*.55);
  vec3 r = mix(c*(1.-.26*ss(.28,.74,e)),hz*(.72+.28*far),t);
  float n = noise(p/vec2(2600.,1700.)+vec2(5.,2.))*.62+noise(p/vec2(900.,620.))*.38, m = ss(.50,.80,n)*ss(4800.,9000.,p.y)*veil.x*thick; r = mix(r,mix(MIST,sky(.012,g),.16*g),m); t += m*(1.-t);
  if(w<300.&&p.y<9000.){ float f = ss(300.,0.,w)*ss(-90.,0.,w+60.)*ss(.34,.74,noise(p/vec2(380.,260.)+vec2(3.,1.))*.68+noise(p/vec2(120.,80.))*.32)*exp(-z/6.)*veil.y; r = mix(r,FOG,f); t += f*(1.-t); }
  return vec4(r,back*(1.-t));
}

// ---------- pavement: asphalt, paint by the book, the floodlit yard. w: metres
float seg(vec4 s, vec2 p){ vec2 d = s.zw-s.xy, q = p-s.xy; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
// What falls out of the open hangars, out of the windows of the terminal and on the yards of the farms.
float spill(vec2 w){ float s = 0.; for(int i=0;i<7;i++){ vec2 q = w-yard[i].xy; s += yard[i].z*2.4/pow(1.+dot(q,q)/(yard[i].w*yard[i].w),1.6); }
  float k = apron.z/236.; vec2 q = (w-apron.xy)/k-vec2(37.8,-apron.w*.5/k-18.); return s+1.5*ss(84.,66.,abs(q.x))*(q.y<0.?exp(q.y/8.):0.); }
// The apron, the way round the hangars to the ground before their doors, and the strip before the terminal.
bool yards(vec2 w){ float k = apron.z/236.; vec2 q = (w-apron.xy)/k; q.y += apron.w*.5/k; return q.x>-146.&&(q.x<-118.?q.y>-56.&&q.y<apron.w/k:q.x<118.&&q.y>0.&&q.y<apron.w/k||q.x<-42.&&q.y>-56.&&q.y<=0.); }
// One figure of a runway number, made of seven strokes. p.x: metres from its middle, p.y: 0 at its foot, 1 at its top, which lies further down the runway.
float figure(int n, vec2 p){
  const int S[10] = int[10](63,6,91,79,102,109,125,7,127,111); if(abs(p.x)>3.1||p.y<0.||p.y>1.) return 0.;
  int at = (p.y>.87?1:0)|(p.y<.13?8:0)|(abs(p.y-.5)<.065?64:0)|(p.x>1.3?p.y>.5?2:4:0)|(p.x<-1.3?p.y>.5?32:16:0); return (at&S[n])!=0?1.:0.;
}
bool paved(vec2 w, float g, float d, out vec3 c, out float back){
  int best = -1; float a0 = 0., c0 = 0., r0 = 0.; bool on = false; back = .24;
  for(int i=0;i<40;i++){ vec2 q = w-A[i].xy; float a = dot(q,A[i].zw), l = B[i].x; if(a<-5.||a>l+5.) continue; float r = q.x*A[i].w-q.y*A[i].z, s = abs(r); if(s>B[i].y+2.4) continue; bool own = s<B[i].y-.2&&a>0.&&a<l; if(best<0||own&&!on||own==on&&B[best].z>.5&&B[i].z<.5){ best = i; a0 = a; c0 = s; r0 = r; on = own; } }
  // It has rained: smooth wet asphalt mirrors the last light as the river does, more of it the flatter we look.
  float low = 1.-d/length(vec2(d,lens.x)); vec3 shine = sky(.020+.235*d/pic.y,.40+.60*g)*(.46*pow(low,2.6)+.035);
  if(best<0){
    if(yards(w)){ c = ASPHALT*1.35+shine; back = .30; float k = apron.z/236.; vec2 q = (w-apron.xy)/k; q.y += apron.w*.5/k;
      // the line along the stands, and one from it into each of them
      if(abs(q.y-62.)<.8&&abs(q.x)<112.||q.y>18.&&q.y<62.&&min(abs(q.x-4.7),min(abs(q.x-42.5),abs(q.x-80.2)))<.6) c = mix(c,PAINT,.45); return true; }
    { float k = apron.z/236.; vec2 q = (w-apron.xy)/k; q.y += apron.w*.5/k; if(abs(q.x-37.8)<78.&&q.y<=0.&&q.y>-32.){ c = mix(ASPHALT,ROAD,.45); back = .16; return true; } }
    for(int i=0;i<30;i++) if(seg(taxi[i],w)<taxiwide){ c = TAXI+shine*.7; back = .13; return true; }
    return false;
  }
  vec4 b = B[best]; float v = 0., small = tall>.5?1.6:1.; c = ASPHALT*.62+shine*(.93+.14*noise(w/vec2(23.,60.))); if(c0>b.y-.2&&c0<b.y+1.2) v = .34;
  if(b.z<.5){
    float left = b.x-a0; bool here = a0<left; float e = min(a0,left)*small, k = c0/(tall>.5?2.6:3.1); bool open = here?mod(b.w,2.)<.5:mod(b.w,4.)<1.5; int number = here&&tall<.5?int(b.w/4.):0;
    c *= 1.-.16*ss(60.,240.,e)*ss(620.,380.,e)*ss(b.y*.7,1.,c0);
    if(open&&e>8.&&e<52.) v = max(v,fract(k)<.60&&c0>.8&&c0<b.y-1.6?.8:0.); else if(number>0&&e>62.&&e<92.) v = max(v,.85*(r0<0.?figure(number/10,vec2(r0+4.4,(e-62.)/30.)):figure(number%10,vec2(r0-4.4,(e-62.)/30.)))); else if(open&&e>300.&&e<346.&&b.x>700.&&c0>b.y*.26&&c0<b.y*.60) v = .62; else if(c0<.7&&e>100.&&fract(a0/61.)<.62) v = .55;
  }
  c = mix(c,PAINT,v); back = mix(back,.50,v); return true;
}
float ridge(int i, float x){ float u = x/pic.x, s = 0., a = 1., w = 0., k = (i==0?4.2:i==1?5.5:7.)*ridges.w, z = i==0?3.:i==1?11.:23.; for(int n=0;n<5;n++){ s += a*noise(u*k+z+float(n)*17.,float(n)*3.7+z); w += a; a *= .47; k *= 2.15; } return pic.z*((i==0?0.:i==1?-8.:-20.)+ridges[i]*ss(.25,.85,s/w)); }
float volcano(float x){ float g = (x/pic.x-peak.x)/peak.z, w = abs(g)*(g>0.?.94:1.05), r = noise(g*5.-14.86,7.)*.6+noise(g*12.-41.3,9.)*.4-.5; return min(peak.y*(exp(-w*1.5)-.05)*(1.052+r*.10*min(1.,w*2.)),peak.y*(.945+.18*g+.012*(noise(g*60.,3.)-.5)))*pic.y; }

vec4 heaven(vec2 s, float x, float g, float up){
  float k = pic.z;
  for(int i=2;i>=0;i--){ float top = ridge(i,s.x); if(up<top){
    float Y = lens.x*lens.y/(34.*k), t = 1.-exp(-(Y-1200.)/look.w); vec3 f = mix(vec3(.05),mix(HAZE1,HAZE2,g*.55),t), q = sky(.006,g); float m = (i==0?.38:i==1?.20:.08)*g, down = clamp((top-up)/((i==2?18.:15.)*k),0.,1.);
    return vec4(mix(mix(mix(HILL[i],q,m),mix(f,q,m),down*.9),f,i==2?ss(-16.*k,-34.*k,up):0.),0.); } }
  float e = up/pic.y; vec3 c = sky(max(0.,e),g); float a = 0.;
  // thin layers of cloud, lit from below
  for(int i=0;i<6;i++){ vec4 q = clouds[i]; float z = seeds[i], u = (x-q.x)/q.z; if(abs(u)>1.) continue; float v = (e-q.y-.004*(noise(x*9.+z,z)-.5))/(q.w*(.55+.9*noise(x*14.+z,z*3.))); a = max(a,(1.-u*u)*exp(-v*v*1.8)*ss(.18,.62,noise(x*11.+z*5.,e*260.+z)*.55+noise(x*31.+z,e*420.)*.45+.22*(1.-u*u))); }
  if(a>0.) c = mix(c,sky(max(0.,e*.30),g)*vec3(.92,.80,.95)+vec3(.02,0.,.02),a*.62);
  // the moon, two days old, lit from where the sun went down, and the rest of it in the light of the earth
  vec2 r = vec2(s.x-moon.x*pic.x,moon.y*pic.y-s.y)/moon.z; float rr = length(r);
  if(rr<9.){ vec2 l = vec2(-.70,-.715); float side = dot(r,l), over = dot(r,vec2(-l.y,l.x)), disc = rr<1.?1.:0., lit = side>.80*sqrt(max(0.,1.-over*over))?disc:0.; c += disc*vec3(.012,.015,.024)+lit*vec3(1.15,1.,.74)+vec3(.035,.030,.028)*exp(-rr*.8); }
  if(up<volcano(s.x)){
    float gg = (x-peak.x)/peak.z, h = peak.y*pic.y, zz = clamp(up/h,0.,1.), side = gg/(.10+1.15*(1.-zz)), gu = noise(side*7.+30.,zz*1.6)*.6+noise(side*19.+11.,zz*3.)*.4, snow = ss(-.10,.10,zz-.64+(gu-.5)*.95)*(.50+.50*ss(-.5,.6,side+(gu-.5)*1.5)); vec3 q = sky(.006,g);
    c = mix(mix(mix(c,PEAK0*(1.+(gu-.5)*.22*zz),.90),SNOW,snow*.9),q,.55*exp(-max(0.,up)/(.26*h))*(.5+.5*g)); }
  return vec4(c,0.);
}

void main(){
  vec2 s = rect.xy+(gl_FragCoord.xy+jitter)/res*rect.zw; float x = s.x/pic.x, g = exp(-pow((x-glow.x)/glow.y,2.)), up = lens.w-s.y;
  if(up>-34.*pic.z){ o = heaven(s,x,g,up); return; }
  float d = -up, Y0 = lens.x*lens.y/d, k = (s.x-lens.z)/lens.x, Y = Y0, z = 0., back = .10; vec2 p = vec2(k*Y0,Y0); vec3 c; float here = inPort(p);
  if(here<60.&&paved(p*pic.w,g,d,c,back)){
    vec4 r = air(c,back,p,d,x,g,1.,0.,1e9); vec2 w = p*pic.w; vec3 f = vec3(0.); float near = w.y-apron.y+apron.w*.5;
    if(yards(w)) for(int i=0;i<6;i++){ vec2 q = w-vec2(apron.x+apron.z*(-.42+.17*float(i)),apron.y-apron.w*.42); f += vec3(1.,.60,.27)*.80/pow(1.+dot(q,q)/700.,1.4); }
    o = vec4(r.rgb+f*.55*ss(-24.*apron.z/236.,2.,near)+vec3(1.,.62,.28)*spill(w)*min(r.a,.15),r.a); return; }
  float rim = 0.;
#ifndef ROUGH
  // Trees: walk along the line of sight through everything that is lower than the tallest tree. One step more tells whether the far side of the crown is free: there it catches the light.
  if(Y0<13000.&&here>-60.){ float back = Y0*17./lens.y; const int N = 15; float j = hash(ivec2(gl_FragCoord.xy)+ivec2(jitter*977.)); for(int i=0;i<=N;i++){ if(i==N&&z==0.) break; float y = Y0-back*(1.-(float(i)+j)/float(N)), ray = lens.y-y*d/lens.x; vec2 q = z>0.?p*(1.+7./p.y):vec2(k*y,y); float h = height(q); if(z>0.){ rim = step(h,z*.55); break; } if(h>ray+.2&&h>.8){ Y = y; p = q; z = h; } } }
#endif
  vec2 way = ways(p); float w = way.x-banks(p);
  if(z>0.){ float t = clamp(z/16.,0.,1.); c = mix(WOOD0,WOOD1,.10+.62*t*t*(.6+.8*noise(p/9.))); c += rim*vec3(.085,.036,.050)*t*(.35+.65*g); back = .06; }
  else if(w<0.){
    float e = d/pic.y*.92, fr = .30+.70*pow(1.-d/length(vec2(d,lens.x)),5.), rip = 1.+(noise(p/vec2(55.,5.))-.5)*.10*exp(-p.y/2500.)+(noise(p/vec2(210.,38.))-.5)*.12;
    c = mix(sky(.005+e*.235,.25+.75*g)*(.75+.25*fr)*1.15,mix(WATER0,WATER1,ss(.36,.80,e)),ss(.16,.42,e))*rip*(1.-.30*ss(-5.,0.,w)); back = .02;
  } else {
    Field q = field(p); float fine = exp(-p.y/3800.), wet = (noise(p/90.)-.5)*.20+(noise(p/21.)-.5)*.10*fine;
    vec3 m = CROP[int(q.id*997.)%7], mean = ${v3("#2f3570")};
    // rows of the plough or the drill, a few tracks of the tractor, patches where the ground is wet
    float r = (.07*sin(q.u*6.283/7.5)+.10*ss(.86,.97,fract(q.u/27.)))*fine*(fract(q.id*71.)<.7?1.:0.); c = mix(m,mean,.30+.34*ss(2400.,7600.,p.y))*(.92+.18*fract(q.id*37.))*(1.+r+wet);
    if(q.wood) c = mix(WOOD0,WOOD1,.35); else c = mix(c,WOOD0*1.6,ss(4.6,1.6,q.d)*.34);
    // Some fields stand under water after the rain. They mirror what the river mirrors: the far ones the afterglow, the near ones the blue above.
    float pond = q.wood||q.port||z>0.?0.:step(fract(q.id*413.),tall>.5?.075:.11)*ss(.128,.098,d/pic.y)*ss(2.,10.,q.d+(noise(p/40.)-.5)*9.);
    if(pond>0.){ float e = d/pic.y*.92, fr = .30+.70*pow(1.-d/length(vec2(d,lens.x)),5.); c = mix(c,mix(sky(.005+e*.30,.25+.75*g)*fr*.92,WATER1*.8,ss(.10,.42,e)),pond*.85); }
    if(q.port){
      // one calm field of mown grass, a track along its fence
      float st = sin(p.x*6.283/88.+.6*noise(p/500.)); c = mix(GRASS0,GRASS1,.5+.28*clamp(st*1.6,-1.,1.))*(1.+(noise(p/60.)-.5)*.08+(noise(p/vec2(420.,300.))-.5)*.24+(noise(p/14.)-.5)*.06*fine);
      c = mix(c,TRACK,ss(2.4,1.,abs(here+edge(p)+34.))*.40*ss(.30,.45,noise(p/160.)));
    } else if(z==0.) { float slope = noise(p/vec2(900.,700.))-noise(p/vec2(900.,700.)-vec2(0.,.22)); c *= 1.+slope*vec3(1.1,.75,.6); }
    c = mix(c,ROAD,ss(4.8,3.4,way.y));
  }
  o = air(c,back,p,d,x,g,w<0.?.55:1.,z,w);
  o.rgb += vec3(1.,.62,.28)*spill(p*pic.w)*o.a;
}`;
