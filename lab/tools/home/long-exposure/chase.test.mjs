// Invents fingers and lets the drone fly their lines: does it ever fall into the lake, how close is it, how long does it take?
//   node lab/tools/home/long-exposure/chase.test.mjs [lines of each kind]
import { chase } from "../../../public/home/long-exposure/chase.js";
import { dice } from "../../../public/home/long-exposure/drone.js";
import { take } from "../../../public/home/long-exposure/shelf.js";
const many = Number(process.argv[2] || 40), how = JSON.parse(process.argv[3] || '{}'), S = 60, brain = take("last").g, r = dice(4);
// Each finger: where it is at a time from 0 to 1, in pixels, and how long the line takes.
const fingers = {
  circle: () => { const a = 40 + 160 * r(), n = 1 + 2 * r(); return [u => [600 + a * Math.sin(u * 6.283 * n), 300 - a * Math.cos(u * 6.283 * n)], .5 + n * .7 * (.5 + r())]; },
  zigzag: () => { const a = 30 + 120 * r(), n = 3 + 7 * r() | 0; return [u => [300 + 700 * u, 300 + a * (1 - 4 * Math.abs((u * n) % 1 - .5))], .6 + 2 * r()]; },
  flick: () => { const x = 200 + 900 * r(), y = 100 + 350 * r(), b = 200 + 900 * r(), c = 100 + 350 * r(); return [u => [x + (b - x) * u, y + (c - y) * u], .12 + .3 * r()]; },
  waves: () => { const a = 20 + 80 * r(), n = 2 + 6 * r(); return [u => [250 + 900 * u, 320 + a * Math.sin(u * n * 6.283)], .8 + 2 * r()]; },
  scribble: () => { const k = Array.from({ length: 6 }, () => [1 + 5 * r(), 6.283 * r(), 40 + 120 * r()]); return [u => [600 + k.slice(0, 3).reduce((s, [f, h, a]) => s + a * Math.sin(u * f * 6.283 + h), 0), 300 + k.slice(3).reduce((s, [f, h, a]) => s + .5 * a * Math.sin(u * f * 6.283 + h), 0)], 1 + 3 * r()]; },
  low: () => { const a = 40 + 100 * r(); return [u => [300 + 800 * u, 603 - .32 * S - Math.abs(a * Math.sin(u * 9))], 1 + r()]; },
};
for (const [kind, make] of Object.entries(fingers)) {
  let wet = 0, far = [], late = [], cost = 0, steps = 0;
  for (let k = 0; k < many; k++) {
    const [f, T] = make(), at = u => { const [x, y] = f(u); return [(x - 238) / S, Math.max(.32, (603 - y) / S)]; }, q = at(0), d = chase(brain, k + 1, [q[0] - 1.2, Math.max(.5, q[1] - .5)], how), wished = Array.from({ length: 2000 }, (_, i) => at(i / 1999));
    d.lines.push({ raw: [q], done: false }); let t = 0, done = 0;
    for (; t < 40; t += 1 / 60) {
      if (t < T) d.lines[d.lines.length - 1].raw.push(at(t / T)); else if (!done) { d.lines[d.lines.length - 1].raw.push(at(1)); d.lines[d.lines.length - 1].done = true; done = t; }
      const a = performance.now(), o = d.step(1 / 60); cost += performance.now() - a; steps++;
      if (o.lit) for (let i = 1; i < o.n; i += 3) { const x = o.log[5 * i], y = o.log[5 * i + 1]; let m = 9; for (const w of wished) m = Math.min(m, Math.hypot(w[0] - x, w[1] - y)); far.push(m); }
      if (o.wet) { wet++; break; } if (done && !o.busy) break;
    }
    late.push(t - done);
  }
  far.sort((a, b) => a - b); late.sort((a, b) => a - b);
  console.log(kind.padEnd(9), `${wet} of ${many} in the lake | off the line: median ${(far[far.length >> 1] * 100).toFixed(1)} cm, 95% ${(far[far.length * .95 | 0] * 100).toFixed(1)}, worst ${(far[far.length - 1] * 100).toFixed(0)} | behind the finger: median ${late[late.length >> 1].toFixed(2)} s, worst ${late[late.length - 1].toFixed(2)} | ${(cost / steps).toFixed(2)} ms a frame`);
}
