// The aircraft: a small high wing two seater, and the pilot who flies S turns with it. Metres, seconds, radians.
// An S turn is a half circle over the ground on each side of a line, wings level over the line. The wind blows across the line, so the bank has to change all the time:
// steepest right after crossing with the wind from behind, shallowest with the wind on the nose.
(() => {
const G = 9.81, KT = .5144, SPEED = 52 * KT, WIND = 4 * KT, RADIUS = 94, ROLL = 32 * Math.PI / 180, STEEP = 45 * Math.PI / 180;

// Convex parts between two outlines. x: to the nose, y: to the left wing, z: up. Every face is turned so that it is seen from outside.
const mean = p => [0, 1, 2].map(i => p.reduce((s, q) => s + q[i], 0) / p.length);
const part = (a, b) => {
  const points = [...a, ...b], n = a.length, faces = [a.map((_, i) => i), a.map((_, i) => n + i), ...a.map((_, i) => { const j = (i + 1) % n; return [i, j, n + j, n + i]; })], m = mean(points);
  return { points, faces: faces.map(f => { const [p, q, r] = f.map(i => points[i]), u = [0, 1, 2].map(i => q[i] - p[i]), v = [0, 1, 2].map(i => r[i] - q[i]), o = mean(f.map(i => points[i]));
    return (u[1] * v[2] - u[2] * v[1]) * (o[0] - m[0]) + (u[2] * v[0] - u[0] * v[2]) * (o[1] - m[1]) + (u[0] * v[1] - u[1] * v[0]) * (o[2] - m[2]) < 0 ? [...f].reverse() : f; }) };
};
const slab = (p, z0, z1) => part(p.map(([x, y]) => [x, y, z0]), p.map(([x, y]) => [x, y, z1]));
const box = (x0, w0, l0, h0, x1, w1, l1, h1) => { const r = (x, w, l, h) => [[x, -w, l], [x, w, l], [x, w, h], [x, -w, h]]; return part(r(x0, w0, l0, h0), r(x1, w1, l1, h1)); };
const trim = p => ({ ...p, trim: true });                     // wing tips and fin are red, so that it can be found against anything
const PARTS = [
  slab([[-.95, -3.5], [.65, -3.5], [.65, 3.5], [-.95, 3.5]], .78, .98), trim(slab([[-.95, 3.5], [.65, 3.5], [.65, 4.9], [.35, 5.35], [-.55, 5.35], [-.95, 4.9]], .78, .98)), trim(slab([[-.95, -3.5], [.65, -3.5], [.65, -4.9], [.35, -5.35], [-.55, -5.35], [-.95, -4.9]], .78, .98)),
  box(2.5, .34, -.42, .22, 1.0, .46, -.62, .42), box(1.0, .46, -.62, .42, .45, .46, -.66, .8), box(.45, .46, -.66, .8, -1.1, .42, -.6, .8), box(-1.1, .42, -.6, .8, -4.6, .08, -.12, .2),
  slab([[-4.75, -1.3], [-4.45, -1.62], [-4.0, -1.55], [-3.6, -.5], [-3.6, .5], [-4.0, 1.55], [-4.45, 1.62], [-4.75, 1.3]], .06, .16),
  trim(part([[-3.6, -.05, .1], [-4.85, -.05, .1], [-4.95, -.05, .95], [-4.75, -.05, 1.35], [-4.35, -.05, 1.3]], [[-3.6, .05, .1], [-4.85, .05, .1], [-4.95, .05, .95], [-4.75, .05, 1.35], [-4.35, .05, 1.3]])),
];
// Red on the left wing tip, green on the right one, white at the tail. Each shines into its own sector only: from the nose to 110 degrees on its side, and the rest is white.
const LAMPS = [[0, 5.4, .88], [0, -5.4, .88], [-5, 0, .6]];
const seenLamp = (from, head) => { let a = Math.atan2(from[1], from[0]) - head; a = Math.atan2(Math.sin(a), Math.cos(a)) * 180 / Math.PI; return Math.abs(a) > 110 ? 2 : a > 0 ? 0 : 1; };

class Flight {
  constructor(circles) { this.n = circles; this.on = 0; this.dir = -1; this.go = 1; this.away = true; this.t = 0;
    this.x = this.center(0) - RADIUS; this.y = 0; this.head = Math.PI / 2; this.bank = -.6; this.rate = 0; }
  center(i) { return (i - (this.n - 1) / 2) * 2 * RADIUS; }
  // Circles touch on the line. Neighbours are flown in opposite directions, the ones at the ends all the way around.
  step(dt) {
    const vx = Math.cos(this.head) * SPEED, vy = Math.sin(this.head) * SPEED - WIND, fast = Math.hypot(vx, vy), cx = this.center(this.on), dx = this.x - cx, dy = this.y, r = Math.hypot(dx, dy);
    // Time to change over to the next circle? The roll starts early, so that the wings are level over the line.
    const next = this.on + this.go, touch = (cx + this.center(next)) / 2, lead = Math.abs(this.bank) / ROLL * 1.3;
    if (this.n > 1 && Math.abs(this.x - touch) < RADIUS * .5 && Math.sign(this.y) !== Math.sign(vy) && Math.abs(this.y) < Math.abs(vy) * lead && this.away) { this.on = next; this.dir = -this.dir; this.away = false; if (next === 0 || next === this.n - 1) this.go = next ? -1 : 1; }
    if (Math.abs(this.x - touch) > RADIUS * .7) this.away = true;
    const c = this.center(this.on), ex = this.x - c, ey = this.y, far = Math.hypot(ex, ey), out = (ex * vx + ey * vy) / far, miss = Math.max(-25, Math.min(25, far - RADIUS));
    const need = fast * fast / RADIUS + (this.away ? .10 * miss + .55 * out : 0), crab = Math.cos(Math.atan2(vy, vx) - this.head);
    const want = this.dir * Math.min(STEEP, Math.atan(Math.max(0, need) / (G * crab)));
    this.rate += (Math.max(-ROLL, Math.min(ROLL, (want - this.bank) * 3)) - this.rate) * Math.min(1, dt * 6); this.bank += this.rate * dt;
    this.head += G * Math.tan(this.bank) / SPEED * dt; this.x += vx * dt; this.y += vy * dt; this.t += dt;
  }
}
// The parts of the aircraft in the land: at a place, with a heading (0 is to the right, a quarter turn is away from the eye), a bank (left wing down is positive) and a size.
function shape(x, y, z, head, bank, size) {
  const C = Math.cos(head), S = Math.sin(head), c = Math.cos(bank), s = Math.sin(bank), pitch = .05;
  const put = ([X, Y, Z]) => { const Z0 = Z + X * pitch, y1 = Y * c + Z0 * s, z1 = Z0 * c - Y * s; return [x + (X * C - y1 * S) * size, y + (X * S + y1 * C) * size, z + z1 * size]; };
  return { parts: PARTS.map(p => ({ points: p.points.map(put), faces: p.faces, trim: p.trim })), lamps: LAMPS.map(l => put(l)) };
}
globalThis.FLIGHT = { Flight, shape, seenLamp, RADIUS, SPEED, SPAN: 10.7 };
})();
