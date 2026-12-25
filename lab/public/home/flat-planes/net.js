// The network: units that take the lowest of a few planes, and a land that takes the highest unit. It can make flat planes and straight creases, nothing else.
// It learns by gradient descent on random points of the ground: at each point only one plane is responsible, and only that plane is corrected.
(() => {
const SPAN = 10;                                             // metres, so that all weights have about the same size
const SPREAD = 6;
const KEEP = .9, LEAN = .002, TRUST = .02;
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const middle = p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];

// How far a point is from an outline, 0 inside.
const reach = (o, x, y) => { let best = 1e9, inside = true, turn = 0; o.forEach((a, i) => { const b = o[(i + 1) % o.length], X = b[0] - a[0], Y = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * X + (y - a[1]) * Y) / (X * X + Y * Y))), side = Math.sign(X * (y - a[1]) - Y * (x - a[0])); best = Math.min(best, Math.hypot(x - a[0] - X * t, y - a[1] - Y * t)); if (turn && side !== turn) inside = false; turn = side; }); return inside ? 0 : best; };

class Net {
  // goal and start: units of LAND.country, the land as it should become and as it is to begin with.
  constructor(L, goal, start, seed = 1) {
    this.L = L;
    this.random = dice(seed); this.units = goal;
    const n = this.n = goal.length, P = this.P = Math.max(...goal.map(u => u.planes.length)), size = n * P * 3;
    this.count = Int32Array.from(goal, u => u.planes.length);
    this.high = Float64Array.from(goal, u => u.high);        // the scale of a unit's heights
    this.fixed = Int32Array.from(goal, u => +(u.kind === "far" || u.kind === "link"));
    this.free = goal.map((u, k) => k).filter(k => !this.fixed[k]);
    this.seen = goal.map(u => u.outline.map(([x, y]) => LAND.seen(L, x, y, u.high)));
    this.reach = goal.map(u => (u.kind === "name" ? 14 : 40) * L.k);
    this.w = new Float64Array(size); this.goal = new Float64Array(size); this.at = new Float64Array(n * P * 2);
    this.g = new Float64Array(size); this.c = new Float64Array(n * P * 6); this.error = 1; this.steps = 0;
    this.wrong = new Float64Array(n);
    start.forEach((u, k) => { const c = middle(u.outline), tops = u.planes.length > u.outline.length; u.planes.forEach((p, i) => {
      // Every plane is written around a point of its own, in the middle of its edge. That makes the descent well conditioned.
      const e = tops ? i - 1 : i, a = u.outline[e], b = u.outline[(e + 1) % u.outline.length];
      this.at.set(e < 0 ? c : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], (k * P + i) * 2);
      this.put(this.w, k, i, p); this.put(this.goal, k, i, goal[k].planes[i]);
    }); });
  }
  put(w, k, i, [a, b, c]) { const j = k * this.P + i, h = this.high[k], o = this.at; w[j * 3] = a * SPAN / h; w[j * 3 + 1] = b * SPAN / h; w[j * 3 + 2] = (c + a * o[j * 2] + b * o[j * 2 + 1]) / h; }
  planes(k, w = this.w) {
    const out = [], h = this.high[k], o = this.at;
    for (let i = 0; i < this.count[k]; i++) { const j = k * this.P + i, a = w[j * 3] * h / SPAN, b = w[j * 3 + 1] * h / SPAN; out.push([a, b, w[j * 3 + 2] * h - a * o[j * 2] - b * o[j * 2 + 1]]); }
    return out;
  }
  // Height of one unit at a point, and which of its planes made it (this.who).
  unit(k, x, y, w = this.w) {
    const { P, at } = this; let low = 1e9;
    for (let j = k * P, e = j + this.count[k]; j < e; j++) { const z = (w[j * 3] * (x - at[j * 2]) + w[j * 3 + 1] * (y - at[j * 2 + 1])) / SPAN + w[j * 3 + 2]; if (z < low) { low = z; this.who = j; } }
    return low * this.high[k];
  }
  // Height of the land: the highest unit.
  height(x, y, w = this.w) { let best = 0; for (const k of this.free) best = Math.max(best, this.unit(k, x, y, w)); return best; }
  // One step on fresh random points. Every unit is asked for its own stroke.
  // press: [x, y, radius] on the screen, a finger. It wants what is under it flat, and what is near it low: the goal of every unit is scaled down.
  step(rate, look = 1, press = null, each = 24) {
    const { g, c, w, at, P, L, wrong } = this, r = this.random; let sum = 0;
    const down = press && this.seen.map(o => { const f = Math.max(0, Math.min(1, reach(o, press[0], press[1]) / press[2] - .25)); return .02 + .98 * f * f * (3 - 2 * f); });
    g.fill(0); for (let i = 0; i < c.length; i++) c[i] *= KEEP; for (let k = 0; k < this.n; k++) wrong[k] *= KEEP;
    for (const k of this.free) { const first = wrong[k] > .004 ? -each : each / 2, count = each - first; for (let p = first; p < each; p++) {
      // Points are drawn on the screen, around the edges of what should be there: that is where the news is.
      const o = this.seen[k], i = r() * o.length | 0, a = o[i], b = o[(i + 1) % o.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = r() * 1.3 - .15, m = o[(i + 2) % o.length], far = (r() + r() + r() - 1.5) * this.reach[k] * look, mix = r() < .15 ? r() : 0;
      let sx = a[0] + (b[0] - a[0]) * q + (b[1] - a[1]) / l * far, sy = a[1] + (b[1] - a[1]) * q + (a[0] - b[0]) / l * far; sx += (m[0] - sx) * mix; sy += (m[1] - sy) * mix;
      if (sy < L.hy + 8) continue;
      const y = L.f * (L.eye - this.high[k]) / (sy - L.hy), x = (sx - L.cx) * y / L.f;
      const h = this.high[k], want = Math.max(0, this.unit(k, x, y, this.goal)) / h * (press ? down[k] : 1), got = this.unit(k, x, y) / h, who = this.who;
      if (want <= 0 && got <= 0) continue;                    // the plain is there already
      const miss = Math.min(1, Math.abs(got - want)); sum += miss * miss; wrong[k] += miss * miss / count;
      // Too low: every plane that cuts too deep here is wrong. Too high: one of them has to come down, the lowest.
      for (let j = k * P, end = j + this.count[k]; j < end; j++) {
        const X = (x - at[j * 2]) / SPAN, Y = (y - at[j * 2 + 1]) / SPAN, e = w[j * 3] * X + w[j * 3 + 1] * Y + w[j * 3 + 2] - want, C = j * 6;
        if (e >= 0 && j !== who) continue;
        const E = Math.max(-1, Math.min(1, e)); g[j * 3] += E * X; g[j * 3 + 1] += E * Y; g[j * 3 + 2] += E;
        c[C] += X * X; c[C + 1] += X * Y; c[C + 2] += X; c[C + 3] += Y * Y; c[C + 4] += Y; c[C + 5]++;
      }
    } }
    this.error += (sum / each / this.free.length - this.error) * .1;
    // The slope of the error, divided by how much each plane has seen in each direction (Gauss and Newton): all planes learn at the same speed.
    const warm = (1 - KEEP ** (this.steps + 1)) / (1 - KEEP);
    for (let j = 0; j < c.length / 6; j++) {
      const C = j * 6, i = j * 3, n = c[C + 5]; if (n < .5) continue;
      const u = LEAN * n + TRUST, A = c[C] + u, B = c[C + 1], D = c[C + 2], E = c[C + 3] + u, F = c[C + 4], G = n + u, p = E * G - F * F, q = D * F - B * G, r = B * F - D * E, k = rate * warm / (A * p + B * q + D * r);
      const a = g[i], b = g[i + 1], d = g[i + 2];
      w[i] -= k * (p * a + q * b + r * d); w[i + 1] -= k * (q * a + (A * G - D * D) * b + (B * D - A * F) * d); w[i + 2] -= k * (r * a + (B * D - A * F) * b + (A * E - B * B) * d);
    }
    this.steps++;
  }
  // How far the corners of a unit's top are from where they should be, in pixels of the screen.
  off(k) {
    const see = c => LAND.seen(this.L, c[0], c[1], c[2]), is = LAND.facets(this.planes(k)).map(p => p.map(see)), should = LAND.facets(this.units[k].planes)[0].map(see); let best = 1e9;
    for (const p of is) if (p.length === should.length) best = Math.min(best, Math.max(...should.map(a => Math.min(...p.map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))))));
    return best;
  }
}
globalThis.Net = Net; Net.dice = dice;
})();
