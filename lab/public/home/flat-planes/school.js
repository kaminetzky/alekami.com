// The timetable: one letter after the other, from the A to the Y, 240 steps in a second. A letter rises slowly at first, as something heavy does, and gets its exact edges at the end.
(() => {
const STEP = 1 / 240, SEED = 164, ALEX = 1.6, LETTER = 1, WAIT = .2, NEXT = .18, BACK = .85;                      // seconds
const begin = i => i < 4 ? 0 : WAIT + (i - 4) * NEXT, ALL = Math.ceil((begin(13) + LETTER) / STEP), RETURN = Math.ceil(BACK / STEP);
// How fast, how closely it looks at the edges, and how high the goal stands: it grows with the letter, so that a letter keeps its outline while it rises.
const ease = t => (t = Math.min(1, t), t * t * (3 - 2 * t)), grow = (from, f) => from + (1 - from) * ease(f / .72), plan = (f, from) => [.03 + .15 * f, Math.max(.2, 1 - 1.2 * f), grow(from, f)];
class School {
  constructor(L) { this.L = L; this.net = new Net(L, LAND.strokes(L), LAND.strokes(L, Net.dice(SEED)), SEED); this.done = 0; this.back = 0; this.from(); this.rescue = 0; }
  from() { this.low = this.L.letters.map((_, i) => this.net.height(i) / LAND.RISE); }       // where every letter begins its lesson
  finish() { this.net.w.set(this.net.goal); this.done = ALL; this.back = this.rescue = 0; }
  // One step of everything that has something to learn. high: how high the finger leaves each letter, or nothing. The finger is a force, not a lesson: it pushes the weights, and what it has undone is learned again.
  step(high) {
    const { net } = this, t = this.done * STEP, each = f => net.units.forEach((u, k) => { const r = f(u.letter); if (r) net.step(k, ...r); });
    if (high) { net.press(high); this.back = RETURN; this.done = ALL; }
    else if (this.done < ALL) { each(i => { const f = (t - begin(i)) / (i < 4 ? ALEX : LETTER); return f >= 0 && f <= 1 && plan(f, this.low[i]); }); if (++this.done === ALL) this.check(); }
    else if (this.back) { if (this.back === RETURN) this.from(); const f = 1 - this.back / RETURN; each(i => plan(f, this.low[i])); if (!--this.back) this.check(); }
    else if (this.rescue) { for (let i = 0; i < net.w.length; i++) net.w[i] += (net.goal[i] - net.w[i]) / this.rescue; this.rescue--; }
    else return false;
    return true;
  }
  // The end is always right: if a corner is more than a pixel off, weights that are known to be good take over.
  check() { if (this.net.units.some((u, k) => !(this.net.off(k) < 1))) this.rescue = 80; }
}
globalThis.SCHOOL = { School, STEP, ALL };
})();
