// A drone seen from the side: two rotors, weight, inertia. And the small network that has to learn to fly it.
// Runs in the page (flying), in a worker (learning) and in node (tests).
export const DT = .05, G = 9.81, SPIN = 26, LIFT = 24, H = 48, IN = 7, GENES = H * (IN + 1) + 2 * (H + 1);
const OUT = H * (IN + 1), clip = v => (v > 1.5 ? 1.5 : v < -1.5 ? -1.5 : v), hid = new Float64Array(H), inp = new Float64Array(IN);

// tanh to four digits, several times quicker than the built-in one: more than a thousand drones ask for it all the time
const tanh = v => { const x = v > 4.9 ? 4.9 : v < -4.9 ? -4.9 : v, q = x * x; return x * (135135 + q * (17325 + q * (378 + q))) / (135135 + q * (62370 + q * (3150 + 28 * q))); };

// What the network is told: where its place is, how fast it moves against it, how it leans, how it turns. Out: two throttles, 0 to 1.
export function think(g, dx, dy, vx, vy, a, w, out) {
  inp[0] = clip(dx / 2); inp[1] = clip(dy / 2); inp[2] = vx / 4; inp[3] = vy / 4; inp[4] = Math.sin(a); inp[5] = Math.cos(a); inp[6] = w / 4;
  let u0 = g[OUT + H], u1 = g[OUT + H + 1 + H];
  for (let j = 0, o = 0; j < H; j++, o += 8) {
    const h = hid[j] = tanh(g[o] * inp[0] + g[o + 1] * inp[1] + g[o + 2] * inp[2] + g[o + 3] * inp[3] + g[o + 4] * inp[4] + g[o + 5] * inp[5] + g[o + 6] * inp[6] + g[o + 7]);
    u0 += g[OUT + j] * h; u1 += g[OUT + H + 1 + j] * h;
  }
  out[0] = .5 + .5 * tanh(u0); out[1] = .5 + .5 * tanh(u1);
}
// One step of flight. s: { x, y, vx, vy, a, w }, wx and wy: what the air adds, m/s2.
export function fly(s, o0, o1, wx, wy) {
  const f = (o0 + o1) * LIFT / 2;
  s.vx = (s.vx + (wx - f * Math.sin(s.a)) * DT) * .995; s.vy = (s.vy + (wy + f * Math.cos(s.a) - G) * DT) * .995;
  s.w = (s.w + (o1 - o0) * SPIN * DT) * .96; s.a += s.w * DT; s.x += s.vx * DT; s.y += s.vy * DT;
}

export function random(seed) { let s = seed >>> 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Learning: the physics can be differentiated, so fly a few flights, then walk back through every step of them, through motors
// and neurons, to know for each weight which way makes the flights better (backpropagation through time, steps by Adam).
// The flights start short and grow: with long ones from the start the drones discover that spinning like a thrown stick also
// keeps them up on average, and never unlearn it.
export function learner(seed) {
  const rnd = random(seed), gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.2831853 * rnd());
  const g = new Float64Array(GENES), grad = new Float64Array(GENES), m = new Float64Array(GENES), v = new Float64Array(GENES), T = 70, BATCH = 6;
  for (let i = 0; i < GENES; i++) g[i] = gauss() * .25;
  const tape = Array.from({ length: T }, () => ({ s: new Float64Array(6), e: new Float64Array(5), inp: new Float64Array(IN), h: new Float64Array(H), o: new Float64Array(2) }));
  const gh = new Float64Array(H), gi = new Float64Array(IN), out = new Float64Array(2); let t = 0, long = 0;

  function flight() {
    // some start close to their place, most a few metres away, some thrown into the air
    const q = rnd(), far = q < .3 ? 1.5 : 9, fast = q < .3 ? .5 : q < .75 ? 1.3 : 3, s = { x: (rnd() - .5) * far, y: (rnd() - .5) * far, vx: gauss() * fast, vy: gauss() * fast, a: (rnd() - .5) * (q < .75 ? .8 : 2), w: gauss() * (q < .75 ? .3 : 1.5) }, wx = gauss() * .3, wy = gauss() * .2;
    for (let i = 0; i < long; i++) {
      const r = tape[i];
      r.s[0] = s.x; r.s[1] = s.y; r.s[2] = s.vx; r.s[3] = s.vy; r.s[4] = s.a; r.s[5] = s.w;
      think(g, -s.x, -s.y, s.vx, s.vy, s.a, s.w, out); r.inp.set(inp); r.h.set(hid); r.o.set(out);
      fly(s, out[0], out[1], wx, wy); r.e[0] = s.x; r.e[1] = s.y; r.e[2] = s.vx; r.e[3] = s.vy; r.e[4] = s.w;
    }
    let qx = 0, qy = 0, qvx = 0, qvy = 0, qa = 0, qw = 0;                   // what a little more of each would cost
    for (let i = long - 1; i >= 0; i--) {
      const { s: p, e, inp: I, h, o } = tape[i], late = i / long, d = Math.sqrt(e[0] * e[0] + e[1] * e[1] + .004), far = .3 + 1.7 * late * late;
      qx += far * e[0] / d; qy += far * e[1] / d; if (late > .55) { qvx += .3 * e[2]; qvy += .3 * e[3]; } qw += .06 * e[4];
      qvx += qx * DT; qvy += qy * DT; qw += qa * DT;
      const ca = Math.cos(p[4]), sa = Math.sin(p[4]), f = (o[0] + o[1]) * LIFT / 2, gx = qvx * .995, gy = qvy * .995, gw = qw * .96, gf = (gy * ca - gx * sa) * DT * LIFT / 2;
      gh.fill(0); gi.fill(0);
      for (let k = 0; k < 2; k++) {
        const b = OUT + k * (H + 1), z = 2 * o[k] - 1, q = (gf + (k ? 1 : -1) * gw * SPIN * DT) * .5 * (1 - z * z);
        for (let j = 0; j < H; j++) { grad[b + j] += q * h[j]; gh[j] += q * g[b + j]; } grad[b + H] += q;
      }
      for (let j = 0, b = 0; j < H; j++, b += 8) { const z = gh[j] * (1 - h[j] * h[j]); for (let k = 0; k < IN; k++) { grad[b + k] += z * I[k]; gi[k] += z * g[b + k]; } grad[b + 7] += z; }
      if (Math.abs(p[0]) < 3) qx -= gi[0] / 2; if (Math.abs(p[1]) < 3) qy -= gi[1] / 2;
      qa += -gx * f * ca * DT - gy * f * sa * DT + gi[4] * ca - gi[5] * sa + .3 * sa; qvx = gx + gi[2] / 4; qvy = gy + gi[3] / 4; qw = gw + gi[6] / 4;
    }
  }
  return {
    g, get steps() { return t; },
    round(n = 6) {
      for (; n--;) {
        long = Math.min(T, 14 + t * .1 | 0); grad.fill(0); for (let b = 0; b < BATCH; b++) flight();
        let norm = 0; for (let i = 0; i < GENES; i++) { grad[i] /= BATCH * long; norm += grad[i] * grad[i]; }
        const k = Math.min(1, 1 / Math.sqrt(norm + 1e-20)); t++; const rate = .003 + .012 * Math.exp(-t / 220);
        for (let i = 0; i < GENES; i++) { const q = grad[i] * k; m[i] = .9 * m[i] + .1 * q; v[i] = .999 * v[i] + .001 * q * q; g[i] -= rate * m[i] / (1 - .9 ** t) / (Math.sqrt(v[i] / (1 - .999 ** t)) + 1e-8); }
      }
    },
  };
}

// How many steps of learning there should be t seconds after the start: slow at first, so that the lessons can be watched.
export const pace = t => (t < .8 ? 45 * t : 36 + 340 * (t - .8));

// How well a brain flies, on flights it has never seen: the mean and the worst distance from its place, in metres, from the
// third to the fourth second, in a wind that changes.
export function exam(g, seed = 7, flights = 24) {
  const rnd = random(seed), out = [0, 0]; let sum = 0, worst = 0;
  for (let k = 0; k < flights; k++) {
    const s = { x: (rnd() - .5) * 8, y: (rnd() - .5) * 8, vx: (rnd() - .5) * 2, vy: (rnd() - .5) * 2, a: (rnd() - .5) * .6, w: 0 }; let e = 0;
    for (let i = 0; i < 100; i++) { think(g, -s.x, -s.y, s.vx, s.vy, s.a, s.w, out); fly(s, out[0], out[1], .14 * Math.sin(i * .055 + k), .08 * Math.sin(i * .1 + k * 2)); if (i >= 80) e += Math.hypot(s.x, s.y); }
    e = Math.min(9, e / 20 || 9); sum += e; worst = Math.max(worst, e);
  }
  return { mean: sum / flights, worst };
}
