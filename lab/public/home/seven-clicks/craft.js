// Solid things as small meshes: an airliner, the terminal, two open hangars, the tower. Ten numbers a corner: place, normal, colour, and
// how much it shines by itself. Metres, x to the right, y ahead, z up.
import { hex } from "./land.js";

const paint = (c, k = 1) => (typeof c === "string" ? hex(c) : c).map(v => v * k);
function sheet() {
  const v = [], put = (p, n, c, e) => v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], e);
  const cross = (a, b, c) => { const u = [0, 1, 2].map(i => b[i] - a[i]), w = [0, 1, 2].map(i => c[i] - a[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l); };
  return {
    v,
    // a flat patch with any number of corners. n: which way it looks, if the corners do not tell
    flat(p, c, e = 0, n) { const m = n || cross(p[0], p[1], p[2]); for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) put(q, m, c, e); },
    // rings of [y, radius, height of the middle]
    tube(rings, x, c, z = 0, sides = 18) {
      const at = (i, j) => { const [y, r, h] = rings[i], a = j / sides * 6.28319, before = rings[Math.max(0, i - 1)], after = rings[Math.min(rings.length - 1, i + 1)], slope = -(after[1] - before[1]) / ((after[0] - before[0]) || 1), l = Math.hypot(1, slope); return [[x + Math.cos(a) * r, y, z + h + Math.sin(a) * r], [Math.cos(a) / l, slope / l, Math.sin(a) / l]]; };
      for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1)]; for (const [p, n] of q) put(p, n, c, 0); }
    },
    box(x, y, z, a, b, h, roof, wall) {
      this.flat([[x - a, y - b, z + h], [x + a, y - b, z + h], [x + a, y + b, z + h], [x - a, y + b, z + h]], roof, 0, [0, 0, 1]);
      this.flat([[x - a, y - b, z], [x + a, y - b, z], [x + a, y - b, z + h], [x - a, y - b, z + h]], wall, 0, [0, -1, 0]);
      for (const m of [-1, 1]) this.flat([[x + m * a, y - b, z], [x + m * a, y + b, z], [x + m * a, y + b, z + h], [x + m * a, y - b, z + h]], wall, 0, [m, 0, 0]);
    },
  };
}

// A twin jet of 36 m with its flaps down, the middle of the wing at the origin.
export function airliner() {
  const s = sheet(), skin = paint("#c2bede"), wing = paint("#a4a1cf"), dark = paint("#24234a"), flap = paint("#605e96");
  s.tube([[-19.9, .1, 1.45], [-19.2, .38, 1.35], [-17, .85, 1], [-14, 1.42, .55], [-11, 1.84, .15], [-8, 1.98, 0], [9.5, 1.98, 0], [12.6, 1.92, -.02], [14.8, 1.62, -.12], [16.2, 1.16, -.25], [17.1, .62, -.35], [17.6, .06, -.42]], 0, skin);
  for (const m of [-1, 1]) {
    const P = (x, y, z) => [x * m, y, z], face = (p, c, up = 1) => s.flat(p, c, 0, [0, 0, up]);
    // the wing: thick at the root, swept back, bent up towards the tip
    const lead = [P(1.4, 5.6, -1), P(6.2, 2.5, -.55), P(17.1, -3.7, .5)], back = [P(1.4, -2.7, -1), P(6.2, -2.7, -.55), P(17.1, -5.3, .5)];
    for (let i = 0; i < 2; i++) { const t = [.42, .3, .12], up = (p, k) => [p[0], p[1], p[2] + t[k]], a = lead[i], b = lead[i + 1], c = back[i + 1], d = back[i];
      face([up(d, i), up(c, i + 1), up(b, i + 1), up(a, i)], wing); s.flat([a, b, up(b, i + 1), up(a, i)], wing, 0, [.46 * m, .8, .38]); s.flat([d, c, up(c, i + 1), up(d, i)], dark, 0, [0, -1, 0]); }
    face([P(2.1, -2.7, -.95), P(6, -2.7, -.5), P(6, -4.1, -1.15), P(2.1, -4.3, -1.6)], flap); face([P(6.6, -2.8, -.45), P(12.8, -4.25, .1), P(12.8, -5.4, -.4), P(6.6, -4.2, -1.05)], flap);
    s.flat([P(17.1, -3.9, .5), P(17.1, -5.3, .5), P(17.7, -6.1, 2.8), P(17.7, -5.3, 2.8)], skin, 0, [-m, 0, .25]);
    s.tube([[.2, .72, 0], [1.4, 1.08, 0], [4.6, 1.16, 0], [5.7, 1.0, 0]], 5.75 * m, dark, -1.95, 12);
    face([P(.5, -13.6, 1.35), P(6.2, -17.4, 1.75), P(6.2, -18.9, 1.75), P(.5, -17.6, 1.35)], wing);
    s.flat([P(.16, -11.4, 1.7), P(.16, -18.6, 1.6), P(.12, -19.7, 7.9), P(.12, -17.5, 7.9)], skin, 0, [m, 0, 0]);
  }
  s.flat([[-.16, -18.6, 1.6], [.16, -18.6, 1.6], [.12, -19.7, 7.9], [-.12, -19.7, 7.9]], dark, 0, [0, -1, 0]); s.flat([[-.16, -11.4, 1.7], [.16, -11.4, 1.7], [.12, -17.5, 7.9], [-.12, -17.5, 7.9]], skin, 0, [0, .7, .7]);
  return new Float32Array(s.v);
}

// The buildings on the near side of the apron, seen from behind: their windows, their roofs, the light that falls out of the hangars.
export function terminal({ x, y, w, d, k }) {
  const s = sheet(), roof = paint("#3f4073"), wall = paint("#24244c"), lamp = [1, .56, .235], edge = y - d / 2;
  const glass = (x0, x1, y, z0, z1, n, c, e) => { const l = (x1 - x0) / n; for (let i = 0; i < n; i++) s.flat([[x0 + l * (i + .07), y - 1, z0], [x0 + l * (i + .93), y - 1, z0], [x0 + l * (i + .93), y - 1, z1], [x0 + l * (i + .07), y - 1, z1]], c, e, [0, -1, 0]); };
  const hall = x + w * .16; s.box(hall, edge - 9 * k, 0, w * .33, 9 * k, 9.5 * k, roof, wall); s.box(hall, edge - 7 * k, 9.5 * k, w * .11, 6 * k, 4 * k, roof, wall); glass(hall - w * .31, hall + w * .31, edge - 18 * k, 2.2 * k, 6.6 * k, 16, lamp, .95); glass(hall - w * .1, hall + w * .1, edge - 13 * k, 10.4 * k, 12.6 * k, 5, lamp, .7);
  for (const m of [-.31, -.435]) { const q = x + w * m, h = 13 * k, b = 13 * k, a = w * .052, y0 = edge - 8 * k;
    s.box(q, y0, 0, a, b, h, roof, wall); const door = (z0, z1, c, m = 0, w = .84) => s.flat([[q + a * (m - w), y0 - b - 1, z0], [q + a * (m + w), y0 - b - 1, z0], [q + a * (m + w), y0 - b - 1, z1], [q + a * (m - w), y0 - b - 1, z1]], c, 1, [0, -1, 0]);
    for (let i = 0; i < 5; i++) door(h * .16 * i, h * .16 * (i + 1), [.50 + .12 * i, .22 + .075 * i, .055 + .03 * i]); s.flat([[q - a * .5, y0 - b - 2, h * .10], [q + a * .5, y0 - b - 2, h * .10], [q + a * .1, y0 - b - 2, h * .27], [q - a * .1, y0 - b - 2, h * .27]], [.10, .05, .04], 1, [0, -1, 0]); }
  // the tower, with light behind its panes
  const tx = x - w * .225, ty = edge - 4 * k, u = 34 * k, r = 2.7 * k, cab = 5 * k, pane = [1, .70, .38];
  const cone = (r0, z0, r1, z1, c, e, n = 8) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.28319, b = (i + 1.5) / n * 6.28319, m = (a + b) / 2; s.flat([[tx + Math.cos(a) * r0, ty + Math.sin(a) * r0, z0], [tx + Math.cos(b) * r0, ty + Math.sin(b) * r0, z0], [tx + Math.cos(b) * r1, ty + Math.sin(b) * r1, z1], [tx + Math.cos(a) * r1, ty + Math.sin(a) * r1, z1]], c, e, [Math.cos(m), Math.sin(m), .1]); } };
  cone(r * 1.2, 0, r, u, paint("#57558c"), 0); cone(r, u, cab * .82, u + 1.6 * k, paint("#3d3b6c"), 0); cone(cab * .82, u + 1.6 * k, cab, u + 5.4 * k, pane, .8); cone(cab * 1.16, u + 5.4 * k, cab * .7, u + 7.4 * k, paint("#4a497c"), 0); s.flat([0, 1, 2, 3, 4, 5, 6, 7].map(i => [tx + Math.cos((i + .5) / 8 * 6.28319) * cab * .7, ty + Math.sin((i + .5) / 8 * 6.28319) * cab * .7, u + 7.4 * k]), paint("#4a497c"), 0, [0, 0, 1]);
  return { mesh: new Float32Array(s.v), beacon: [tx, ty, u + 9.5 * k], parked: [.02, .18, .34].map((m, i) => ({ x: x + w * m, y: edge + 32 * k, z: 3.2 * k, turn: Math.PI + [.05, -.03, .07][i], size: .92 * k })) };
}

// Everything is drawn into a small picture of its own, four times finer than the window, and laid over the land afterwards.
export const SOLID = [`layout(location=0) in vec3 a; layout(location=1) in vec3 b; layout(location=2) in vec4 c; uniform vec4 cam, eye, crop, model; uniform vec3 turn; out vec3 n, to; out vec4 col;
void main(){
  float ct = cos(turn.x), st = sin(turn.x), cp = cos(turn.y), sp = sin(turn.y), cb = cos(turn.z), sb = sin(turn.z); mat3 m = mat3(ct,st,0.,-st,ct,0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cp,sp,0.,-sp,cp)*mat3(cb,0.,-sb,0.,1.,0.,sb,0.,cb);
  vec3 p = model.xyz+m*a*model.w; n = m*b; to = vec3(eye.xy,cam.y)-p; col = c; vec2 q = p.xy-eye.xy; float v = q.x*eye.z+q.y*eye.w, u = q.x*eye.w-q.y*eye.z;
  gl_Position = vec4(((cam.z+cam.x*u/v-crop.x)/crop.z*2.-1.)*v,((cam.w+cam.x*(cam.y-p.z)/v-crop.y)/crop.w*2.-1.)*v,1.004*v-401.,v); }`, `
in vec3 n, to; in vec4 col; uniform vec4 haze; uniform float fill; out vec4 o;
void main(){
  // The sky of the evening: violet overhead, orange low ahead, dark ground below. What stands at a low angle mirrors the last light.
  vec3 v = normalize(to), m = normalize(n); if(dot(m,v)<0.) m = -m; float up = m.z*.5+.5, f = pow(1.-max(0.,dot(m,v)),4.); vec3 r = reflect(-v,m);
  vec3 low = vec3(1.,.36,.16)*smoothstep(-.02,.30,r.y), sky = mix(low,vec3(.055,.065,.21),smoothstep(-.02,.42,r.z)); sky = mix(vec3(.020,.018,.060),sky,smoothstep(-.10,.02,r.z));
  vec3 c = col.rgb*(mix(vec3(.10,.075,.17),vec3(.52,.56,.86),up)+vec3(1.1,.42,.24)*max(0.,m.y)*(.35+.65*(1.-abs(m.z)))+fill*vec3(1.1,.72,.40)*max(0.,m.z+.35))+sky*(.02+.55*f);
  c = mix(c,col.rgb,step(.01,col.a)*1.)*(col.a>.01?col.a:1.); c = mix(c,haze.rgb,haze.a); o = vec4(sqrt(clamp(c,0.,1.)),1.); }`];
