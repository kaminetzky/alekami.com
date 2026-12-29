// The airplane, the pilot and the lessons. The same file runs in the page and in the tests.
//
// An aerobatic trainer at 100 knots, flown at constant speed with the ball in the middle. Attitude is kept as the direction of
// gravity in the axes of the airplane (forward, right, down): all that an attitude indicator knows, and it has no bad angles.
// Everything is a difference from level flight in trim, so hands off and level is a state that stays.
const FLIGHT = (() => {
  const G = 9.80665, V = 51.4, GV = G / V;
  const LP = -5, LA = 5 * 120 * Math.PI / 180;    // roll: 0.2 s to answer, 120 degrees a second at full aileron
  const MA = -8, MQ = -4, ME = 3.2, LIFT = 2;     // pitch: 4 rad/s, damping 0.75, 3 g at full back stick, just able to hold itself inverted
  const YOKE = .2;                                // seconds that the hands take to move the controls
  const NI = 6, NH = 16, N = NH * (NI + 2);       // weights of the pilot. No biases: level means hands off, exactly
  const NS = 8;                                   // state: gravity x y z, roll rate, pitch rate, angle of attack, aileron, elevator

  const level = () => new Float64Array([0, 0, 1, 0, 0, 0, 0, 0]);
  const attitude = (bank, pitch, s = level()) => { s[0] = -Math.sin(pitch); s[1] = Math.cos(pitch) * Math.sin(bank); s[2] = Math.cos(pitch) * Math.cos(bank); return s; };
  const bank = s => Math.atan2(s[1], s[2]), pitch = s => Math.asin(Math.max(-1, Math.min(1, -s[0])));

  // What the pilot sees: attitude relative to the bank (and nose) that is wanted, the two rates, and the extra pull this turn needs.
  // Then sixteen neurons and two hands: aileron and elevator from -1 to 1.
  function think(w, s, want, x, h, u, up = 0) {
    const c = Math.cos(want), n = Math.sin(want);
    x[0] = 2 * (s[0] + up); x[1] = 2 * (s[1] * c - s[2] * n); x[2] = 1 - s[1] * n - s[2] * c; x[3] = .7 * s[3]; x[4] = 3 * s[4]; x[5] = 20 * (1 / c - 1);
    let u0 = 0, u1 = 0, k = 0;
    for (let j = 0; j < NH; j++) {
      let z = 0;
      for (let i = 0; i < NI; i++) z += w[k++] * x[i];
      h[j] = Math.tanh(z);
      u0 += w[k++] * h[j]; u1 += w[k++] * h[j];
    }
    u[0] = Math.tanh(u0); u[1] = Math.tanh(u1);
    return u;
  }

  // One step of flight. gp is a rolling gust, ga an upward one (as an angle of attack), lag how long the hands take.
  function step(s, u0, u1, dt, gp = 0, ga = 0, lag = YOKE) {
    const x = s[0], y = s[1], z = s[2];
    s[6] += (u0 - s[6]) * dt / lag; s[7] += (u1 - s[7]) * dt / lag;
    s[3] += (LP * (s[3] - gp) + LA * s[6]) * dt;
    s[4] += (MA * (s[5] + ga) + MQ * s[4] + ME * s[7]) * dt;
    s[5] += (s[4] - GV * (1 - z) - LIFT * (s[5] + ga)) * dt;
    const p = s[3], q = s[4], r = GV * y;
    const a = x + (y * r - z * q) * dt, b = y + (z * p - x * r) * dt, c = z + (x * q - y * p) * dt, l = 1 / Math.sqrt(a * a + b * b + c * c);
    s[0] = a * l; s[1] = b * l; s[2] = c * l;
  }

  // ---------- An aileron roll by the book: nose up first, then the stick over, all the way round. Near level the hand takes the stick
  // back with the angle that is left, and the network, which has the elevator all the time, takes over by and by.
  const ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const roll = (s, way, stick, up, wait = 0) => ({ way, stick, up, wait, gone: 0, end: 2 * Math.PI - way * bank(s) }); // wait: seconds of pulling first
  const nose = r => r && r.gone < 1.9 ? r.up * ease(1.6, .4, r.wait) : 0;
  // Changes the hands u and tells how long they take; 0 when the roll is over.
  function around(r, s, u, dt) {
    if ((r.wait -= dt) >= 0) return YOKE;
    r.gone += r.way * s[3] * dt;
    const left = r.gone < r.end - 1.7 ? 180 : -r.way * bank(s) * 180 / Math.PI, hand = ease(6, 20, left);
    u[0] += hand * (r.way * r.stick * Math.min(1, left / 75) - u[0]);
    return left < 6 ? 0 : YOKE - .14 * hand;
  }

  // ---------- Lessons: fly a while, then follow the error back through every step, control and neuron, and correct every weight.
  const T = 90, DT = .05;
  function trainer(w, rand, batch = 20) {
    const X = new Float64Array(T * NI), HH = new Float64Array(T * NH), UU = new Float64Array(T * 2), SS = new Float64Array((T + 1) * NS), LEN = new Float64Array(T);
    const x = new Float64Array(NI), h = new Float64Array(NH), u = new Float64Array(2), g = new Float64Array(N), m = new Float64Array(N), v = new Float64Array(N);
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
    let lessons = 0;
    // What a good flight is: small angle to the wanted attitude, unhurried controls, no needless rate.
    const COST = { angle: 1, soft: .3, nose: .6, rate: .4, pitchRate: .5, hand: .05, pull: .08 };
    function flight() {
      const any = rand() < .5, s = attitude(any ? (rand() * 2 - 1) * Math.PI : gauss() * .4, any ? gauss() * .5 : gauss() * .12);
      s[3] = Math.max(-2, Math.min(2, gauss() * (any ? 1 : .4))); s[4] = gauss() * .12; s[5] = gauss() * .05; s[6] = Math.max(-1, Math.min(1, gauss() * .5)); s[7] = Math.max(-1, Math.min(1, gauss() * .3));
      const want = rand() < .5 ? 0 : (rand() * 2 - 1) * .32, c = Math.cos(want), n = Math.sin(want);
      let loss = 0;
      SS.set(s, 0);
      for (let t = 0; t < T; t++) {
        think(w, s, want, x, h, u);
        X.set(x, t * NI); HH.set(h, t * NH); UU[t * 2] = u[0]; UU[t * 2 + 1] = u[1];
        const x0 = s[0], y0 = s[1], z0 = s[2];
        step(s, u[0], u[1], DT);
        const p = s[3], q = s[4], r = GV * y0, a = x0 + (y0 * r - z0 * q) * DT, b = y0 + (z0 * p - x0 * r) * DT, d = z0 + (x0 * q - y0 * p) * DT;
        LEN[t] = 1 / Math.sqrt(a * a + b * b + d * d);
        SS.set(s, (t + 1) * NS);
        const off = 1 - s[1] * n - s[2] * c;
        loss += COST.angle * (Math.sqrt(2 * off + COST.soft ** 2) - COST.soft) + COST.nose * s[0] * s[0] + COST.rate * p * p + COST.pitchRate * q * q + COST.hand * u[0] * u[0] + COST.pull * u[1] * u[1];
      }
      // Back again. l is the slope of the loss with respect to the state after step t.
      let l0 = 0, l1 = 0, l2 = 0, l3 = 0, l4 = 0, l5 = 0, l6 = 0, l7 = 0;
      for (let t = T - 1; t >= 0; t--) {
        const o = t * NS, e = o + NS, x0 = SS[o], y0 = SS[o + 1], z0 = SS[o + 2], x1 = SS[e], y1 = SS[e + 1], z1 = SS[e + 2], p = SS[e + 3], q = SS[e + 4];
        const k = COST.angle / Math.sqrt(2 * Math.max(0, 1 - y1 * n - z1 * c) + COST.soft ** 2);
        l0 += 2 * COST.nose * x1; l1 -= k * n; l2 -= k * c; l3 += 2 * COST.rate * p; l4 += 2 * COST.pitchRate * q;
        // the unit length
        const f = x1 * l0 + y1 * l1 + z1 * l2, a = (l0 - x1 * f) * LEN[t], b = (l1 - y1 * f) * LEN[t], d = (l2 - z1 * f) * LEN[t], r = GV * y0;
        l3 += DT * (b * z0 - d * y0); l4 += DT * (d * x0 - a * z0);
        const lr = DT * (a * y0 - b * x0);
        l0 = a - DT * b * r + DT * d * q; l1 = b + DT * a * r - DT * d * p + GV * lr; l2 = d - DT * a * q + DT * b * p;
        // angle of attack, pitch rate, roll rate, controls: the reverse order of step()
        l4 += DT * l5; l2 += DT * GV * l5; let l5b = l5 * (1 - DT * LIFT);
        l5b += DT * MA * l4; l7 += DT * ME * l4; l4 *= 1 + DT * MQ; l5 = l5b;
        l6 += DT * LA * l3; l3 *= 1 + DT * LP;
        const g0 = l6 * DT / YOKE + 2 * COST.hand * UU[t * 2], g1 = l7 * DT / YOKE + 2 * COST.pull * UU[t * 2 + 1];
        l6 *= 1 - DT / YOKE; l7 *= 1 - DT / YOKE;
        // the pilot
        const a0 = g0 * (1 - UU[t * 2] ** 2), a1 = g1 * (1 - UU[t * 2 + 1] ** 2), xi = t * NI, hi = t * NH;
        let k0 = 0, k1 = 0, k2 = 0, k3 = 0, k4 = 0, i = 0;
        for (let j = 0; j < NH; j++) {
          const hj = HH[hi + j], gz = (a0 * w[i + 6] + a1 * w[i + 7]) * (1 - hj * hj);
          k0 += gz * w[i]; k1 += gz * w[i + 1]; k2 += gz * w[i + 2]; k3 += gz * w[i + 3]; k4 += gz * w[i + 4];
          g[i] += gz * X[xi]; g[i + 1] += gz * X[xi + 1]; g[i + 2] += gz * X[xi + 2]; g[i + 3] += gz * X[xi + 3]; g[i + 4] += gz * X[xi + 4]; g[i + 5] += gz * X[xi + 5];
          g[i + 6] += a0 * hj; g[i + 7] += a1 * hj; i += 8;
        }
        l0 += 2 * k0; l1 += 2 * k1 * c - k2 * n; l2 += -2 * k1 * n - k2 * c; l3 += .7 * k3; l4 += 3 * k4;
      }
      return loss / T;
    }
    // One lesson: a handful of flights, one step of Adam.
    function lesson(rate) {
      g.fill(0); let loss = 0, norm = 0; lessons++;
      for (let b = 0; b < batch; b++) loss += flight();
      for (let i = 0; i < N; i++) { g[i] /= batch * T; norm += g[i] * g[i]; }
      const k = Math.min(1, .5 / (Math.sqrt(norm) + 1e-12)), a = 1 - Math.pow(.9, lessons), b = 1 - Math.pow(.99, lessons);
      for (let i = 0; i < N; i++) { const e = g[i] * k; m[i] = .9 * m[i] + .1 * e; v[i] = .99 * v[i] + .01 * e * e; w[i] -= rate * (m[i] / a) / (Math.sqrt(v[i] / b) + 1e-7); }
      return loss / batch;
    }
    return { lesson, flight, grad: g };
  }

  // Dice that fall the same way every time, so that the opening is the one that was tested.
  const dice = seed => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  // ---------- School. The student overcorrects. Its lessons start late and gently, so that one sees it get better from swing to swing;
  // once it holds the horizon it goes on learning until it can come home from anywhere.
  const STUDENT = [-.05,-1.025,-.263,-.549,.272,0,-.499,-.128,-.488,-.013,.01,-.743,-.142,0,1.1564,.331,-.168,-.005,-.003,.914,-.001,0,-1.488,.078,-.147,.068,.001,.807,.02,0,-1.0991,.004,.005,-.928,-.322,.229,.033,0,1.2832,-.012,-.03,-.105,-2.517,-.85,-.061,0,-1.2551,.019,-.009,-.247,1.467,.639,-.075,0,1.1647,.063,-.073,1.08,.241,.556,.124,0,.5969,-.123,-4.661,-.001,-.004,-.001,1.169,0,.0033,2.498,.063,-.02,.003,-.02,.991,0,.4003,-1.505,.157,.017,-2.102,.731,.18,0,1.2492,.27,4.438,.005,-.002,.004,1.092,0,.0058,3.045,-.158,0,-1.991,.765,-.201,0,1.0047,-.272,-.116,.077,.002,.551,-.334,0,-.8646,.373,-.046,-.045,-.006,-.093,-.904,0,.552,1.195,-.032,-.004,-.002,.012,-1.103,0,.0008,1.889];
  const SPARE = [-.763,-.31,-1.305,.095,-.13,-.009,-.21,-2.029,-.3,-.392,-.206,-1.02,.341,-.072,1.149,.298,-.215,.437,.012,.668,.158,-.01,-1.213,.181,-.193,.567,.011,.496,.106,-.024,-.912,.11,.125,-2.01,.055,.906,-.081,-.154,2.194,.297,.114,-1.246,-1.909,1.351,-.193,.039,-1.664,-.274,-.564,-.062,.914,.177,-.402,-.003,.789,-1.165,-.917,.847,1.755,-.507,.175,.112,.637,-1.1,-2.742,.055,.819,-.004,.377,.075,-.252,2.086,.257,-.965,.005,.589,.433,-.082,.837,-.971,.008,1.107,-2.3,-1.416,.235,.317,1.491,.843,1.936,.018,-.824,-.036,-.577,-.018,.276,3.031,-.706,.703,-1.785,-.854,-.121,.075,.918,-1.404,-.041,.789,-.037,-.047,-.193,.024,-.68,-.087,.156,-1.239,.068,.74,-.62,-.031,1.181,.144,-.682,-.37,-.03,.299,-.251,-.079,-.065,1.187]; // a pilot that was trained before, for devices that are too slow
  const LESSONS = 720, FIRST = 170, FROM = 1.1995, PACE = 76.756, LEVEL = FROM + FIRST / PACE, PEAK = .013798;
  function school(seed = 17) {
    const w = Float64Array.from(STUDENT), teacher = trainer(w, dice(seed), 16); let n = 0;
    const rate = () => n < FIRST ? Math.min(PEAK, .00005909 * Math.exp(n / 49.01)) : PEAK * (1 - (n - FIRST) / (LESSONS - FIRST)) + .0008;
    return {
      w, get lessons() { return n; },
      // Takes the lessons that are due after t seconds of flight. The later ones may wait when time is up. True once there are none left.
      attend(t, stop = Infinity) { const due = Math.min(LESSONS, t < FROM ? 0 : t < LEVEL ? PACE * (t - FROM) : FIRST + 200 * (t - LEVEL)); while (n < due && (n < FIRST || performance.now() < stop)) { teacher.lesson(rate()); n++; } return n >= LESSONS; },
    };
  }
  // The exam: how many degrees are left, six seconds after an upset? One flight a call, so that it never costs more than a blink.
  const FLIGHTS = 24;
  function exam(w, i) {
    const s = attitude((i * .618 % 1 * 2 - 1) * Math.PI, (i * .414 % 1 * 2 - 1) * 1.1), x = new Float64Array(NI), h = new Float64Array(NH), u = new Float64Array(2); s[3] = (i * .272 % 1 * 2 - 1) * 2;
    for (let k = 0; k < 360; k++) { think(w, s, 0, x, h, u); step(s, u[0], u[1], 1 / 60); }
    return Math.acos(Math.min(1, s[2])) * 180 / Math.PI;
  }

  // Light turbulence, as a roll rate and an angle of attack. The noise passes two slow filters, so the horizon breathes and never jitters.
  const SPEED = [.8, .6], SIZE = [.15, .09];
  function wind(rand) {
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()), a = new Float64Array(4);
    return (dt, force) => {
      for (let i = 0; i < 2; i++) { a[i + 2] += -SPEED[i] * a[i + 2] * dt + Math.sqrt(2 * SPEED[i] * dt) * gauss(); a[i] += SPEED[i] * (force * SIZE[i] * a[i + 2] - a[i]) * dt; }
      return a;
    };
  }

  return { N, NH, NI, T, level, attitude, bank, pitch, think, step, roll, nose, around, trainer, school, exam, dice, FLIGHTS, SPARE, wind };
})();
if (typeof module !== "undefined") module.exports = FLIGHT;
