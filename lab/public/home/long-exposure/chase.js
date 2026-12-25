// The gesture, without a screen: somebody draws lines, and a drone comes and flies them, as well as physics allows. Metres and
// seconds. It runs faster than real time, the more so the further it is behind.
import { DT, course, pilot } from "./drone.js";
import { even, pace } from "./name.js";
import { METRE } from "./place.js";

const STEP = .03, HOLD = 14,                                  // before the lamp goes on, the drone comes to rest: ticks
  BELL = [.4, .33, .2, .08, .02];
// Evenly spaced points, and a hand that trembles less.
function way(raw, calm) {
  let L = 0; for (let i = 1; i < raw.length; i++) L += Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]);
  let p = L > STEP ? even(raw, STEP) : [raw[0]]; const n = p.length - 1;
  if (calm) p = p.map((q, i) => q.map((_, c) => { let a = 0, b = 0; for (let k = -Math.min(4, i, n - i); k <= Math.min(4, i, n - i); k++) { const w = BELL[Math.abs(k)]; a += w * p[i + k][c]; b += w; } return a / b; }));
  return { way: p, step: L / n || STEP, length: n ? L : 0 };
}

export function chase(brain, seed, from, { grip = 4.8, top = 6 } = {}) {
  const lines = [], at = from.slice(0, 2), fly = pilot(brain, [...from, 0, 0, 0, 0].slice(0, 6), seed), s = fly.s; let goal = at, was = [at, at], v = 0, owed = 0;
  // What comes next: over to the beginning of a line in the dark, or along the line as far as it is drawn.
  const next = () => {
    while (lines.length) {
      const l = lines[0];
      if (l.dark === undefined) { Object.assign(l, way([goal, l.raw[0].slice(0, 2)]), { dark: true, at: 0 }); v = 0; }
      if (l.dark && (l.way.length < 4 || l.at > l.length - .05)) { l.dark = false; l.at = v = l.seen = 0; l.hold = HOLD; goal = l.raw[0].slice(0, 2); }
      if (l.dark) { l.end = l.length; return l; }
      if (l.seen !== l.raw.length) { l.seen = l.raw.length; Object.assign(l, way(l.raw, true)); }
      l.end = l.length - (l.done ? 0 : .2);
      if (!l.done || (l.way.length > 3 && l.at < l.length - .05)) return l;
      lines.shift(); v = 0;
    }
    return null;
  };
  return {
    lines, s,
    // Flies for dt seconds of the visitor's time. Returns the ticks (x, y, lean, two unused), and whether the lamp was on.
    step(dt) {
      const l = next(), left = l ? l.end - l.at : 0; owed += dt / DT * (!l ? 1.5 : l.dot ? 2.6 : 3.2 + Math.min(5.5, Math.max(0, left) * 1.1));
      const n = Math.floor(owed), log = new Float32Array(5 * (n + 1)), note = i => log.set([s[0], s[1], s[4]], 5 * i); owed -= n; note(0);
      // A plan for the next moments: as fast as the bends allow, and able to stop where the line ends for now.
      const q = [...was[0], ...was[1]]; let sub, t, t0 = 0, i0 = 0, k = 1, i = 0;
      const hold = l && !l.dark && l.hold > 0; if (hold) l.hold -= n;
      if (l && !hold && left > .04 && l.way.length > 3) {
        i0 = Math.min(l.way.length - 4, Math.floor(l.at / l.step)); sub = l.way.slice(i0, Math.max(i0 + 4, Math.ceil(l.end / l.step) + 1));
        t = pace(sub, { grip, top, near: 5 * METRE, down: 0, from: v, ds: l.step }); t0 = t[1] * Math.min(1, l.at / l.step - i0);
      }
      for (let j = 1; j <= n + 14; j++) {
        let x = goal;
        if (t) {
          const w = Math.min(t[t.length - 1], t0 + j * DT); while (k < t.length - 1 && t[k] < w) k++;
          const f = Math.max(0, (w - t[k - 1]) / (t[k] - t[k - 1])), a = sub[k - 1], b = sub[k]; x = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
          if (j === n) l.at = (i0 + k - 1 + f) * l.step;
        }
        q.push(x[0], x[1]);
      }
      const c = course(Float64Array.from(q));
      while (i < n && s[1] > 0) { fly.tick(c, i + 2); note(++i); }
      if (n) { was = [[c.x[n], c.y[n]], [c.x[n + 1], c.y[n + 1]]]; goal = was[1]; v = t ? Math.hypot(c.u[n + 1], c.v[n + 1]) : 0; }
      return { log, n: i + 1, lit: !!l && !l.dark && !hold, dot: !!l?.dot, busy: !!l, wet: s[1] <= 0, goal };
    },
  };
}
