// Checks the flight plan of the contrails page at every size and for many rounds: node lab/tools/home/contrails/test.mjs
import { CLOSE, PERIOD, SPEED, apart, place, round, view, visitor } from "../../../public/home/contrails/plan.js";
import { LEAD, scene } from "../../../public/home/contrails/scene.js";

const SIZES = [[1440, 900], [2560, 1440], [1280, 640], [768, 1024], [844, 390, { t: 0, r: 47, b: 21, l: 47 }], [360, 640], [390, 844, { t: 47, r: 0, b: 34, l: 0 }], [430, 932, { t: 59, r: 0, b: 34, l: 0 }]];
const ROUNDS = 40, DEG = Math.PI / 180, bad = []; let checks = 0;
const ok = (yes, what) => { checks++; if (!yes) bad.push(what); };
const range = a => `${Math.min(...a).toFixed(2)} to ${Math.max(...a).toFixed(2)}`;

// How close the aircraft come to each other in the picture, in wing spans, measured here from their places every tenth of a second and
// not taken from the planner, which looks from 39 s before the close to 7 s after it. Head on: two on one line in opposite directions.
function meetings(v, W, f, end, from, to) {
  const least = new Float64Array(40).fill(9), pairs = new Map(); let headOn = 0, old;
  for (let t = from; t <= to; t += .1) {
    const now = f.map(k => { const [x, y, m] = v.see(...place(k, (end + t - k.t0) * SPEED)); return x > 0 && x < W && y > 0 && y < v.hor ? [x, y, 63 * Math.max(m, .4 * v.scale)] : null; });
    if (old) for (let i = 0; i < 40; i++) if (now[i] && old[i]) for (let j = 0; j < i; j++) if (now[j] && old[j]) {
      const x = old[i][0] - old[j][0], y = old[i][1] - old[j][1], u = now[i][0] - now[j][0] - x, w = now[i][1] - now[j][1] - y, q = Math.min(1, Math.max(0, -(x * u + y * w) / (u * u + w * w + 1e-9)));
      const d = Math.hypot(x + u * q, y + w * q) / Math.max(now[i][2], now[j][2]);
      if (f[i].on && f[i].on === -f[j].on) { if (d < .45) pairs.set(i * 40 + j, true); } else { least[i] = Math.min(least[i], d); least[j] = Math.min(least[j], d); if (d < .45) pairs.set(i * 40 + j, false); }
    }
    old = now;
  }
  for (const h of pairs.values()) headOn += h;
  return { least, headOn, touch: pairs.size - headOn };
}

for (const [W, H, safe] of SIZES) {
  const v = view(W, H, safe), name = `${W}x${H}`, s = safe || { t: 0, r: 0, b: 0, l: 0 }, close = [], first = [], near = [], gaps = [], took = [], long = [], speed = [], turn = [], meet = [0, 0, 0];
  ok(v.strokes.length === 40, `${name}: ${v.strokes.length} strokes`); ok(v.strokes.filter(k => k.last).length === 14, `${name}: letters`);
  for (const { p } of v.strokes) ok(Math.min(p[0], p[2]) >= s.l + 12 && Math.max(p[0], p[2]) <= W - s.r - 12 && Math.min(p[1], p[3]) > s.t && Math.max(p[1], p[3]) < v.hor * .75, `${name}: a stroke leaves its place`);
  for (let n = -1; n < ROUNDS; n++) {
    const t0 = performance.now(), f = round(v, n); took.push(performance.now() - t0); const end = CLOSE + n * PERIOD, last = f.filter(k => v.strokes[k.seed - 41 * (n + 2)].last);
    ok(f.length === 40, `${name}: ${f.length} flights`); close.push(Math.max(...last.map(k => k.t1)) - Math.min(...last.map(k => k.t1)));
    ok(last.every(k => end - k.t1 >= 0 && end - k.t1 <= .25) && f.every(k => k.t1 <= end), `${name} round ${n}: closes late`);
    first.push(end - Math.min(...f.map(k => k.t0)));
    for (const k of f) {
      const track = ((v.look + Math.atan2(k.u[0], k.u[2])) / DEG + 720) % 360; ok((k.fl / 10) % 2 === (track < 180 ? 1 : 0), `${name}: flight level ${k.fl} on track ${track.toFixed(0)}`);
      const a = v.see(...place(k, 0)), b = v.see(...place(k, k.len)), { p } = v.strokes[k.seed - 41 * (n + 2)];
      ok(Math.min(Math.hypot(a[0] - p[0], a[1] - p[1]), Math.hypot(b[0] - p[0], b[1] - p[1])) < .01, `${name}: a flight misses its stroke`);
      long.push(k.t1 - k.t0); speed.push(Math.hypot(b[0] - a[0], b[1] - a[1]) / (k.t1 - k.t0));
      const m = place(k, k.len / 2); turn.push(SPEED / Math.hypot(...m) / DEG);
    }
    if (n > 0) for (const k of f) {                                        // nobody comes out of nowhere: over the edge, or as a point out of the haze
      const [x, y, m] = v.see(...place(k, (end - LEAD - k.t0) * SPEED)), seen = x > 0 && x < W && y > 0 && y < v.hor ? Math.max(0, (m / v.scale - .3) * 3) : 0;
      ok(seen < .25 && (!seen || 63 * m < 6), `${name} round ${n}: somebody appears in the sky, strength ${seen.toFixed(2)}, ${(63 * m).toFixed(1)} px`);
    }
    if (n >= 0) {
      const during = meetings(v, W, f, end, -16, 7), early = meetings(v, W, f, end, -48, -16), after = meetings(v, W, f, end, 7, 30);
      gaps.push(...during.least); meet[0] += during.headOn + after.headOn + early.headOn; meet[1] += early.touch; meet[2] += after.touch;
    }
    for (let i = 0; i < 40; i++) for (let j = i + 1; j < 40; j++) if (f[i].fl === f[j].fl) near.push(apart(f[i], f[j]));
  }
  near.sort((a, b) => a - b); gaps.sort((a, b) => a - b); took.sort((a, b) => a - b); ok(near[0] > 100, `${name}: two flights at the same level pass within ${near[0].toFixed(0)} m`);
  ok(gaps[0] > .45 && gaps[gaps.length >> 4] > 1.1, `${name}: aircraft touch in the picture while the name is written, ${gaps[0].toFixed(2)} and ${gaps[gaps.length >> 4].toFixed(2)} wing spans`);
  console.log(`${name.padEnd(10)} aircraft ${(63 * v.scale).toFixed(1)} px   strokes last ${range(long)} s, begin up to ${Math.max(...first).toFixed(1)} s before the end, close within ${Math.max(...close).toFixed(2)} s   ${range(speed)} px/s, ${range(turn)} degrees/s   same level: closest ${near[0].toFixed(0)} m   in the picture from 16 s before to 7 s after: closest ${gaps[0].toFixed(2)}, one in twenty below ${gaps[Math.floor(gaps.length * .05)].toFixed(2)}, middle ${gaps[gaps.length >> 1].toFixed(2)} spans   nearer than .45 spans per name: ${(meet[1] / ROUNDS).toFixed(1)} earlier, ${(meet[2] / ROUNDS).toFixed(1)} later, ${(meet[0] / ROUNDS).toFixed(1)} head on   ${took[took.length >> 1].toFixed(0)} ms to plan`);

  // Lines drawn by visitors, anywhere and in any direction, also outside and on the ground.
  const time = [], size = [], climb = []; let r = 7; const dice = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 4000; i++) {
    const p = [dice() * W, dice() * (v.hor - 26), dice() * W, dice() * (v.hor - 26)]; if (Math.hypot(p[2] - p[0], p[3] - p[1]) < 24) continue;
    const f = visitor(v, p, 10, i), a = v.see(...place(f, 0)), b = v.see(...place(f, f.len));
    ok([f.t1, f.len, f.high, ...a, ...b].every(Number.isFinite) && Math.hypot(a[0] - p[0], a[1] - p[1], b[0] - p[2], b[1] - p[3]) < .01, `${name}: a visitor's flight misses its line`);
    time.push(f.t1 - f.t0); size.push(63 * a[2], 63 * b[2]); climb.push(Math.abs(Math.asin(f.u[1])) / DEG);
  }
  ok(Math.max(...time) < 50 && Math.max(...climb) < 12, `${name}: visitors fly for ${Math.max(...time).toFixed(0)} s and climb ${Math.max(...climb).toFixed(1)} degrees`);
  const part = (a, c) => a.sort((x, y) => x - y)[Math.floor((a.length - 1) * c)].toFixed(1);
  console.log(`${"".padEnd(10)} visitors: ${part(time, .1)}, ${part(time, .5)}, ${part(time, .9)}, at most ${part(time, 1)} s for a line, aircraft ${part(size, 0)} to ${part(size, 1)} px, climb ${part(climb, .5)}, ${part(climb, .9)}, at most ${part(climb, 1)} degrees`);
}

// The scene over two hours, with somebody playing all the time, and then on another screen.
const hands = new Map(); let S = scene(view(1440, 900), hands), most = 0;
for (let t = 0; t < 7200; t += .7) {
  if (t % 4 < .7) S.fly([Math.random() * 1500 - 30, Math.random() * 950, Math.random() * 1500 - 30, Math.random() * 950], t, t % 40 < .7);
  if (Math.abs(t - 3000) < .3) { const old = S; S = scene(view(390, 844), hands); S.keep(old.mine); ok(S.mine.length === old.mine.length, "a turned phone loses flights"); }
  const q = S.at(t); most = Math.max(most, q.flights.length);
  ok(q.flights.every(({ f, fade, show }) => [f.t0, f.t1, f.high, fade, show].every(Number.isFinite) && fade >= 0 && fade <= 1) && q.stars.flat().every(Number.isFinite) && q.sock.cloth.every(Number.isFinite), "the scene has a hole at " + t);
  ok(S.mine.length <= 14, `${S.mine.length} flights of visitors`);
}
ok(most * 2 + 4 < 260, `${most} flights are too many for the lists of the painter`);
console.log(`\nat most ${most} flights at once in two hours   ${checks} checks, ${bad.length} bad`);
for (const b of [...new Set(bad)].slice(0, 20)) console.log("BAD  " + b);
process.exit(bad.length ? 1 : 0);
