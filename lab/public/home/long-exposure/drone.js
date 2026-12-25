// A small quadcopter seen from the side, the network that flies it, and how that network learns.
// Used by the page, by the worker that trains, and by the tests in node. Metres, seconds, radians.
export const DT = 1 / 60, G = 9.81;
const LIFT = 34, TURN = 190, SLOW = 3.2, DRAG = .22;   // full thrust (m/s2), full twist (rad/s2), damping of the spin and of the speed (1/s)
const NI = 11, H = 24, NO = 2, AHEAD = 4;              // the brain sees the line a little ahead of the drone
export const SIZE = H * (NI + 1) + NO * (H + NI + 1), OUT = H * (NI + 1), ROW = H + NI + 1;

export function dice(seed) { let x = (seed >>> 0) % 2147483646 + 1; const r = () => (x = x * 48271 % 2147483647) / 2147483647; r.normal = () => Math.sqrt(-2 * Math.log(1 - r() * .999999)) * Math.cos(6.283185 * r()); return r; }

// A course is what the brain has to follow: position, speed and acceleration of a moving point, one row for every tick.
export function course(xy) {
  const n = xy.length / 2, c = { n, x: new Float64Array(n), y: new Float64Array(n), u: new Float64Array(n), v: new Float64Array(n), a: new Float64Array(n), b: new Float64Array(n) };
  for (let i = 0; i < n; i++) { c.x[i] = xy[2 * i]; c.y[i] = xy[2 * i + 1]; }
  const slope = (f, g) => { for (let i = 0; i < n; i++) { const p = Math.max(0, i - 1), q = Math.min(n - 1, i + 1); g[i] = (f[q] - f[p]) / ((q - p || 1) * DT); } };
  slope(c.x, c.u); slope(c.y, c.v); slope(c.u, c.a); slope(c.v, c.b);
  return c;
}

const soft = u => u / Math.sqrt(1 + u * u * .25), softs = u => (1 + u * u * .25) ** -1.5;
function see(s, c, i, inp) {
  const k = Math.min(c.n - 1, i + AHEAD), m = Math.min(c.n - 1, i + AHEAD * 3);
  inp[0] = soft((c.x[i] - s[0]) * 4); inp[1] = soft((c.y[i] - s[1]) * 4);
  inp[2] = soft((c.u[i] - s[2]) * .8); inp[3] = soft((c.v[i] - s[3]) * .8);
  inp[4] = Math.sin(s[4]); inp[5] = Math.cos(s[4]); inp[6] = s[5] * .15;
  inp[7] = c.a[k] * .1; inp[8] = c.b[k] * .1; inp[9] = c.a[m] * .1; inp[10] = c.b[m] * .1;
}
const hid = new Float64Array(H), eyes = new Float64Array(NI);
function think(g, inp, h, o) {
  for (let j = 0, q = 0; j < H; j++, q += NI + 1) { let z = g[q + NI]; for (let k = 0; k < NI; k++) z += g[q + k] * inp[k]; h[j] = Math.tanh(z); }
  for (let m = 0, q = OUT; m < NO; m++, q += ROW) { let z = g[q + ROW - 1]; for (let j = 0; j < H; j++) z += g[q + j] * h[j]; for (let k = 0; k < NI; k++) z += g[q + H + k] * inp[k]; o[m] = .5 + .5 * Math.tanh(z); }
}
function move(s, o, wx, wy) {
  const f = LIFT * (o[0] + o[1]) * .5;
  s[2] += (-f * Math.sin(s[4]) - DRAG * (s[2] - wx)) * DT; s[3] += (f * Math.cos(s[4]) - G - DRAG * (s[3] - wy)) * DT;
  s[5] += (TURN * (o[1] - o[0]) - SLOW * s[5]) * DT;
  s[0] += s[2] * DT; s[1] += s[3] * DT; s[4] += s[5] * DT;
}
export function newborn(seed, scale = .5) { // hovers by chance at best: small random weights, and motors that nearly carry it
  const r = dice(seed), g = new Float64Array(SIZE);
  for (let i = 0; i < SIZE; i++) g[i] = r.normal() * (i < OUT ? scale : .12);
  for (let m = 0; m < NO; m++) g[OUT + m * ROW + ROW - 1] = Math.atanh(2 * G / LIFT - 1);
  return g;
}

// Wind in m/s: a steady part and gusts that wander around it within about a second.
export function wind(seed, steady = 2.5, gust = 2) {
  const r = dice(seed), wx = (r() - .5) * 2 * steady, wy = (r() - .5) * .4 * steady, k = DT / .9, q = Math.sqrt(2 * k); let x = 0, y = 0;
  return () => { x += -x * k + gust * q * r.normal(); y += -y * k + gust * .6 * q * r.normal(); return [wx + x, wy + y]; };
}

// One drone in the air: the brain looks at row i of the course, the motors answer, the wind blows.
export function pilot(g, start, seed = 1, { steady, gust } = {}) {
  const s = Float64Array.from(start), blow = wind(seed, steady, gust), o = new Float64Array(NO);
  return { s, o, tick(c, i) { see(s, c, i, eyes); think(g, eyes, hid, o); const [wx, wy] = blow(); move(s, o, wx, wy); } };
}
// Flies a whole course and writes down x, y, lean and both motors for every tick, until the end or until it is in the water.
export function fly(g, c, { seed, start, floor = -1e9, ...air } = {}) {
  const d = pilot(g, start || [c.x[0], c.y[0], c.u[0], c.v[0], 0, 0], seed, air), s = d.s, log = new Float32Array(c.n * 5); let n = 0, wet = false;
  for (let i = 0; i < c.n; i++) { log.set([s[0], s[1], s[4], d.o[0], d.o[1]], 5 * n++); if (s[1] <= floor) { wet = true; break; } d.tick(c, i); }
  return { n, log: log.subarray(0, 5 * n), wet, end: s };
}

// Learning: fly a few short pieces, then follow the error backwards through every tick, motor and neuron (backpropagation
// through time) and take one step of Adam.
export function learner(seed, pick, { batch = 6, T = 64, spin = .0003, scale = .5, grow = 200 } = {}) {
  const most = T, g = newborn(seed, scale), r = dice(seed + 77), grad = new Float64Array(SIZE), m = new Float64Array(SIZE), v = new Float64Array(SIZE); let steps = 0;
  const S = new Float64Array(6 * (T + 1)), I = new Float64Array(NI * T), HH = new Float64Array(H * T), O = new Float64Array(NO * T), gh = new Float64Array(H), gi = new Float64Array(NI);
  function piece() {
    const { c, at } = pick(r, T), blow = wind(1 + r() * 1e9 | 0, 2.5, 2), s = new Float64Array(6), far = r() < .3 ? .5 : .12;
    s[0] = c.x[at] + r.normal() * far; s[1] = c.y[at] + r.normal() * far; s[2] = c.u[at] + r.normal() * far * 3; s[3] = c.v[at] + r.normal() * far * 3; s[4] = -c.a[at] / G * .6 + r.normal() * .15; s[5] = r.normal() * .6;
    for (let t = 0; t < T; t++) {
      S.set(s, 6 * t); const inp = I.subarray(NI * t, NI * t + NI), h = HH.subarray(H * t, H * t + H), o = O.subarray(NO * t, NO * t + NO);
      see(s, c, at + t, inp); think(g, inp, h, o); const [wx, wy] = blow(); move(s, o, wx, wy);
    }
    S.set(s, 6 * T);
    let qx = 0, qy = 0, qu = 0, qv = 0, qa = 0, qw = 0, loss = 0;
    for (let t = T - 1; t >= 0; t--) {
      const j = Math.min(c.n - 1, at + t + 1), a = 6 * t, b = a + 6, ex = S[b] - c.x[j], ey = S[b + 1] - c.y[j], d = Math.sqrt(ex * ex + ey * ey + 4e-4), eu = S[b + 2] - c.u[j], ev = S[b + 3] - c.v[j];
      loss += d + .01 * (eu * eu + ev * ev) + spin * S[b + 5] * S[b + 5]; qx += ex / d; qy += ey / d; qu += .02 * eu; qv += .02 * ev; qw += 2 * spin * S[b + 5];
      qu += qx * DT; qv += qy * DT; qw += qa * DT;
      const o0 = O[2 * t], o1 = O[2 * t + 1], f = LIFT * (o0 + o1) * .5, sa = Math.sin(S[a + 4]), ca = Math.cos(S[a + 4]);
      const gf = (qv * ca - qu * sa) * DT * LIFT * .5, gt = qw * TURN * DT, go0 = gf - gt, go1 = gf + gt;
      let pa = qa - (qu * ca + qv * sa) * f * DT;
      gh.fill(0); gi.fill(0);
      for (let k = 0, q = OUT; k < NO; k++, q += ROW) {
        const o = k ? o1 : o0, z = (k ? go1 : go0) * 2 * o * (1 - o);
        for (let i = 0; i < H; i++) { grad[q + i] += z * HH[H * t + i]; gh[i] += z * g[q + i]; }
        for (let i = 0; i < NI; i++) { grad[q + H + i] += z * I[NI * t + i]; gi[i] += z * g[q + H + i]; }
        grad[q + ROW - 1] += z;
      }
      for (let i = 0, q = 0; i < H; i++, q += NI + 1) {
        const y = HH[H * t + i], z = gh[i] * (1 - y * y); if (z === 0) continue;
        for (let k = 0; k < NI; k++) { grad[q + k] += z * I[NI * t + k]; gi[k] += z * g[q + k]; }
        grad[q + NI] += z;
      }
      const i = at + t;
      qu = qu * (1 - DRAG * DT) - gi[2] * .8 * softs((c.u[i] - S[a + 2]) * .8); qv = qv * (1 - DRAG * DT) - gi[3] * .8 * softs((c.v[i] - S[a + 3]) * .8);
      qw = qw * (1 - SLOW * DT) + gi[6] * .15; qa = pa + gi[4] * ca - gi[5] * sa;
      qx -= gi[0] * 4 * softs((c.x[i] - S[a]) * 4); qy -= gi[1] * 4 * softs((c.y[i] - S[a + 1]) * 4);
    }
    return loss / T;
  }
  return {
    g, grad, piece, seed, get steps() { return steps; },
    step(rate) {
      T = grow ? Math.min(most, 16 + Math.round((most - 16) * steps / grow)) : most;
      grad.fill(0); let loss = 0; for (let b = 0; b < batch; b++) loss += piece();
      let size = 0; for (let i = 0; i < SIZE; i++) { grad[i] /= batch * T; size += grad[i] * grad[i]; }
      steps++; const k = Math.min(1, .05 / (Math.sqrt(size) + 1e-12)), c1 = 1 - .9 ** steps, c2 = 1 - .99 ** steps;
      for (let i = 0; i < SIZE; i++) { const d = grad[i] * k; m[i] = .9 * m[i] + .1 * d; v[i] = .99 * v[i] + .01 * d * d; g[i] -= rate * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8); }
      return loss / batch;
    },
  };
}
