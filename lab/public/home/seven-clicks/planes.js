// The traffic: one pilot who flies circuits at dusk. The airplane comes in under us, down three degrees to the runway in use, touches
// down, rolls, opens the throttles and climbs away into the sunset. A new one comes every 80 seconds or so. Pure.
const GLIDE = Math.tan(3 * Math.PI / 180), RAD = Math.PI / 180;

// run: the runway, ahead of us. craft: u: how much smaller this airport is than a real one, down: where it touches down, big: how much
// larger than life the airplane is drawn, near and at the threshold. seed: random numbers.
export function traffic({ run, F }, seed = Math.random) {
  const { u, down, big } = F.craft, V = 69 * u, planes = [], half = 1 / 60; let next = Infinity;       // 69 m/s are 134 knots
  // Where on the ground an airplane that is s metres past the threshold is seen, from our resting place.
  const y = s => run.y0 + run.ty * s, screen = p => F.hy + F.f * (F.h - p.z) / y(p.s);
  const height = s => { const over = (down - s) * GLIDE, r = 1.6 * u; return over > 40 * r ? over : r * Math.log(1 + Math.exp(over / r)); };       // the glide path, with a round flare at its lower end
  const at = sy => { let a = 150 - run.y0, b = down; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (screen({ s: m, z: height(m) }) > sy) a = m; else b = m; } return a; };
  function add(sy) { planes.push({ s: at(sy), v: V, z: 0, climb: 0, t: 0, ground: 0, beat: seed(), phase: seed() * 6.28, pitch: 2.5 * RAD, state: 0 }); const p = planes[planes.length - 1]; p.z = height(p.s); return p; }
  function step(p, dt) {
    p.t += dt; p.beat += dt; let pitch = 2.5;
    if (p.state === 0) { p.s += p.v * dt; p.z = height(p.s); if (p.s > down - 170 * u) pitch = 4.8; if (p.s > down + 30 * u) { p.state = 1; p.fall = p.z; } }                           // final and flare
    else if (p.state === 1) { p.ground += dt; p.z = p.fall * Math.exp(-p.ground * 3); pitch = p.ground < 1.2 ? 4 : 0; p.v += (p.ground < 3.2 ? -2.6 : 2.7) * u * dt; p.s += p.v * dt; if (p.ground > 3.2 && p.v > 70 * u) { p.state = 2; } }  // rolls, brakes a little, opens up
    else { pitch = 11; p.v = Math.min(80 * u, p.v + 1.1 * u * dt); p.climb += ((p.pitch > 7 * RAD ? 11 * u : 0) - p.climb) * (1 - Math.exp(-dt / 2.2)); p.z += p.climb * dt; p.s += p.v * dt; }        // climbs away
    p.pitch += (pitch * RAD - p.pitch) * (1 - Math.exp(-dt / 1.1));
  }
  return {
    planes, height, at, screen, add, y,
    // The one that is on its way to the runway, if there is one.
    get final() { return planes.find(p => p.state === 0); },
    // wait: seconds until the next one, sooner than planned
    call(wait) { next = Math.min(next, wait); },
    // open: whether another one may set out
    run(dt, open = true) {
      for (const p of planes) for (let n = Math.ceil(dt / half), h = dt / n; n--;) step(p, h);
      while (planes.length && y(planes[0].s) > 26000 * u) planes.shift();
      if (next === Infinity && open) next = 74 + 16 * seed();
      next -= dt; if (next <= 0 && open && planes.length < 2 && !planes.some(p => p.state < 2)) { next = Infinity; return add(F.H + 46); }
    },
    // Place, attitude and size of an airplane, and how strong its lights are.
    see(p) {
      const w = p.state === 1 ? 0 : Math.min(1, Math.abs(p.z) / (20 * u)), a = p.t * .43 + p.phase, drift = 1.7 * u * w * Math.sin(a), bank = w * (1.7 * Math.sin(a) + .5 * Math.sin(a * 2.3)) * RAD, near = Math.min(1, Math.max(0, (down - p.s) / (down - at(F.H * F.craft.from))));
      const size = big[1] + (big[0] - big[1]) * near * near * (3 - 2 * near), x = run.x0 + run.tx * p.s + run.ty * drift, Y = run.y0 + run.ty * p.s - run.tx * drift, far = Math.min(1, Math.max(0, (26000 * u - Y) / (9000 * u)));
      return { x, y: Y, z: p.z + 3.4 * size, turn: -Math.atan2(run.tx, run.ty), pitch: p.pitch, bank, size, far, on: p.state === 2 ? Math.max(0, 1 - p.climb / (6 * u)) : 1 };
    },
  };
}
