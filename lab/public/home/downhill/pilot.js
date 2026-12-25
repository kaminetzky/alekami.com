// Where the plane goes: in along the way of the training, round and round over the valley, now and then over the rim,
// wherever a hand asks it to go, and always downhill again.
import { height, toGround } from "./land.js";
import { UNIT, KNOT, CIRCLE, takeOff, fly } from "./flight.js";

export function hire({ ground, relief, turn, xy }) {
  const over = (x, z) => height(ground, x / UNIT, z / UNIT) * relief * UNIT, HOME = { x: 0, z: 0, wide: CIRCLE.radius, speed: CIRCLE.speed, above: 62, height: over };
  // The way in: the direction in which the training lay from its end, from its first big steps on, at shrinking distances.
  const far = i => Math.hypot(...xy[i]), route = [1.08, .93, .78, .63, .5].map((r, n) => { let i = 1; while (i < xy.length - 1 && far(i) > .45 - n * .09) i++; const [x, z] = toGround(...xy[i], turn), l = Math.hypot(x, z) / r / UNIT; return { x: x / l, z: z / l }; });
  const me = { plane: null, trail: [], phase: "", now: 0, held: null };
  let since = 0, side = 1.1, way = 0, crumb = 0, brisk = false;
  const enter = p => { me.phase = p; since = me.now; if (p !== "back") brisk = false; }, out = p => Math.hypot(p.x, p.z);

  me.arrive = () => { // over the ridge, from where the training starts
    const [a, b] = route, dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz); way = 0; me.trail = [];
    me.plane = takeOff(a.x - dx / l * 50, Math.max(over(a.x, a.z), ...route.map(q => over(q.x, q.z)), over(a.x - dx / l * 50, a.z - dz / l * 50)) + 58, a.z - dz / l * 50, Math.atan2(dx, dz), 72 * KNOT); me.plane.climb = -1.5; enter("arrive");
    for (let i = 60; i > 0; i--) me.trail.push([me.plane.x - dx / l * i * 4.4, me.plane.y + i * .18, me.plane.z - dz / l * i * 4.4]);
  };
  me.settle = () => { // already there, half a round flown
    me.trail = []; me.plane = takeOff(-CIRCLE.radius, over(0, 0) + 62, 0, Math.PI, CIRCLE.speed); me.plane.bank = -CIRCLE.bank; me.plane.side = -1; enter("home");
    for (let i = 0; i < 60 * 13; i++) me.step(1 / 60, true);
  };
  function aim() {
    const p = me.plane, at = me.held;
    if (at) return { ...at, wide: 105, steep: 55, speed: (Math.hypot(at.x - p.x, at.z - p.z) > 330 ? 95 : 68) * KNOT, above: 85, height: over };
    if (me.phase === "arrive") {
      while (way < route.length - 1 && Math.hypot(route[way].x - p.x, route[way].z - p.z) < 90) way++;
      if (out(p) < CIRCLE.radius * 1.12 || me.now - since > 16) enter("home");
      return { ...HOME, ...(way < route.length - 1 && { ...route[way], wide: 40 }), down: true, speed: (way < 3 ? 72 : 60) * KNOT };
    }
    if (me.phase === "out") { // over the rim, for the view
      if (out(p) > 1.45 * UNIT || me.now - since > 22) enter("back");
      return { x: 2.1 * UNIT * Math.sin(side), z: (.75 + 1.3 * Math.cos(side)) * UNIT, wide: 140, speed: 72 * KNOT, above: 62, height: over };
    }
    if (me.phase === "home" && me.now - since > 115) { side += 2.4; enter("out"); }
    if (me.phase === "back" && out(p) < CIRCLE.radius * 1.3) enter("home");
    return { ...HOME, steep: brisk ? 52 : 42, speed: (out(p) > 270 ? (Math.abs(p.bank) > .5 ? 64 : 80) : 55) * KNOT };
  }
  let haste = 1;
  me.step = (dt, quick) => {
    if (!quick) me.now += dt;
    // A hand is impatient: while it leads the plane, and on the way back, time runs almost three times as fast. Bank, speed and radius stay true.
    haste += ((me.held || brisk ? 2.8 : 1) - haste) * Math.min(1, dt * 3); dt *= haste;
    fly(me.plane, aim(), dt);
    if ((crumb += dt) > .12) { crumb = 0; me.trail.push([me.plane.x, me.plane.y, me.plane.z]); if (me.trail.length > 215) me.trail.shift(); }
  };
  me.hold = (x, z) => { me.held = { x: x * UNIT, z: z * UNIT }; me.plane.side = 0; };
  me.release = () => { me.held = null; me.plane.side = 0; enter("back"); brisk = true; };
  return me;
}
