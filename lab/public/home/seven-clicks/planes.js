// The traffic. Airliners cross the plain from the right at 1,500 ft, turn left onto the final at 24 degrees of bank, come down a 3 degree
// glide path over the far end of the runway in use, touch down, brake, turn off to the apron and go dark. None sets out that would find the runway dark. True speeds, never more than two at once, never two on the runway. Pure.
import { route, C, K } from "./airport.js";
import { project } from "./view.js";

const GLIDE = Math.tan(3 * Math.PI / 180), DOWN = 360, HALF = 18;                          // metres: where it touches down, half its span
const FAST = 69, ROLL = 11, TAXI = 7.5, FIRST = -1650, LEVEL = 457, R = 1100, TURN = 1.8;           // m/s and m/s2. 69 m/s are 134 knots

export function traffic({ run, way, cam }, seed = Math.random) {
  // The final is as long as it can be while whoever is on the way to it stays below the horizon, where an airplane at 1,500 ft belongs.
  let join = 3800, far = 0; const p = {}, seen = s => { const q = place(s); return project(cam, q.x, q.y, height(s), p); };
  // From the far threshold along the runway to the turn-off, then to a stand. s counts metres from the threshold, less than 0 on final.
  const d = [-run.tx, -run.ty], path = route([[run.x1, run.y1], ...way], 45, 4), end = path[path.length - 1].s;
  const exit = Math.hypot(way[0][0] - run.x1, way[0][1] - run.y1), planes = [];
  // Brakes as hard as the runway asks for, so that it is slow before the turn-off.
  const brake = Math.max(1.8, (FAST ** 2 - ROLL ** 2) / 2 / (exit - 100 - DOWN));
  function place(s) {
    if (s >= 0) return path[Math.min(path.length - 1, Math.round(s / 4))];
    // l: to the left of whoever lands. a: how much of the turn is still to be flown, b: what is left of the leg before it
    const l = [-d[1], d[0]], a = Math.min(TURN, Math.max(0, -s - join) / R), b = Math.max(0, -s - join - R * TURN), c = Math.cos(a), n = Math.sin(a), at = i => (-Math.min(-s, join) - R * n - b * c) * d[i] + (R * (1 - c) + b * n) * l[i];
    return { x: run.x1 + at(0), y: run.y1 + at(1), tx: d[0] * c - l[0] * n, ty: d[1] * c - l[1] * n };
  }
  // The glide path, a round flare at its lower end, and level flight before it.
  function height(s) { const z = 2.4 * Math.log(1 + Math.exp((DOWN - 40 - s) * GLIDE / 2.4)); return z < 300 ? z : LEVEL - 30 * Math.log(1 + Math.exp((LEVEL - z) / 30)); }
  const low = () => { for (let s = -join; s > -17000; s -= 500) if (seen(s).x < cam.W && p.y < cam.horizon + .03 * cam.H) return true; }; while (join > 1200 && low()) join -= 100;
  for (far = -join - R * 2; far > -17000 && seen(far).x < cam.W + 40;) far -= 100;
  const add = s => planes.push({ s, v: FAST, off: 0, beat: seed() * 9 });
  add(FIRST); add(far);
  return {
    planes, end, exit, place, height, join, far,
    // left: for how many more seconds the runway is lit
    run(dt, left) {
      for (const p of planes) {
        const togo = end - p.s, want = p.s < DOWN ? FAST : Math.min(p.s < exit - 90 ? ROLL : TAXI, Math.sqrt(Math.max(0, .7 * togo)));
        p.v = Math.max(want, p.v - brake * dt); p.s += p.v * dt; p.beat += dt; if (togo < 1) p.off += dt;
      }
      if (planes[0]?.off > 9) planes.shift();
      if (left > 130 - far / FAST && planes.length < 2 && (!planes[0] || planes[0].s > 0)) add(far);
    },
    // The lamps as somebody at eye sees them. Red on the left wing, green on the right, each from the nose to 110 degrees with a little
    // overlap ahead, white astern. beams: the pools of light in front of the nose, two times x, y, direction and strength.
    lamps(eye, still, out, beams) {
      beams.fill(0);
      planes.forEach((p, n) => {
        const q = place(p.s), up = p.s < exit ? height(p.s) : 0, z = 4 + up, lx = -q.ty, ly = q.tx, ex = eye[0] - q.x, ey = eye[1] - q.y, side = Math.atan2(ex * lx + ey * ly, ex * q.tx + ey * q.ty) * 180 / Math.PI;
        const see = (a, b) => ramp((side - a) / 10 + 1) * ramp((b - side) / 10 + 1), on = ramp(6 - p.off * 1.5) * ramp((p.s - far) / 200), engine = ramp(4 - p.off), ahead = Math.max(0, Math.cos(side * Math.PI / 180)), front = ramp((exit - p.s) / 60);
        const lamp = (a, c, h, col, i) => { if (i > .004) out.push({ x: q.x + q.tx * a + lx * c, y: q.y + q.ty * a + ly * c, z: z + h, ax: 0, ay: 0, f: col, b: col, i, o: 1, k: K.always, r: .5 }); };
        // Landing lights at the roots of the wings until it leaves the runway, then a small taxi light at the nose.
        for (const c of [-4.5, 4.5]) lamp(-2, c, 0, C.white, on * front * (.35 + 3.4 * ahead ** 3));
        lamp(14, 0, 0, C.white, on * (1 - front) * .7 * ahead * ramp(2 - p.off * 2));
        lamp(-2, HALF, 1, C.red, 1.3 * on * see(-10, 110)); lamp(-2, -HALF, 1, C.green, 1.3 * on * see(-110, 10)); lamp(-18, 0, 2, C.white, on * .7 * (1 - see(-110, 110)));
        beams.set([q.x, q.y, Math.atan2(q.ty, q.tx), on * front * ramp(1.15 - up / 60)], n * 4);
        if (!still) return;
        const t = p.beat % 1.15, flash = Math.exp(-t / .04) + (t > .16 ? Math.exp(-(t - .16) / .04) : 0);
        for (const c of [-HALF, HALF]) lamp(-3, c, 1, C.white, 6 * front * flash);
        lamp(-3, 0, 5, C.red, engine * 2 * Math.exp(-((((p.beat % 1.3) - .5) / .07) ** 2)));
      });
    },
  };
}
const ramp = x => Math.min(1, Math.max(0, x));
