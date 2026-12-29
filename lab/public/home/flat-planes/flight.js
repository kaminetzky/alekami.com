// The aircraft: a Piper Super Cub, 10.7 m from tip to tip, in its own air a thousand metres above the land. Metres, seconds, radians.
// It flies steep turns to the left: 60 knots, 50 degrees of bank, so a circle of 82 m in 17 s. Light as it is, a Cub stalls near 45 knots in such a turn.
(() => {
const G = 9.81, DEG = Math.PI / 180, SPEED = 60 * .5144, BANK = 50 * DEG, RADIUS = SPEED * SPEED / G / Math.tan(BANK), TURN = SPEED / RADIUS, ROLL = 2.6;

// Convex parts between two outlines. x: to the nose, y: to the left wing, z: up. Every face is turned so that it is seen from outside.
const mean = p => [0, 1, 2].map(i => p.reduce((s, q) => s + q[i], 0) / p.length), sub = (a, b) => a.map((v, i) => v - b[i]), cross = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const PARTS = [];
const part = (a, b, ink = "body") => { const points = [...a, ...b], n = a.length, m = mean(points);
  PARTS.push({ ink, points, faces: [a.map((_, i) => i), a.map((_, i) => n + i), ...a.map((_, i) => { const j = (i + 1) % n; return [i, j, n + j, n + i]; })].map(f => { const q = f.map(i => points[i]); return dot(cross(sub(q[1], q[0]), sub(q[2], q[1])), sub(mean(q), m)) < 0 ? [...f].reverse() : f; }) }); };
const ring = (x, w, l, h) => [[x, -w, l], [x, w, l], [x, w, h], [x, -w, h]], flat = (p, z0, z1) => [p.map(([x, y]) => [x, y, z0]), p.map(([x, y]) => [x, y, z1])], both = f => { f(1); f(-1); };
const wheel = (x, y, z, r, w) => [-w, w].map(d => [0, 1, 2, 3, 4, 5, 6, 7].map(i => [x + r * Math.cos(i * Math.PI / 4), y + d, z + r * Math.sin(i * Math.PI / 4)]));
part(ring(2.0, .20, -.34, .10), ring(1.75, .30, -.46, .20), "trim"); part(ring(1.75, .30, -.46, .20), ring(.95, .37, -.56, .30));      // cowling
part(ring(.95, .37, -.56, .30), ring(-1.3, .38, -.58, .32)); part(ring(-1.3, .38, -.58, .32), ring(-4.7, .05, -.02, .20));                  // fuselage
part(ring(.95, .33, .30, .32), ring(.42, .35, .30, .82), "glass"); part(ring(.42, .35, .30, .82), ring(-1.1, .35, .30, .82), "glass"); part(ring(-1.1, .35, .30, .82), ring(-3.0, .16, .20, .30));
part([[.50, -4.75, .84], [.50, 4.75, .84], [-1.10, 4.75, .86], [-1.10, -4.75, .86]], [[.34, -4.75, 1.04], [.34, 4.75, 1.04], [-1.10, 4.75, .90], [-1.10, -4.75, .90]]);      // the wing: one plank, as wide at the tip as at the root
both(s => part([[.50, s * 4.75, .84], [.22, s * 5.2, .87], [-.30, s * 5.37, .88], [-.85, s * 5.2, .87], [-1.10, s * 4.75, .86]], [[.34, s * 4.75, 1.04], [.12, s * 5.2, .98], [-.30, s * 5.37, .92], [-.85, s * 5.2, .90], [-1.10, s * 4.75, .90]]));
both(s => { for (const [x, X] of [[.42, .30], [-.42, -.55]]) part([[x + .05, s * .38, -.52], [x - .05, s * .38, -.52], [x - .05, s * .38, -.44], [x + .05, s * .38, -.44]], [[X + .05, s * 2.75, .80], [X - .05, s * 2.75, .80], [X - .05, s * 2.75, .87], [X + .05, s * 2.75, .87]]); });
both(s => { part([[.62, s * .30, -.55], [.40, s * .30, -.55], [.40, s * .30, -.47], [.62, s * .30, -.47]], [[.56, s * .92, -1.18], [.44, s * .92, -1.18], [.44, s * .92, -1.08], [.56, s * .92, -1.08]]); part(...wheel(.5, s * 1.02, -1.16, .33, .11), "tyre"); });
part(...wheel(-4.55, 0, -.22, .12, .05), "tyre");
part(...flat([[-3.75, 0], [-3.95, 1.0], [-4.25, 1.52], [-4.62, 1.60], [-4.88, 1.35], [-4.95, 0], [-4.88, -1.35], [-4.62, -1.60], [-4.25, -1.52], [-3.95, -1.0]], .10, .16));
part(...[-.04, .04].map(y => [[-3.6, y, .20], [-4.0, y, .72], [-4.4, y, 1.14], [-4.78, y, 1.20], [-5.05, y, .85], [-5.05, y, .12]]), "trim");
const DISC = Array.from({ length: 16 }, (_, i) => [2.05, .94 * Math.cos(i * Math.PI / 8), -.10 + .94 * Math.sin(i * Math.PI / 8)]);

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// Up there the sun still shines, straight from the side. So the wing burns when it is turned to the sun, and lies in the light of the sky when it is turned away.
const INK = { body: rgb("#FFF8EE"), trim: rgb("#F2495A"), glass: rgb("#33307A"), tyre: rgb("#3A2A62") }, SUNNY = rgb("#FFECD8"), WHITE = [1, 1, 1], GRAZED = rgb("#EBD2E6"), SHADE = rgb("#8E7CC8");
// Red on the left wing tip, green on the right one, white at the tail. Each shines into its own sector only: from the nose to 110 degrees on its side, and the rest is white.
const LAMPS = [[[-.2, 5.42, .92], rgb("#FF3B46")], [[-.2, -5.42, .92], rgb("#37E6A0")], [[-5.1, 0, .5], rgb("#FFFFFF")]];

const smooth = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t));
// Place, heading (0 is to the right, a quarter turn is away from the eye), bank (left wing down is positive), pitch: to sides with one ink each, and to the lamps that can be seen from the eye.
function shape({ at, head, bank, pitch }, sun, eye) {
  const C = Math.cos(head), S = Math.sin(head), c = Math.cos(bank), s = Math.sin(bank), P = Math.cos(pitch), Q = Math.sin(pitch);
  const turn = ([X, Y, Z]) => { const y1 = Y * c + Z * s, z1 = Z * c - Y * s, x2 = X * P - z1 * Q; return [x2 * C - y1 * S, x2 * S + y1 * C, z1 * P + X * Q]; }, put = p => turn(p).map((v, i) => v + at[i]), sides = [], from = sub(eye, at);
  // Once in every round the wing is a mirror between the sun and the eye: it turns white and flashes, for seven tenths of a second.
  const l = Math.hypot(...from), half = sun.map((v, i) => v + from[i] / l), m = Math.hypot(...half), flash = n => smooth((dot(n, half) / m - .992) / .004);
  for (const { ink, points, faces } of PARTS) { const q = points.map(put); for (const f of faces) { const p = f.map(i => q[i]), n = cross(sub(p[1], p[0]), sub(p[2], p[1])), l = Math.hypot(...n), up = n[2] / l, d = dot(n, sun) / l;
    const L = d > 0 ? mix(GRAZED, SUNNY, Math.min(1, d / .5)) : mix(SHADE, GRAZED, Math.max(0, Math.min(1, up * .6 + .3))); sides.push({ p, c: mix(INK[ink].map((v, i) => v * L[i]), WHITE, ink === "body" ? flash(n.map(v => v / l)) : 0) }); } }
  const a0 = Math.atan2(-(from[0] * S) + from[1] * C, from[0] * C + from[1] * S) / DEG, lit = Math.abs(a0) > 110 ? 2 : a0 > 0 ? 0 : 1;
  return { sides, disc: DISC.map(put), lamp: { at: put(LAMPS[lit][0]), c: LAMPS[lit][1] }, glint: { at: put([-.3, 0, 1]), big: 3 * flash(turn([-.0964, 0, .9953])) } };
}
// The way: straight in from outside the picture, wings level, a roll of two and a half seconds into the turn, and then around. Where: middle of the circle beside the eye (to the right, ahead) and how far below it.
// t = 0 is the moment when the turn is steady, there at an angle from the middle (0: to the right of it, counted to the left).
class Flight {
  constructor({ middle, below, enter }) {
    this.middle = middle; this.below = below; this.enter = enter; this.way = [];
    let head = enter + Math.PI / 2, x = RADIUS * Math.cos(enter), y = RADIUS * Math.sin(enter), dt = 1 / 60;
    for (let i = 0; i <= 12 / dt; i++) { const bank = BANK * smooth(1 - i * dt / ROLL); this.way.push([x, y, head, bank]); head -= G * Math.tan(bank) / SPEED * dt; x -= SPEED * Math.cos(head) * dt; y -= SPEED * Math.sin(head) * dt; }
  }
  // The air is alive: a degree of bank, a metre of height.
  pose(t, eye) {
    let x, y, head, bank; const air = Math.sin(t * .9) * .6 + Math.sin(t * 1.63 + 1) * .4;
    if (t >= 0) { const a = this.enter + TURN * t; x = RADIUS * Math.cos(a); y = RADIUS * Math.sin(a); head = a + Math.PI / 2; bank = BANK; }
    else { const i = Math.min(this.way.length - 2, -t * 60), k = i | 0, f = i - k, a = this.way[k], b = this.way[k + 1]; [x, y, head, bank] = a.map((v, j) => v + (b[j] - v) * f); }
    return { at: [eye[0] + this.middle[0] + x, eye[1] + this.middle[1] + y, eye[2] - this.below + Math.sin(t * .7 + 2) * .8], head, bank: bank + air * 1.4 * DEG, pitch: 4 * DEG + Math.sin(t * .8) * .5 * DEG };
  }
}
globalThis.FLIGHT = { Flight, shape, RADIUS, SPEED, TURN, SPAN: 10.74 };
})();
