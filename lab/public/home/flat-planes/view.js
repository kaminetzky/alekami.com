// From the units of the land and the parts of the aircraft to flat sides with two inks each, and to the shadows they throw.
(() => {
const FLOOR = -4, HAZE = 2600;
const normal = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map(x => x / l); };

// A solid is convex: sides with corners in order, seen from outside, and for every edge the side on its other flank (-1: the ground).
function land(kind, planes) {
  const sides = LAND.facets(planes, FLOOR).map((p, i) => { const [a, b] = planes[i], l = Math.hypot(a, b, 1); return { p, n: [-a / l, -b / l, 1 / l], next: p.map(q => q[3]), top: kind === "hill" ? 0 : Math.max(0, Math.min(1, 1.3 - 2 * Math.hypot(a, b))) }; });
  return { kind, sides };
}
const flank = new Map();                                       // which face of a part lies behind which edge never changes
function part({ points, faces, trim }) {
  let next = flank.get(faces);
  if (!next) { next = faces.map(f => f.map((a, i) => { const b = f[(i + 1) % f.length]; return faces.findIndex(g => g !== f && g.includes(a) && g.includes(b)); })); flank.set(faces, next); }
  return { kind: trim ? "trim" : "plane", sides: faces.map((f, i) => { const p = f.map(k => points[k]); return { p, n: normal(p[0], p[1], p[2]), next: next[i], top: 0 }; }) };
}
const plain = (kind, y0, y1, z) => ({ kind: "plain", far: kind, sides: [{ p: [[-60000, y0, z], [60000, y0, z], [60000, y1, z], [-60000, y1, z]], n: [0, 0, 1], next: [-1, -1, -1, -1], top: 0 }] });
const PLAINS = [plain(0, 1, HAZE, 0), plain(.32, HAZE, 9000, 0), plain(.6, 9000, 60000, 0)];

function colour(solids, I) {
  for (const s of solids) for (const side of s.sides) {
    let [lit, dark] = LIGHT.paint(I, s.kind, side.n, side.top);
    if (s.far) { lit = LIGHT.mix(lit, I.mist, s.far); dark = LIGHT.mix(dark, I.mist, s.far); }
    side.up = side.n[0] * I.sun[0] + side.n[1] * I.sun[1] + side.n[2] * I.sun[2] > 0; side.dark = dark; side.lit = side.up ? lit : dark;
  }
}
// Triangles for the graphics card: place, ink in the sun, ink in the shadow.
function triangles(solids, out) {
  let n = 0;
  for (const s of solids) for (const { p, lit, dark } of s.sides) for (let i = 2; i < p.length; i++) for (const q of [p[0], p[i - 1], p[i]]) {
    out[n++] = q[0]; out[n++] = q[1]; out[n++] = q[2]; out[n++] = lit[0]; out[n++] = lit[1]; out[n++] = lit[2]; out[n++] = dark[0]; out[n++] = dark[1]; out[n++] = dark[2];
  }
  return n;
}
// The room behind a solid that the sun does not reach: a wall along every edge between a side in the light and a side in the dark, away from the sun and into the ground.
// It starts a hand below the edge, because the tops of the strokes of one letter lie in the same plane and must not shade each other.
function shadows(solids, [sx, sy, sz], out) {
  let n = 0;
  const far = q => { const t = Math.min(40000, (q[2] - FLOOR + 1) / sz); return [q[0] - sx * t, q[1] - sy * t, q[2] - sz * t]; };
  for (const s of solids) { if (s.kind === "plain") continue; for (const side of s.sides) { if (!side.up) continue; const p = side.p;
    for (let i = 0; i < p.length; i++) { const k = side.next[i]; if (k >= 0 && s.sides[k].up && s.sides[k].p.length) continue;
      const a = p[i], b = p[(i + 1) % p.length], A = far(a), B = far(b); for (const q of [a, A, b, b, A, B]) { out[n++] = q[0]; out[n++] = q[1]; out[n++] = q === a || q === b ? q[2] - .03 : q[2]; } } } }
  return n;
}
globalThis.VIEW = { land, part, colour, triangles, shadows, PLAINS };
})();
