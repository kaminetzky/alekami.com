// From the units of the land to flat sides, to triangles for the graphics card, and to the walls of the shadows that one letter throws on the cliffs of the next.
(() => {
const { sun, FLOOR } = LAND;
// A plane of the desert may have hollow corners: cut it into triangles, one ear after the other.
function ears(p) {
  const out = [], turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); p = p.map(([x, y]) => [x, y, 0]);
  for (let i = 0, n = 0; p.length > 2 && n < 200; n++) { const l = p.length, a = p[i % l], b = p[(i + 1) % l], c = p[(i + 2) % l]; if (turn(a, b, c) > 0 && !p.some(q => q !== a && q !== b && q !== c && turn(a, b, q) >= 0 && turn(b, c, q) >= 0 && turn(c, a, q) >= 0)) { out.push([a, b, c]); p.splice((i + 1) % l, 1); } else i++; }
  return out;
}
// A lit cliff that we see almost from its edge would be a loose thread of red: under four pixels it stays in the shade. On a large screen every such limit grows with the letters.
const fine = cam => Math.max(1, cam.f / 1200);
function broad({ p, n, next }, cam) {
  const i = next.indexOf(0); if (i < 0) return 0; const a = p[i], b = p[(i + 1) % p.length], out = a[2] * n[2] / (n[0] ** 2 + n[1] ** 2), A = cam.see(a), B = cam.see(b), C = cam.see([a[0] + n[0] * out, a[1] + n[1] * out, 0]);
  return LIGHT.smooth((Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) / Math.hypot(B[0] - A[0], B[1] - A[1]) / fine(cam) - 4) / 3);
}
// A solid is convex: sides with corners in order, seen from outside, and for every edge the side on its other flank (-1: the ground).
function solid(unit, planes = unit.planes, cam = null) {
  if (unit.kind === "land") return { kind: "land", sides: ears(unit.outline).map(p => ({ p, n: [0, 0, 1], next: [-1, -1, -1], q: [0, unit.tone, 0] })) };
  const sides = LAND.facets(planes).map((p, i) => { const [a, b] = planes[i], s = Math.hypot(a, b), l = Math.hypot(s, 1), n = [-a / l, -b / l, 1 / l];
    return { p, n, next: p.map(q => q[3]), q: i ? LIGHT.side(1, unit.tone, n, s, sun) : [unit.kind === "name" ? 2 : 3, unit.tone, 1] }; });
  if (cam) for (const side of sides) if (side.q[2] > 0 && side.q[0] === 1) side.seen = broad(side, cam);
  return { kind: unit.kind, letter: unit.letter, sides };
}
// Where the letters leave only a crumb of sun on a cliff, short in pixels or less than two fifths of its edge, it is taken away. The shade on the upper edge of every cliff in the sun: each stroke covers a stretch of it, seen from the sun.
function sweep(solids, cam) {
  const tops = solids.filter(s => s.kind === "name" && s.sides[0].p.length > 2), [X, Y] = LAND.TO;
  for (const s of tops) for (const side of s.sides) { if (side.q[0] !== 1 || !side.seen) continue;
    const i = side.next.indexOf(0), a = side.p[i], b = side.p[(i + 1) % side.p.length], x = b[0] - a[0], y = b[1] - a[1], d = x * Y - y * X, dark = [];
    for (const o of tops) { if (o === s) continue; const v = o.sides[0].p.map(q => { const u = q[0] - a[0], w = q[1] - a[1]; return [(u * Y - w * X) / d, (x * w - y * u) / d]; }); let lo = 9, hi = -9;      // along the edge, and towards the sun
      v.forEach((p, k) => { const q = v[(k + 1) % v.length]; if (p[1] >= 0) { lo = Math.min(lo, p[0]); hi = Math.max(hi, p[0]); } if (p[1] >= 0 !== q[1] >= 0) { const m = p[0] + (q[0] - p[0]) * p[1] / (p[1] - q[1]); lo = Math.min(lo, m); hi = Math.max(hi, m); } });
      if (hi > 0 && lo < 1) dark.push([lo, hi]); }
    if (!dark.length) continue; dark.sort((p, q) => p[0] - q[0]); const A = cam.see(a), B = cam.see(b), long = Math.hypot(B[0] - A[0], B[1] - A[1]), runs = []; let from = 0; for (const [lo, hi] of [...dark, [1, 1]]) { if ((lo - from) * long > 14 * fine(cam) && lo - from > .4) runs.push([from, lo]); from = Math.max(from, hi); }
    const m = 4 / Math.hypot(x, y), l = x * x + y * y, at = q => ((q[0] - a[0]) * x + (q[1] - a[1]) * y) / l, trim = (p, f) => p.flatMap((q, k) => { const r = p[(k + 1) % p.length], s = f(q), t = f(r), o = s >= 0 ? [q] : []; if (s >= 0 !== t >= 0) o.push([0, 1, 2].map(j => q[j] + (r[j] - q[j]) * s / (s - t))); return o; });
    side.lit = runs.map(([lo, hi]) => { let p = side.p; if (lo > 0) p = trim(p, q => at(q) - lo + m); if (hi < 1) p = trim(p, q => hi + m - at(q)); return p; }); }
  return solids;
}
const plain = tone => ({ kind: "land", tone, outline: [[-30000, -30000], [30000, -30000], [30000, 30000], [-30000, 30000]] });
// place, kind, tone, how squarely it faces the sun, lamp of the letter; from n on. sunny: only the cliffs that face the sun.
function triangles(solids, lamps, out, n = 0, sunny = false) {
  for (const s of solids) { const lamp = s.kind === "name" ? lamps[s.letter] : 1; for (const { p: whole, q, seen = 1, lit } of s.sides) { if (sunny && (q[0] !== 1 || q[2] <= 0 || !seen)) continue; for (const p of sunny && lit || [whole]) for (let i = 2; i < p.length; i++) for (const c of [p[0], p[i - 1], p[i]]) {
    out[n++] = c[0]; out[n++] = c[1]; out[n++] = c[2]; out[n++] = q[0]; out[n++] = q[1]; out[n++] = q[2]; out[n++] = lamp * seen; } } }
  return n;
}
// The room behind a letter that the sun does not reach: a wall along every edge between a side in the light and one in the dark, away from the sun and into the ground.
// It starts a little above the edge: the light falls so flat that otherwise a thread of sun, thinner than a pixel, would lie on every cliff.
const LIFT = 3, walls = (solids, out) => {
  let n = 0;
  const far = q => { const t = Math.min(6000, (q[2] - FLOOR) / sun[2]); return [q[0] - sun[0] * t, q[1] - sun[1] * t, q[2] - sun[2] * t]; };
  for (const s of solids) { if (s.kind !== "name" && s.kind !== "mesa") continue; for (const side of s.sides) { if (side.q[2] <= 0) continue; const p = side.p;
    for (let i = 0; i < p.length; i++) { const k = side.next[i]; if (k >= 0 && s.sides[k].q[2] > 0 && s.sides[k].p.length) continue;
      const a = [p[i][0], p[i][1], p[i][2] + LIFT], j = p[(i + 1) % p.length], b = [j[0], j[1], j[2] + LIFT], A = far(a), B = far(b); for (const q of [a, A, b, b, A, B]) { out[n++] = q[0]; out[n++] = q[1]; out[n++] = q[2]; } } } }
  return n;
};
globalThis.VIEW = { solid, sweep, plain, triangles, walls };
})();
