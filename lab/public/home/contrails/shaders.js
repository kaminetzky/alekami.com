// What the graphics chip does. Everything in the air is painted into one layer in linear light, then sky, air and land become one picture.

const HEAD = "#version 300 es\nprecision highp float;\nprecision highp int;\n";
const VERTEX = HEAD + `
uniform vec2 uRes;
vec2 corner(){ return vec2(gl_VertexID & 1, gl_VertexID >> 1); }
vec4 place(vec2 p){ return vec4(p / uRes * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }
`;

// A trail in real metres and seconds. Two streams, one from each engine, are caught by the two wing tip vortices, spread with the
// square root of their age, and are pulled into loops by the instability that Crow described in 1970: waves 8.6 times as long as
// the two vortices are apart.
export const TRAIL = [VERTEX + `
layout(location=0) in vec4 aEnds;          // both ends in the picture
layout(location=1) in vec4 aSize;          // pixels per metre at both ends, length in metres, how wide the pair looks from here
layout(location=2) in vec4 aAge;           // age at both ends, ages between which nothing is drawn
layout(location=3) in vec4 aKind;          // seed, strength, life, wave length
layout(location=4) in vec4 aGone;          // so many seconds ago somebody flew through both ends and drew the same stroke again
uniform vec2 uWide;                        // pixels per metre at the name, and how much wider than in the world the trails are
out vec2 vAt, vP; flat out vec4 fSize, fAge, fKind; flat out vec2 fN, fGone;
void main(){
  vec2 c = corner(), d = aEnds.zw - aEnds.xy; float L = max(length(d), .01); vec2 u = d / L; fN = vec2(-u.y, u.x);
  float s = max(aSize.x, aSize.y), wide = aKind.z < 0. ? 3. : max(s, sqrt(s * uWide.x)) * uWide.y * (80. + 8. * sqrt(6. + 7. * max(max(aAge.x, aAge.y), 0.))) + 2., e = aKind.z < 50. ? 1. : 150. * s + 2.;
  float x = mix(-e, L + e, c.x), y = mix(-wide, wide, c.y);
  vP = aEnds.xy + u * x + fN * y; vAt = vec2(x / L, y); fSize = aSize; fAge = aAge; fKind = aKind; fGone = aGone.xy; gl_Position = place(vP);
}`, HEAD + `
in vec2 vAt, vP; flat in vec4 fSize, fAge, fKind; flat in vec2 fN, fGone; out vec4 o;
uniform sampler2D uNoise; uniform vec2 uSun, uSpan, uWide; uniform float uPx; uniform vec3 uGold, uRose, uShade;
float g(float x, float s){ x /= s; return exp(-.5 * x * x); }
// How much ice is at m, which is metres along and across. age in seconds, old from 0 to 1, aa is half a pixel in metres. sun says how
// much of the light comes from across, and lee becomes 0 on the side where it comes from and 1 on the other one.
float lee;
float ice(vec2 m, float age, float old, float aa, float sun){
  float seed = fKind.x, pair = fSize.w; lee = 0.;
  if (fKind.z < 50.) { float s = sqrt(9. + aa * aa); return 2.7 / s * (g(m.y - 9.7 * pair, s) + g(m.y + 9.7 * pair, s)); }     // dry air: two thin lines
  vec4 n = texture(uNoise, vec2(m.x / 3400., seed));                                                                       // the wind bends it
  m += ((n.rg - .5) * vec2(100., 42.) + (texture(uNoise, m / 2300. + seed * 3.1).rg - .5) * vec2(12., 36.)) * old;
  float grown = smoothstep(.5, 14., age);
  vec4 t = texture(uNoise, m / vec2(1700., 900.) + seed * 2.3 + age * .0006), k = texture(uNoise, m / vec2(640., 480.) - seed * 4.1 - age * .0009);     // the wake is turbulent
  m.y += ((t.b - .5) * 34. + (k.b - .5) * 10.) * grown;
  float s = sqrt(5. + mix(2., 7., grown) * age), sa = sqrt(s * s + aa * aa);
  float crow = 1. / (1. + exp((62. + 20. * (n.g - .5) - age) / 9.));                                                       // loops
  float z = abs(fract(m.x / fKind.w + seed * 7.) * 2. - 1.), wave = cos(3.1416 * z);
  float b = mix(9.8, 17., 1. - exp(-age / 6.)) * pair, h = b * (1. + .8 * crow * wave);                                    // from the engines to the vortices
  float w = sqrt(b * b + s * s * 1.5 + aa * aa);
  float d = (g(m.y - h, sa) + g(m.y + h, sa)) * s / sa * mix(1.35, .55, grown) + g(m.y, w) * mix(.3, .75, grown);
  // Billows take ice away, but never with a hard edge: that would be torn paper. Away from the light it thins out until the sky shows through.
  float lump = t.a * .45 + k.a * .42 + texture(uNoise, m / vec2(330., 300.) + seed * 6.7 + age * .0012).a * .13; lee = smoothstep(-1.2, 1.2, -m.y * sun / w);
  float q = d - .36 * grown * max(.1, 1.45 - 2. * lump), soft = mix(.2, .5, lee) * grown;
  d = mix(max(0., q), .5 * (q + sqrt(q * q + soft * soft)), smoothstep(0., .5, d)) * mix(1., (.5 + lump) * mix(1.9, .46, lee), grown);
  return d + .05 * grown * g(m.y, w * 1.9);
}
void main(){
  if (fKind.z < 0.) {                                       // the line under a finger
    float a = fKind.y * smoothstep(.55 + .5 / uPx, .55 - .5 / uPx, abs(vAt.y)) * step(0., vAt.x) * step(vAt.x, 1.); o = vec4(uGold, 1.) * a; return;
  }
  float t = clamp(vAt.x, -.8, 1.8), r = fSize.y / fSize.x, u = t * r / (t * r + 1. - t), age = mix(fAge.x, fAge.y, u);     // u is t in the world
  if (age <= 0.) discard;
  // Near ones are wider and far ones thinner, but only half as much as they would be, so that the strokes of one letter belong together.
  float s = sqrt(mix(fSize.x, fSize.y, t) * uWide.x) * uWide.y, aa = .42 / (s * uPx), old = smoothstep(6., 108., age); vec2 m = vec2(u * fSize.z, vAt.y / s);
  // It begins about a wing span behind the engines, and it lasts only where the air is moist enough.
  float on = smoothstep(.2, .62, age) * exp(-age / fKind.z) * fKind.y * (1. - smoothstep(fAge.z - .12, fAge.z + .12, age) * smoothstep(fAge.w + .12, fAge.w - .12, age));
  if (fKind.z > 50.) {                                      // both ends of a stroke fray
    vec4 e = texture(uNoise, m / 500. + fKind.x); float z = 40. + 20. * old;
    on *= smoothstep(-z, z + 8., m.x + (e.r - .5) * 50.) * smoothstep(-z, z + 8., fSize.z - m.x + (e.g - .5) * 50.);
    on *= 1. - smoothstep(.02, .65, mix(fGone.x, fGone.y, u));
  } else on = fKind.y * smoothstep(.14, .22, age) * exp(-(age - .2) / fKind.z);     // where it is dry the ice is gone after some wing spans
  if (on < .002) discard;
  vec2 l = normalize(uSun - vP), q = (vP - uSun) / uSpan; float sun = dot(fN, l), a = 1. - exp(-1.5 * on * ice(m, age, old, aa, sun)), far = lee;
  // The light comes from below the horizon. What lies between here and there takes some of it away: at first the other stream, later the
  // whole width of the cloud, softly, and its billows a little more.
  float w = 9. + 1.6 * sqrt(6. + 4.2 * age), grown = smoothstep(1., 14., age), dark = ice(m + vec2(l.x * fN.y - l.y * fN.x, sun) * w, age, old, aa + 10. * grown, sun);
  dark = mix(dark * mix(.25, 1.15, smoothstep(0., 24., age)), 1.05 * far + .55 * max(0., dark - .35), grown);
  o = vec4(mix(uShade, mix(uRose, uGold, exp(-dot(q, q))), exp(-dark)), 1.) * a;
}`];

// A twin engined airliner from below, flat, in metres. Sampled 16 times per pixel, because its wings are thinner than one.
export const CRAFT = [VERTEX + `
layout(location=0) in vec4 aAt;            // place in the picture, one metre forward
layout(location=1) in vec4 aWing;          // one metre to the right, strength
out vec2 vM; flat out vec4 fJ; flat out float fOn;
void main(){
  vM = (corner() * 2. - 1.) * 46.; fOn = aWing.z;
  mat2 J = inverse(mat2(aWing.xy, aAt.zw)); fJ = vec4(J[0], J[1]);     // metres per pixel, for the shading
  gl_Position = place(aAt.xy + aWing.xy * vM.x + aAt.zw * vM.y);
}`, HEAD + `
in vec2 vM; flat in vec4 fJ; flat in float fOn; uniform float uPx; uniform vec3 uGold; out vec4 o;
float slab(vec2 p, vec4 a, vec4 b){                         // between a leading edge a and a trailing edge b: x0, y0, x1, y1
  float f = (p.x - a.x) / (a.z - a.x);
  return step(0., f) * step(f, 1.) * step(p.y, mix(a.y, a.w, f)) * step(mix(b.y, b.w, f), p.y);
}
float rod(vec2 p, float y0, float y1, float r){ return step(length(vec2(p.x, p.y - clamp(p.y, y0, y1))), r); }
vec2 body(vec2 p){                                          // is it there, and how much light is on it: the round hull gets more than the wings
  p.x = abs(p.x); float hull = max(rod(p, -29., 28., 3.5), rod(p - vec2(9.7, 0.), 4., 10., 2.4));
  float wing = max(slab(p, vec4(0., 13., 31., -9.), vec4(0., -5., 31., -13.)), slab(p, vec4(0., -23., 11., -30.), vec4(0., -30., 11., -34.)));
  return vec2(max(hull, wing), max(hull, .72 * wing));
}
void main(){
  vec2 s = vec2(0.); for (int i = 0; i < 16; i++) s += body(vM + mat2(fJ.xy, fJ.zw) * ((vec2(i & 3, i >> 2) - 1.5) * .25 / uPx));
  s *= min(1.3 / 16., 1. / max(s.x, 1.)); o = vec4(mix(uGold, vec3(1.), .4) * s.y, s.x) * fOn;      // small ones a little stronger
}`];

// Round points of light: stars, the planet, the Sun caught by an aircraft.
export const SPARK = [VERTEX + `
layout(location=0) in vec4 aAt;            // place, radius, strength
layout(location=1) in vec4 aHow;           // colour, how wide the glow is
out vec2 vC; flat out vec4 fHow; flat out float fOn;
void main(){ vC = (corner() * 2. - 1.) * aHow.w; fHow = aHow; fOn = aAt.w; gl_Position = place(aAt.xy + vC * aAt.z); }`, HEAD + `
in vec2 vC; flat in vec4 fHow; flat in float fOn; out vec4 o;
void main(){ float r = dot(vC, vC), e = max(0., 1. - r / (fHow.w * fHow.w)); o = vec4(fHow.rgb * fOn * (exp(-r * 1.4) + .05 * e * e / (1. + r)), 0.); }`];

// The windsock: a pole and a tube of cloth that hangs as far as the wind lets it.
export const SOCK = [VERTEX + `
uniform vec4 uBox; out vec2 vP;
void main(){ vP = mix(uBox.xy, uBox.zw, corner()); gl_Position = place(vP); }`, HEAD + `
in vec2 vP; out vec4 o; uniform vec4 uPole; uniform vec2 uCloth[9]; uniform float uPx;
void main(){
  float e = .5 / uPx, pole = max(abs(vP.x - uPole.x) - max(uPole.w * .045, .32), max(uPole.y - vP.y, vP.y - uPole.z)), d = 1e3, at = 0., side = 0.;
  for (int i = 0; i < 8; i++){
    vec2 a = uCloth[i], b = uCloth[i + 1] - a, q = vP - a;
    float h = clamp(dot(q, b) / dot(b, b), 0., 1.), w = (float(i) + h) / 8., r = uPole.w * mix(.31, .17, w), c = length(q - b * h) - r;
    if (c < d) { d = c; at = w; side = (b.x * q.y - b.y * q.x) / length(b) / r; }
  }
  d = max(d, dot(uCloth[0] - vP, normalize(uCloth[1] - uCloth[0])));                                                       // the mouth is cut straight
  float k = smoothstep(e, -e, d), l = smoothstep(e, -e, pole);
  vec3 orange = mix(vec3(.86, .45, .25), vec3(.47, .20, .18), smoothstep(-.8, .9, -side)) * (1. - .22 * at);
  o = vec4(vec3(.075, .085, .14) * l * (1. - k) + orange * k, l + k - l * k);
}`];

// The sky with thin cirrus. It changes so slowly that it is painted only now and then, small and into a texture of its own, as the
// root of the light, because ten bits are too few for the light itself.
const ALL = HEAD + `void main(){ gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0., 1.); }`;
const DITHER = `float noise(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))) + fract(52.9829189 * fract(dot(p.yx + 17.3, vec2(.06711056, .00583715)))) - 1.; }`;
export const SKY = [ALL, HEAD + `
uniform sampler2D uRamp, uNoise; uniform vec2 uRes, uMid, uAz, uSize; uniform vec3 uCam; out vec4 o; ${DITHER}
vec3 sky(vec3 d){                                           // the table holds height across, toward the Sun or away from it down
  float e = asin(clamp(d.y, 0., 1.)), w = exp(-(1. - dot(normalize(d.xz + 1e-5), uAz)) * 2.6);
  return texture(uRamp, vec2(sqrt(e / 1.5708) * (255. / 256.) + .5 / 256., .25 + .5 * w)).rgb;
}
// Far away and combed out along the wind, so that all of it runs together toward the glow.
vec3 cirrus(vec3 c, vec3 d){
  vec2 f = normalize(uAz + vec2(-.10, 0.)), g = d.xz / (d.y + .015), p = vec2(dot(g, f), g.x * f.y - g.y * f.x);
  float n = texture(uNoise, p * vec2(.018, .085) + .37).b, m = texture(uNoise, p * vec2(.05, .55) + n * .06).a;
  float a = smoothstep(.40, .80, n * .62 + m * .38) * smoothstep(.0, .06, d.y) * smoothstep(.42, .10, d.y);
  return mix(c, vec3(1.04, .62, .44) * (.50 + .5 * dot(c, vec3(.3, .5, .2))), a * .55);
}
void main(){
  vec2 p = gl_FragCoord.xy / uSize; p = vec2(p.x, 1. - p.y) * uRes; vec2 q = (p - uMid) / uCam.x;
  vec3 d = normalize(vec3(q.x, -q.y * uCam.y + uCam.z, uCam.y + q.y * uCam.z));
  o = vec4(sqrt(cirrus(sky(d), d) / 1.2) + noise(gl_FragCoord.xy) / 1023., 1.);
}`];

// The whole picture: sky, the air layer, land, and the way from linear light to the screen.
export const FULL = [ALL, HEAD + `
uniform sampler2D uAir, uSky, uNoise, uLand; uniform vec2 uRes, uSize; uniform vec4 uGround; uniform vec3 uGlow; out vec4 o; ${DITHER}
void main(){
  vec2 p = gl_FragCoord.xy / uSize; vec3 c = texture(uSky, p).rgb; c *= c * 1.2; p = vec2(p.x, 1. - p.y) * uRes;
  vec4 air = texelFetch(uAir, ivec2(gl_FragCoord.xy), 0); c = c * (1. - air.a) + air.rgb;
  // The land is not a ruler: it rises and falls by a few pixels. uGround: where the trees begin, how high they are, the horizon, one unit.
  float u = uGround.w, x = p.x / uRes.x, down = p.y - uGround.z + u * (1.7 * sin(x * 4.3 + .4) + .8 * sin(x * 11. + 2.)), y = 1. + (down - 1.) / uGround.y;
  if (y > 0.) {
    float soil = clamp(down * uSize.x / uRes.x + .5, 0., 1.); vec2 land = mix(texture(uLand, vec2(x, min(y, 1.))).rg, vec2(1.), soil);     // no stairs on the slope
    float glow = exp(-pow((p.x - uGlow.x) / uGlow.y, 2.)), d = max(down, 0.) / u;
    // the far trees in the haze, then the near ones and the field: dark, with the last light of the sky grazing the grass
    float grass = texture(uNoise, vec2(p.x / u / 700., d * .031)).b * .7 + texture(uNoise, vec2(p.x / u / 90., d * .13)).a * .5;
    vec3 field = mix(vec3(.0072, .0094, .019), vec3(.0030, .0046, .0110), clamp(d / 90., 0., 1.));
    field += soil * grass * (vec3(.036, .021, .021) * exp(-d / 9.) + glow * vec3(.150, .058, .030) * (exp(-d / 13.) + .25 * exp(-d / 40.))) * uGlow.z;
    c = mix(mix(c, mix(c, vec3(.040, .036, .058), .62), land.g), field, land.r);
    // a breath of mist on the field, which takes the feet of the trees away
    float mist = exp(-pow((down + 1.5 * u) / (5.5 * u), 2.)) * (.10 + .30 * glow) * (.4 + 1.1 * texture(uNoise, vec2(p.x / u / 1100., .37)).b);
    c = mix(c, mix(vec3(.24, .13, .13), vec3(.80, .36, .17), glow) * uGlow.z, mist);
  }
  c = mix(c, .8 + .2 * (1. - exp(-(c - .8) * 5.)), step(.8, c));                                                           // a soft shoulder
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c));
  o = vec4(c + noise(gl_FragCoord.xy) / 255., 1.);                                                                        // noise against bands
}`];
