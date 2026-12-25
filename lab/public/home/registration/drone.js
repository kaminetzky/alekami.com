// The drones that carry the ink: physics of a quadcopter seen from the side, one small neural network that flies all of
// them, and the school that trains it by backpropagation through the physics. The same file runs in the page, in the
// worker and in node. Units: metres, seconds, kilograms of a drone of weight 1.
const DRONE = (function () {
  const G = 9.81, POWER = 24, SPIN = 30, HOLD = .1, TURN = .8, DT = .05;      // POWER and SPIN: what the motors give a drone of weight 1
  const IN = 8, HID = 24, W1 = IN + 1, OUT = HID * W1, GENES = OUT + 2 * (HID + 1);
  const WEIGHTS = [.7, 1.1, 1.75];                                            // yellow, coral, blue
  const soft = v => v / Math.sqrt(1 + v * v), softD = v => { const s = 1 + v * v; return 1 / (s * Math.sqrt(s)); };
  const inp = new Float64Array(IN), hid = new Float64Array(HID), out = new Float64Array(2);
  const bias = m => { const h = G * m / POWER; return Math.log(h / (1 - h)); }; // motors at rest hold the weight, the network adds to that

  // s: x y vx vy a w of one drone, relative to its place. m: weight. Leaves two motor commands in out.
  function think(g, s, o, m) {
    inp[0] = soft(s[o] / 1.5); inp[1] = soft(s[o + 1] / 1.5); inp[2] = s[o + 2] / 3; inp[3] = s[o + 3] / 3;
    inp[4] = Math.sin(s[o + 4]); inp[5] = 1 - Math.cos(s[o + 4]); inp[6] = s[o + 5] / 4; inp[7] = m - 1.1;
    for (let j = 0, k = 0; j < HID; j++) { let z = g[k + IN]; for (let i = 0; i < IN; i++) z += g[k + i] * inp[i]; hid[j] = Math.tanh(z); k += W1; }
    const b = bias(m);
    for (let q = 0; q < 2; q++) { let k = OUT + q * (HID + 1), u = g[k + HID] + b; for (let j = 0; j < HID; j++) u += g[k + j] * hid[j]; out[q] = 1 / (1 + Math.exp(-u)); }
  }
  // One step of the physics under the commands in out. wx, wy: the wind as an acceleration.
  function move(s, o, m, dt, wx, wy) {
    const T = (out[0] + out[1]) * .5 * POWER / m, a = s[o + 4], air = 1 - HOLD * dt;
    s[o + 2] = (s[o + 2] + (wx - T * Math.sin(a)) * dt) * air; s[o + 3] = (s[o + 3] + (T * Math.cos(a) - G + wy) * dt) * air;
    s[o + 5] = (s[o + 5] + (out[1] - out[0]) * SPIN / m * dt) * (1 - TURN * dt);
    s[o + 4] += s[o + 5] * dt; s[o] += s[o + 2] * dt; s[o + 1] += s[o + 3] * dt;
  }
  const fly = (g, s, o, m, dt, wx, wy) => { think(g, s, o, m); move(s, o, m, dt, wx || 0, wy || 0); };

  function dice(seed) { let x = (seed >>> 0) % 2147483646 + 1; const r = () => (x = x * 48271 % 2147483647) / 2147483647; r.n = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.2832 * r()); return r; }
  const born = r => { const g = new Float32Array(GENES); for (let i = 0; i < GENES; i++) g[i] = r.n() * (i < OUT ? .45 : .16); return g; };

  // The exam: 18 flights with new starts. Returns the mean distance from the place after the last second, in metres.
  function exam(g, r, runs = 18, time = 4) {
    const s = new Float64Array(6); let sum = 0, n = 0;
    for (let e = 0; e < runs; e++) {
      const m = WEIGHTS[e % 3];
      s[0] = (r() - .5) * 5; s[1] = (r() - .5) * 4; s[2] = r.n() * .4; s[3] = r.n() * .4; s[4] = (r() - .5) * .8; s[5] = r.n() * .4;
      for (let t = 0, N = time / DT; t < N; t++) { fly(g, s, 0, m, DT); if (t >= N - 1 / DT) { sum += Math.min(20, Math.hypot(s[0], s[1])) + .3 * Math.abs(s[4]); n++; } }
    }
    return sum / n;
  }

  // The school. Each call of the returned function flies a class of drones, follows the error back through every step of
  // the flight, every motor and every neuron, and moves the weights once.
  function school(seed, set = {}) {
    const { T = 64, CLASS = 9, LR = .012 } = set, r = dice(seed), g = born(r), grad = new Float64Array(GENES), M = new Float64Array(GENES), V = new Float64Array(GENES);
    const st = new Float64Array(T * 6 + 6), ins = new Float64Array(T * IN), hs = new Float64Array(T * HID), os = new Float64Array(T * 2), gh = new Float64Array(HID), gi = new Float64Array(IN);
    let n = 0;
    function lesson(m) {
      st[0] = (r() - .5) * 6; st[1] = (r() - .5) * 5; st[2] = r.n() * .8; st[3] = r.n() * .8; st[4] = (r() - .5) * 1.2; st[5] = r.n() * .8;
      for (let t = 0; t < T; t++) {
        const o = t * 6; think(g, st, o, m); ins.set(inp, t * IN); hs.set(hid, t * HID); os.set(out, t * 2);
        for (let i = 0; i < 6; i++) st[o + 6 + i] = st[o + i];
        move(st, o + 6, m, DT, 0, 0);
      }
      let qx = 0, qy = 0, qu = 0, qv = 0, qa = 0, qw = 0;                       // the error by x y vx vy a w after the step
      for (let t = T - 1; t >= 0; t--) {
        const o = t * 6, a = o + 6, late = t / T, w = .25 + 1.75 * late, x = st[a], y = st[a + 1], d = Math.sqrt(x * x + y * y + .003);
        qx += w * x / d; qy += w * y / d; qu += .12 * late * st[a + 2]; qv += .12 * late * st[a + 3]; qa += .35 * st[a + 4]; qw += .05 * st[a + 5];
        qu += qx * DT; qv += qy * DT; qw += qa * DT;
        const an = st[o + 4], sa = Math.sin(an), ca = Math.cos(an), o0 = os[2 * t], o1 = os[2 * t + 1], P = POWER / m, th = (o0 + o1) * .5 * P;
        const u = qu * (1 - HOLD * DT), v = qv * (1 - HOLD * DT), k = qw * (1 - TURN * DT), gt = (v * ca - u * sa) * DT * .5 * P, gs = k * SPIN / m * DT;
        const pa = qa - (u * ca + v * sa) * th * DT;
        gh.fill(0); gi.fill(0);
        for (let q = 0; q < 2; q++) {
          const c = q ? o1 : o0, e = (q ? gt + gs : gt - gs) * c * (1 - c), b = OUT + q * (HID + 1);
          for (let j = 0; j < HID; j++) { grad[b + j] += e * hs[t * HID + j]; gh[j] += e * g[b + j]; }
          grad[b + HID] += e;
        }
        for (let j = 0; j < HID; j++) {
          const h = hs[t * HID + j], z = gh[j] * (1 - h * h), b = j * W1;
          for (let i = 0; i < IN; i++) { grad[b + i] += z * ins[t * IN + i]; gi[i] += z * g[b + i]; }
          grad[b + IN] += z;
        }
        qx += gi[0] * softD(st[o] / 1.5) / 1.5; qy += gi[1] * softD(st[o + 1] / 1.5) / 1.5;
        qu = u + gi[2] / 3; qv = v + gi[3] / 3; qa = pa + gi[4] * ca + gi[5] * sa; qw = k + gi[6] / 4;
      }
    }
    const step = () => {
      grad.fill(0);
      for (let c = 0; c < CLASS; c++) lesson(WEIGHTS[c % 3]);
      let size = 0; for (let i = 0; i < GENES; i++) { grad[i] /= CLASS * T; size += grad[i] * grad[i]; }
      const clip = Math.min(1, 1 / (Math.sqrt(size) + 1e-9)); n++;
      const lr = LR / (1 + n / 250), a = lr / (1 - Math.pow(.9, n)), b = 1 / (1 - Math.pow(.99, n));
      for (let i = 0; i < GENES; i++) { const e = grad[i] * clip; M[i] = .9 * M[i] + .1 * e; V[i] = .99 * V[i] + .01 * e * e; g[i] -= a * M[i] / (Math.sqrt(V[i] * b) + 1e-8); }
      return n;
    };
    return { g, step, exam: runs => exam(g, r, runs) };
  }

  // Where a drone of each weight comes to rest without wind: the small constant error of a good brain, to be trimmed away.
  function trim(g) {
    const t = new Float64Array(6);
    WEIGHTS.forEach((m, i) => { const s = new Float64Array(6); for (let k = 0; k < 900; k++) fly(g, s, 0, m, DT); t[2 * i] = s[0]; t[2 * i + 1] = s[1]; });
    return t;
  }
  return { G, WEIGHTS, GENES, fly, dice, born, exam, school, trim };
})();
if (typeof module !== "undefined") module.exports = DRONE;
