// What is in the picture at a given moment.
import { CLOSE, PERIOD, SPEED, SUN, place, planning, visitor } from "./plan.js";

const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const DEG = Math.PI / 180;
export const LEAD = 64;                                                      // so many seconds before a name closes its flights are in the air, all of them out of sight

// The evening of 10 December 2024 at 40 degrees north: how far right of the Sun, how high, magnitude, and how warm the light is.
// The first one is Venus. A planet does not twinkle.
const STARS = [
  [-36.2, 23.7, -4.2, .5], [43.2, 49, .03, 0], [-8.1, 45.9, .76, .2], [52.3, 72.5, 1.25, 0], [-73.7, 19.7, 1.16, 0], [-78.9, 40.3, .95, .6],
  [36.8, 69.1, 2.2, .5], [64, 45.4, 2.2, 1], [-49.6, 59.4, 2.4, 1], [14.5, 71.9, 2.5, .7], [101.7, 65.9, 2.4, .2], [-109.3, 74.1, 2.4, 1],
  [-91.9, 62.8, 2.5, 0], [-137.8, 63.9, 2.1, 0], [23.4, 23.9, 2.1, .1],
].map(([az, el, mag, warm], i) => ({ az: SUN + az * DEG, el: el * DEG, light: 10 ** (-.4 * mag), warm, i }));

// hands holds the lines that are being drawn right now, one for every finger: x and y of both ends
export function scene(v, hands = new Map()) {
  const [bx, by, bw, bh] = v.box, cx = bx + bw / 2, cy = by + bh / 2, low = v.hor - 26, mine = [], names = new Map();
  // The forty flights of a name. They are planned ahead, two milliseconds in every picture, so that no picture is late.
  const plan = (n, care, ms) => {
    const q = names.get(n) ?? names.set(n, { steps: planning(v, n, care) }).get(n), end = performance.now() + ms;
    while (!q.all) { const { done, value } = q.steps.next(); if (done) q.all = value; else if (performance.now() > end) break; }
    return q.all;
  };

  // Stars that would stand inside the name are left out.
  const stars = STARS.map(q => ({ ...q, p: v.far(q.az, q.el) })).filter(({ p }) => p && p[0] > -9 && p[0] < v.W + 9 && p[1] > -9 && p[1] < v.hor
    && !(p[0] > bx - 16 && p[0] < bx + bw + 16 && p[1] > by - 16 && p[1] < by + bh + 16));

  // The windsock is 6 m high and stands 60 m away, seen from 1.7 m above the grass. At 15 knots it would stand straight out.
  const m = Math.min(11, Math.max(7, v.H * .0105)), foot = v.hor + 1.7 * m, sock = { x: v.sock, top: foot - 6 * m, foot, m, cloth: new Float32Array(18) };
  const blow = t => {
    const knots = 7 + 1.9 * Math.sin(t * .41) + 1.1 * Math.sin(t * .93 + 2); let x = sock.x + .1 * m, y = sock.top + .32 * m;
    for (let i = 0; i < 9; i++) {
      const hang = ((1 - knots / 15) * 1.25 + i * .05) * Math.min(1, (i + .15) / 2.4) + .011 * i * Math.sin(t * 3.3 - i * .8);      // a frame holds the ring at the mast upright, only the cloth behind it droops
      sock.cloth.set([x, y], i * 2); x += Math.cos(hang) * .3 * m; y += Math.sin(hang) * .3 * m;
    }
  };

  // What visitors draw is kept in heights of the letters from the middle of the name, so that it survives a turned phone.
  const send = q => { q.f = visitor(v, q.p.map((c, i) => i % 2 ? Math.min(low, cy + c * v.cap) : cx + c * v.cap), q.start, q.seed); mine.push(q); return q; };

  const s = {
    flights: [], stars: [], lines: [], sock, mine, dusk: 0,
    keep(list) { for (const q of list) send(q); },
    busy: t => hands.size > 0 || mine.some(q => t < q.f.t1 + 2),
    // An aircraft for a line that somebody drew. For people who do not want motion the trail is simply there.
    fly([x0, y0, x1, y1], t, there) {
      if (Math.hypot(x1 - x0, y1 - y0) < 24) {                             // only a tap: a short flight toward the other side
        if (y0 > low) return;
        const w = v.cap * 2.4 * (x0 < v.W / 2 ? 1 : -1); x1 = x0 + w; y1 = y0 - Math.abs(w) * (.15 + .3 * Math.random());
      }
      const p = [x0, Math.min(y0, low), x1, Math.min(y1, low)];
      if (Math.hypot(p[2] - p[0], p[3] - p[1]) < 24) return;               // drawn on the ground
      const q = send({ p: p.map((c, i) => (c - (i % 2 ? cy : cx)) / v.cap), start: t + .15, seed: Math.floor(Math.random() * 997) });
      if (there) { const d = t - 3 - q.f.t1; q.start += d; q.f.t0 += d; q.f.t1 += d; }
    },
    at(t) {
      s.flights.length = s.stars.length = s.lines.length = 0;
      s.dusk = 1 - Math.exp(-t / 260);                                     // night falls slowly and never quite
      // The name that is being written, or was written last, and the one before, where every line gives way to the one that replaces it.
      const n = Math.max(0, Math.floor((t - CLOSE + LEAD) / PERIOD)), c = CLOSE + n * PERIOD, fresh = plan(n, 1, 1e4);
      // The very first picture shows a name that is not so old yet, because first impressions count.
      const young = n ? 0 : 26;
      if (t < c + 3) plan(n - 1, t > c - PERIOD + 30 ? 0 : 1, 1e4).forEach((f, i) => s.flights.push({ f: young ? { ...f, t0: f.t0 + young, t1: f.t1 + young } : f, over: fresh[i], fade: 1, show: 1, flare: 0 }));
      for (const f of fresh) s.flights.push({ f, fade: 1, show: 1, flare: f.last ? Math.exp(-(((t - f.t1 - .15) / .3) ** 2)) : 0 });
      if (t > c + 1) plan(n + 1, 2, 2);
      for (const k of names.keys()) if (k < n - 1) names.delete(k);
      for (const h of hands.values()) if (Math.hypot(h[2] - h[0], h[3] - h[1]) > 8) s.lines.push([h[0], Math.min(h[1], low), h[2], Math.min(h[3], low), .5]);
      for (let i = mine.length - 1; i >= 0; i--) {
        const { f, start } = mine[i], age = t - f.t1, next = mine[i + 12], crowd = next ? 1 - smooth(0, 3, t - next.start) : 1;     // twelve are enough
        if (age > 45 || !crowd) { mine.splice(i, 1); continue; }
        s.flights.push({ f, fade: (1 - smooth(20, 34, age)) * crowd, show: smooth(start - .3, start + .2, t), flare: Math.exp(-(((t - start - .1) / .45) ** 2)) });
        // The line stays in front of the aircraft, faint, until it has flown it.
        if (age < 0) s.lines.push([Math.max(0, t - f.t0) * SPEED, f.len].flatMap(d => v.see(...place(f, d)).slice(0, 2)).concat(.16 + .34 * (1 - smooth(-.1, 1.6, t - start))));
      }
      s.flights.sort((a, b) => b.f.high - a.f.high);                             // the lower trail passes in front, so it is painted later
      for (const { p, el, light, warm, i } of stars) {
        const twinkle = i ? 1 + .15 * Math.sin(el + .1) ** -.7 * Math.sin(t * 7.1 + i * 9) * Math.sin(t * 4.3 + i * 5) : 1, planet = !i;
        s.stars.push([p[0], p[1], planet ? 1.15 : .6 + .2 * light, (planet ? 1.5 : (.9 + .6 * s.dusk) * light ** .55) * twinkle, 1, 1 - .13 * warm, 1 - .32 * warm, planet ? 9 : 4]);
      }
      blow(t);
      return s;
    },
  };
  return s;
}
