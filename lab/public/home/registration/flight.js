// The airplane that carries the camera: a coordinated turn, a path that bends with the load, a yoke, and an autopilot
// that follows the road to the west. Feet, seconds, radians. u: west along the road, v: north of it, psi: right of west.
const FLIGHT = (function () {
  const G = 32.17, V = 253, MILE = 5280, ALPHA = .07, KEEP = 128, DT = 1 / 60;       // 150 knots
  const BANK = .2, ROLL = .13;                                       // the shallow S: at most 11.5 degrees, entered gently
  const lim = (x, m) => x > m ? m : x < -m ? -m : x;
  function plane(height, rand = Math.random) {
    const p = { u: 0, v: 0, h: height, psi: 0, phi: 0, gam: 0, n: 1, home: height, road: 0, aside: 0, t: 0, next: 1e9, left: 0, away: false, run: 0, stick: null };
    const log = new Float64Array(KEEP * 7); let at = 0;
    // What the camera sees, kept for a second or two, because each plate looks through it a little later.
    const note = () => { const a = ALPHA * (p.n - 1), o = at * 7; log[o] = p.u; log[o + 1] = p.v; log[o + 2] = p.h; log[o + 3] = p.psi; log[o + 4] = p.phi; log[o + 5] = p.gam + a * Math.cos(p.phi); log[o + 6] = a; };
    for (at = 0; at < KEEP; at++) note(); at = KEEP - 1;
    // At first the land is a print and stands still. Then it begins to move, within two seconds, and soon comes the first S, to the
    // right: that way the inks come further apart.
    p.go = () => { if (p.away) return; p.away = true; p.next = p.t + 2.3; };
    p.step = () => {
      p.t += DT; if (p.away) p.run = Math.min(1, p.run + DT / 2.2);
      const V1 = V * p.run * p.run * (3 - 2 * p.run);
      let bank, climb, rate, soft;
      if (p.stick) {
        // Hands on: the yoke asks for a bank and a climb, up to 50 and 13 degrees.
        bank = p.stick[0] * .87; climb = p.stick[1] * .23; rate = 1.4; soft = .13;
        const room = climb > 0 ? (p.home * 2 - p.h) / p.home : (p.h - p.home * .55) / p.home * 2.5;
        climb *= Math.max(0, Math.min(1, room * 2));
        p.road = Math.round(p.v / MILE) * MILE; p.aside = 0; p.next = p.t + 12; p.go();
      } else {
        // Hands off: back to the nearest road, and now and then a shallow S across it.
        if (p.t > p.next) { p.aside = p.aside ? 0 : (rand() < p.left ? -1 : 1) * (260 + 100 * rand()); p.left = .5; p.next = p.t + (p.aside ? 8 : 16 + 12 * rand()); }
        const off = p.v - p.road - p.aside, want = lim(-off / 2400, .5), turn = Math.atan2(Math.sin(want - p.psi), Math.cos(want - p.psi));
        const calm = Math.abs(off) < 420 && Math.abs(p.psi) < .2;
        bank = lim(2.4 * turn, calm ? BANK : .42); climb = lim((p.home - p.h) / (V * 7), .1); rate = calm ? ROLL : .45; soft = .35;
      }
      p.phi += lim((bank - p.phi) / soft, rate) * DT;
      const n = Math.max(.3, Math.min(2.3, 1 / Math.cos(p.phi) + lim(V / G * (climb - p.gam) * 1.3, .75)));
      p.n += (n - p.n) * DT / .22;
      p.gam += G / V * (p.n * Math.cos(p.phi) - Math.cos(p.gam)) * DT;
      p.psi += G / V * p.n * Math.sin(p.phi) / Math.cos(p.gam) * DT;
      if (p.psi > Math.PI) p.psi -= 2 * Math.PI; if (p.psi < -Math.PI) p.psi += 2 * Math.PI;
      p.u += V1 * Math.cos(p.gam) * Math.cos(p.psi) * DT; p.v += V1 * Math.cos(p.gam) * Math.sin(p.psi) * DT; p.h += V * Math.sin(p.gam) * DT;
      at = (at + 1) % KEEP; note();
    };
    // Another window shape needs another height.
    p.rescale = k => { p.h *= k; for (let i = 0; i < KEEP; i++) log[i * 7 + 2] *= k; };
    // The state `ago` seconds back, between two notes.
    p.seen = (ago, out) => {
      const k = Math.min(KEEP - 2, ago / DT), i = Math.floor(k), f = k - i, a = (at - i + KEEP) % KEEP * 7, b = (at - i - 1 + KEEP) % KEEP * 7;
      for (let j = 0; j < 7; j++) { let d = log[b + j] - log[a + j]; if (j === 3) d = Math.atan2(Math.sin(d), Math.cos(d)); out[j] = log[a + j] + d * f; }
      return out;
    };
    return p;
  }
  return { plane, DT, V, MILE };
})();
if (typeof module !== "undefined") module.exports = FLIGHT;
