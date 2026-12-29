// Where the plane goes: in over the ridge from where the training began, down into the valley, round and round over the lowest
// ground, now and then over the rim, wherever a hand asks it to go, and always downhill again.
import { height, smooth } from "./land.js";
import { UNIT, KNOT, CIRCLE, circleOf, takeOff, fly, tail } from "./flight.js";

const LONG = 345;                                           // metres of the way in, ten seconds
export function hire({ ground, turn, view: { relief, ring } }) {
  const over = (x, z) => height(ground, x / UNIT, z / UNIT) * relief * UNIT, HOME = { x: 0, z: 0, wide: CIRCLE.radius, speed: CIRCLE.speed, height: over, steep: 34, level: 0 };
  for (let a = 0; a < 6.3; a += .1) HOME.level = Math.max(HOME.level, over(Math.sin(a) * CIRCLE.radius, Math.cos(a) * CIRCLE.radius) + 26); // one height for the whole round
  // The way in is one long turn to the right with 12 degrees of bank that runs into the circle over the valley. It begins in the
  // direction in which the training began: on the sheet of weights that is the first axis.
  const first = Math.atan2(Math.cos(turn), -Math.sin(turn)), wide = circleOf(66 * KNOT, 12); let join = 0, way = null;
  for (let a = -1, best = 9; a < 3; a += .01) { const w = route(a), off = Math.abs(Math.atan2(Math.sin(w.from - first), Math.cos(w.from - first))); if (off < best) { best = off; join = a; way = w; } }
  function route(a) { const k = CIRCLE.radius - wide, x = Math.sin(a) * k, z = Math.cos(a) * k, b = a - LONG / wide, sx = x + Math.sin(b) * wide, sz = z + Math.cos(b) * wide; return { x, z, sx, sz, course: b + Math.PI / 2, from: Math.atan2(sx, sz) }; }

  const me = { plane: null, trail: [], phase: "", now: 0, held: null, arriving: -1 };
  let since = 0, side = .12, crumb = 0, brisk = false;
  const enter = p => { me.phase = p; since = me.now; if (p !== "back") brisk = false; if (p !== "arrive") me.arriving = -1; }, out = p => Math.hypot(p.x, p.z);
  const left = p => { const a = join - Math.atan2(p.x - way.x, p.z - way.z); return Math.atan2(Math.sin(a), Math.cos(a)) * wide; }; // metres still to fly on the way in

  me.arrive = () => { // high over the ridge, in front of the last light
    let high = HOME.level + 132; for (let s = 0; s <= 1; s += .05) { const b = join - (1 - s) * LONG / wide; high = Math.max(high, over(way.x + Math.sin(b) * wide, way.z + Math.cos(b) * wide) + 48 + 132 * s); }
    const p = me.plane = takeOff(way.sx, high, way.sz, way.course, 70 * KNOT); p.climb = -12.5; p.bank = Math.PI / 15; p.side = 1; me.arriving = 0; me.trail = []; enter("arrive");
    const low = tail(p, 2.5)[1]; for (let i = 70; i > 0; i--) { const b = join - (LONG + 12.4 + i * 4.3) / wide; me.trail.push([way.x + Math.sin(b) * wide, low + i * 1.35, way.z + Math.cos(b) * wide]); }
  };
  me.settle = () => { // already there, half a round flown
    me.trail = []; const p = me.plane = takeOff(-CIRCLE.radius, HOME.level, 0, 0, CIRCLE.speed); p.bank = CIRCLE.bank; p.side = 1; enter("home");
    for (let i = 0; i < 60 * 38; i++) me.step(1 / 60, true);
  };
  function aim() {
    const p = me.plane, at = me.held, t = me.now - since;
    if (at) return { ...at.round, wide: 105, steep: 50, speed: (Math.hypot(at.round.x - p.x, at.round.z - p.z) > 330 ? 90 : 68) * KNOT, above: 60, up: 24, height: over };
    if (me.phase === "arrive") {
      const l = left(p); me.arriving = Math.max(me.arriving, Math.min(1, 1 - l / LONG)); if (l < 26 || t > 16) enter("home");
      return { x: way.x, z: way.z, wide, steep: 20, speed: (l > 130 ? 68 : 56) * KNOT, height: over, sink: [HOME.level, Math.max(2.5, l / p.speed)] };
    }
    if (me.phase === "home" && t > 150) { side = -side; enter("climb"); }
    if (me.phase === "climb") { if (t > 13) enter("out"); return { ...HOME, level: HOME.level + 125 }; }
    if (me.phase === "out") { // over the rim on the far side, for the view
      if (out(p) > .9 * UNIT || t > 20) enter("back");
      return { x: 1.9 * UNIT * Math.sin(side), z: 1.9 * UNIT * Math.cos(side), wide: 100, steep: 40, speed: 60 * KNOT, above: 70, up: 16, height: over };
    }
    if (me.phase === "back" && out(p) < CIRCLE.radius * 1.25) enter("home");
    return { ...HOME, up: 20, clear: me.phase === "back" ? 45 : 22, steep: me.phase === "back" ? 42 : 34, speed: (out(p) > 270 ? 64 : 55) * KNOT };
  }
  let haste = 1;
  me.step = (dt, quick) => {
    if (!quick) me.now += dt;
    // A hand is impatient: while it leads the plane, and on the way back, time runs a little faster. Bank, speed and radius stay true.
    haste += ((me.held || brisk ? 1.7 : 1) - haste) * Math.min(1, dt * 3); dt *= haste;
    fly(me.plane, aim(), dt);
    if ((crumb += dt) > .12) { crumb = 0; me.trail.push(tail(me.plane, 2.5)); if (me.trail.length > 215) me.trail.shift(); }
  };
  // The place whose weights the paper shows: under the plane, or under the hand, which it reaches in half a second. Both stay inside the ring
  // of view.js, however far out the plane is. When the hand has let go the name does not wait for the plane: on its way home, and there,
  // it counts as near, so the letters are whole again after less than two seconds.
  let grip = 0, calm = 0; const pull = { x: 0, z: 0 }, under = { x: 0, z: 0 };
  me.paper = dt => {
    const p = me.plane, h = me.held; calm = Math.max(0, Math.min(1, calm + (brisk || me.phase === "home" ? dt : -dt) / .4)); const near = Math.min(1, (ring + (.46 - ring) * calm) * UNIT / (Math.hypot(p.x, p.z / 1.1) + 1)); grip = Math.max(0, Math.min(1, grip + (h ? dt / .45 : -dt / 1.5))); const g = smooth(0, 1, grip) ** .45; // near the valley little changes, so it leaves it and comes back to it quickly
    if (h) { const k = grip < .1 ? 1 : 1 - Math.exp(-dt / .07); pull.x += (h.x - pull.x) * k; pull.z += (h.z - pull.z) * k; }
    under.x = p.x * near + (pull.x - p.x * near) * g; under.z = p.z * near + (pull.z - p.z * near) * g; return under;
  };
  me.hold = (x, z, side, deep) => { if (!me.held) me.arriving = -1; me.held = { x: x * UNIT, z: z * UNIT, round: { x: side * UNIT, z: deep * UNIT } }; me.plane.side = 0; };
  me.release = () => { me.held = null; me.plane.side = 0; enter("back"); brisk = true; };
  return me;
}
