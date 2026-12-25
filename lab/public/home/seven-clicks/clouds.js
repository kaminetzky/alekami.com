// Low mist between the viewer and the ground, on the near side of the airport: thin sheets that let the fields through. One tile of
// it is made once, after that it costs three looks into it.

// Red: how thick it is. Green: how much of the last glow it catches, which comes in low from behind the airport. It fits to itself on all sides.
export const TILE = `
in vec2 uv; out vec4 o;
float hash(ivec2 p){ uint h = uint(p.x)*374761393u + uint(p.y)*668265263u; h = (h^h>>13)*1274126177u; return float(h^h>>16)/4294967296.; }
ivec2 wrap(ivec2 p, int q){ return (p+8*q)%q; }
float lean(ivec2 i, ivec2 d, int q, int s, vec2 f){ float a = 6.2832*hash(wrap(i+d,q)+ivec2(s,0)); return dot(vec2(cos(a),sin(a)),f-vec2(d)); }
float noise(vec2 p, int q, int s){ ivec2 i = ivec2(floor(p)), x = ivec2(1,0), y = x.yx; vec2 f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.);
  return .72*mix(mix(lean(i,x.yy,q,s,f),lean(i,x,q,s,f),u.x),mix(lean(i,y,q,s,f),lean(i,x+y,q,s,f),u.x),u.y); }
float swell(vec2 p, int n, int q, int s, float fall){ float a = 0., k = .5; for(int i=0;i<n;i++){ a += k*noise(p,q,s+i*57); p *= 2.; q *= 2; k *= fall; } return a; }
float thick(vec2 p){ p += .10*vec2(swell(p*4.,3,4,300,.5),swell(p*4.,3,4,700,.5)); return .5+1.15*swell(p*5.,6,5,11,.47); }
void main(){ float h = thick(uv), l = thick(uv+vec2(.004,.013)); o = vec4(h,clamp(.40+(h-l)*7.,0.,1.),0.,1.); }`;

// eye and bend as for the land. home: where we stand when nobody looks round. deck: how far down to the ground the mist lies, now and
// from home, size of the tile, seconds. edge: half the width of the name, its lower end, how far below that the mist begins and is thickest.
export const MIST = `
uniform vec4 tilt, eye, deck, edge; uniform vec3 bend; uniform vec2 home; uniform float shine, flash; uniform sampler2D tex; out vec4 o;
void main(){
  vec2 q = (gl_FragCoord.xy-eye.xy)/eye.z; float t = deck.x*bend.x*tilt.x/(tilt.x-q.y*tilt.y); if(t<0.) discard;
  vec2 v = vec2(t*q.x,t*(tilt.y+q.y*tilt.x)-bend.x*tilt.y), p = vec2(tilt.w*v.x-tilt.z*v.y,tilt.w*v.y+tilt.z*v.x), g = home+(p-home)/deck.y;
  float near = length(max(vec2(abs(g.x)-edge.x,edge.y-g.y),0.)*vec2(.4,1.)), room = smoothstep(edge.z,edge.w,near)*smoothstep(edge.y+900.,edge.y-300.,g.y); if(room<=0.) discard;
  // it drifts with the wind, the way an airplane that lands towards us wants it. Long sheets, and a finer layer that frays them
  vec2 s = (p-vec2(1.4,5.2)*deck.w)/deck.z*vec2(.62,1.); vec2 a = texture(tex,s,1.).rg, b = texture(tex,s*2.7+vec2(.37,.11),1.).rg; float big = texture(tex,s*.37+vec2(.4,.2)).r;
  float h = a.r*.74+b.r*.17+big*.62-.765, body = smoothstep(.10-.20*room,.42-.10*room,h+.10), light = a.g*.72+b.g*.28;
  vec3 c = vec3(.0072,.0104,.0218)+vec3(.098,.036,.036)*light*light*(.3+.7*body);
  c += (vec3(.026,.0185,.0115)*shine+vec3(.034,.037,.042)*flash)*exp(-near/(edge.z*1.6));
  o = vec4(c,body*.78*smoothstep(0.,.35,room));
}`;
