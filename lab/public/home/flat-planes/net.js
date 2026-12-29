// The network: units that take the lowest of five planes, and a land that takes the highest unit. It can make flat planes and straight creases, nothing else.
// It learns by gradient descent on random points of the ground: at each point only the plane that is responsible is corrected.
(() => {
const SPAN = 40, P = 5;                                      // metres, so that all weights have about the same size; planes of a unit
const KEEP = .9, LEAN = .002, TRUST = .02, EACH = 24;
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const middle = p => [0, 1].map(i => p.reduce((s, q) => s + q[i], 0) / p.length);

class Net {
  // goal and start: strokes of LAND.strokes, the land as it should become and as it is to begin with.
  constructor(L, goal, start, seed = 1) {
    this.L = L; this.random = dice(seed); this.units = goal; const n = this.n = goal.length;
    this.w = new Float64Array(n * P * 3); this.goal = new Float64Array(n * P * 3); this.at = new Float64Array(n * P * 2); this.g = new Float64Array(P * 3); this.c = new Float64Array(n * P * 6);
    this.steps = new Int32Array(n); this.wrong = new Float64Array(n); this.mid = goal.map(u => middle(u.outline));
    // Around a stroke the points lie as near as half its thickness.
    this.reach = goal.map(({ outline: o }) => .45 * Math.min(...[0, 1].map(i => { const [a, b, c, d] = [0, 1, 2, 3].map(j => o[(j + i) % 4]); return Math.hypot(...[0, 1].map(k => (a[k] + b[k] - c[k] - d[k]) / 2)); })));
    start.forEach((u, k) => u.planes.forEach((p, i) => {     // every plane is written around a point of its own, in the middle of its edge: that makes the descent well conditioned
      const a = u.outline[i - 1], b = u.outline[i % 4]; this.at.set(i ? middle([a, b]) : middle(u.outline), (k * P + i) * 2);
      this.put(this.w, k, i, p); this.put(this.goal, k, i, goal[k].planes[i]);
    }));
  }
  put(w, k, i, [a, b, c]) { const j = k * P + i, h = LAND.RISE, o = this.at; w[j * 3] = a * SPAN / h; w[j * 3 + 1] = b * SPAN / h; w[j * 3 + 2] = (c + a * o[j * 2] + b * o[j * 2 + 1]) / h; }
  planes(k, w = this.w) { const h = LAND.RISE, o = this.at; return Array.from({ length: P }, (_, i) => { const j = k * P + i, a = w[j * 3] * h / SPAN, b = w[j * 3 + 1] * h / SPAN; return [a, b, w[j * 3 + 2] * h - a * o[j * 2] - b * o[j * 2 + 1]]; }); }
  // Height of one unit at a point as a share of the full height, and which of its planes made it (this.who).
  unit(k, x, y, w = this.w) {
    const { at } = this; let low = 1e9;
    for (let j = k * P, e = j + P; j < e; j++) { const z = (w[j * 3] * (x - at[j * 2]) + w[j * 3 + 1] * (y - at[j * 2 + 1])) / SPAN + w[j * 3 + 2]; if (z < low) { low = z; this.who = j; } }
    return low;
  }
  // One step of one unit on fresh random points. look: how closely they lie around the edges. high: how much of the full height is the lesson now.
  step(k, rate, look = 1, high = 1) {
    const { g, c, w, at, wrong } = this, r = this.random, o = this.units[k].outline, from = k * P, to = from + P, first = wrong[k] > .004 ? -EACH : EACH / 2, count = EACH - first;
    g.fill(0); for (let i = from * 6; i < to * 6; i++) c[i] *= KEEP; wrong[k] *= KEEP;
    for (let p = first; p < EACH; p++) {
      const i = r() * 4 | 0, a = o[i], b = o[(i + 1) % 4], m = o[(i + 2) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = r() * 1.3 - .15, far = (r() + r() + r() - 1.5) * this.reach[k] * look, mix = r() < .15 ? r() : 0;
      let x = a[0] + (b[0] - a[0]) * q + (b[1] - a[1]) / l * far, y = a[1] + (b[1] - a[1]) * q + (a[0] - b[0]) / l * far; x += (m[0] - x) * mix; y += (m[1] - y) * mix;
      const want = Math.max(0, this.unit(k, x, y, this.goal)) * high, got = this.unit(k, x, y), who = this.who; if (want <= 0 && got <= 0) continue;      // the plain is there already
      const miss = Math.min(1, Math.abs(got - want)); wrong[k] += miss * miss / count;
      // Too low: every plane that cuts too deep here is wrong. Too high: one of them has to come down, the lowest.
      for (let j = from; j < to; j++) {
        const X = (x - at[j * 2]) / SPAN, Y = (y - at[j * 2 + 1]) / SPAN, e = w[j * 3] * X + w[j * 3 + 1] * Y + w[j * 3 + 2] - want, C = j * 6, n = (j - from) * 3;
        if (e >= 0 && j !== who) continue;
        const E = Math.max(-1, Math.min(1, e)); g[n] += E * X; g[n + 1] += E * Y; g[n + 2] += E;
        c[C] += X * X; c[C + 1] += X * Y; c[C + 2] += X; c[C + 3] += Y * Y; c[C + 4] += Y; c[C + 5]++;
      }
    }
    // The slope of the error, divided by how much each plane has seen in each direction (Gauss and Newton): all planes learn at the same speed.
    const warm = (1 - KEEP ** (++this.steps[k])) / (1 - KEEP);
    for (let j = from; j < to; j++) {
      const C = j * 6, i = j * 3, n = c[C + 5]; if (n < .5) continue;
      const u = LEAN * n + TRUST, A = c[C] + u, B = c[C + 1], D = c[C + 2], E = c[C + 3] + u, F = c[C + 4], G = n + u, p = E * G - F * F, q = D * F - B * G, s = B * F - D * E, z = rate * warm / (A * p + B * q + D * s);
      const a = g[i - from * 3], b = g[i - from * 3 + 1], d = g[i - from * 3 + 2];
      w[i] -= z * (p * a + q * b + s * d); w[i + 1] -= z * (q * a + (A * G - D * D) * b + (B * D - A * F) * d); w[i + 2] -= z * (s * a + (B * D - A * F) * b + (A * E - B * B) * d);
    }
  }
  // Pushes every letter down to a share of its height. All planes of a stroke sink together, so its outline stays. It sinks faster than it comes back.
  press(high) { const { w, goal } = this; this.units.forEach((u, k) => { const h = high[u.letter], by = h < w[k * P * 3 + 2] ? .07 : .03; for (let i = k * P * 3, e = i + P * 3; i < e; i++) w[i] += (goal[i] * h - w[i]) * by; }); }
  // Height of a letter: the lowest of its strokes, in the middle.
  height(letter) { let low = 1e9; this.units.forEach((u, k) => { if (u.letter === letter) low = Math.min(low, this.unit(k, ...this.mid[k])); }); return low * LAND.RISE; }
  // How far the corners of a stroke's top are from where they should be, in pixels of the screen.
  off(k) {
    const see = p => p.map(q => this.L.cam.see(q)), is = see(LAND.facets(this.planes(k))[0]), should = see(LAND.facets(this.units[k].planes)[0]);
    return is.length === should.length ? Math.max(...should.map(a => Math.min(...is.map(b => Math.hypot(a[0] - b[0], a[1] - b[1]))))) : 1e9;
  }
}
globalThis.Net = Net; Net.dice = dice;
})();
