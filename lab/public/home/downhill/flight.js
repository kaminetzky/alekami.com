// A touring motor glider: 16 metres of wing, white, and a glide of 1 in 20 when its engine idles. Metres, seconds, radians.
// x to the right, z away from the eye, y up. Course 0 flies away from the eye, a positive bank is a turn to the right.
export const UNIT = 300;                                   // metres in one unit of the ground
export const KNOT = .5144;                                  // metres a second
const G = 9.81, RELIEF = 3.3, RAD = Math.PI / 180;
export const CIRCLE = { speed: 55 * KNOT, bank: 30 * RAD };  // the slow turn over the valley: 142 m of radius, 31 s for one round
export const circleOf = (speed, degrees) => speed ** 2 / (G * Math.tan(degrees * RAD)); // the radius of a turn
CIRCLE.radius = circleOf(CIRCLE.speed, 30);
const wrap = a => a - 2 * Math.PI * Math.round(a / 2 / Math.PI), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function takeOff(x, y, z, course, speed) { return { x, y, z, course, speed, bank: 0, roll: 0, climb: 0, side: 0, t: 0 }; }
// goal: { x, z, wide, speed, above, height(x, z) } fly to that place and circle it at `wide` metres, `above` metres over the ground.
export function fly(p, goal, dt) {
  const steep = (goal.steep || 42) * RAD;
  const dx = goal.x - p.x, dz = goal.z - p.z, far = Math.hypot(dx, dz) + 1e-6, bearing = Math.atan2(dx, dz), R = goal.wide;
  // Which way round: the side on which the place already lies. Decided from afar, then kept.
  const off = wrap(bearing - p.course); if (!p.side || far > R * 2.5) p.side = off < 0 ? -1 : 1;
  // Far away the wanted course points past the place at the distance of the circle, close to it along the circle.
  const lead = far > R ? Math.asin(R / far) : Math.PI / 2 + (R - far) / R * .9, want = wrap(bearing - p.side * lead - p.course);
  const hold = p.side * Math.atan(p.speed ** 2 / G / R) * clamp(2.6 - far / R * 1.6, 0, 1);
  const bank = clamp(hold + want * 1.5, -steep, steep);
  // Long wings roll slowly: at most 22 degrees a second, and they take their time to start and to stop.
  const roll = clamp((bank - p.bank) * 1.6, -22 * RAD, 22 * RAD); p.roll += clamp(roll - p.roll, -60 * RAD * dt, 60 * RAD * dt); p.bank += p.roll * dt;
  p.speed += clamp((goal.speed - p.speed) * .35, -1.6, 1.8) * dt;
  p.course += G * Math.tan(p.bank) / p.speed * dt;
  // Height: over the ground here and for the next seconds. The land is drawn steep, like a relief map, 3.3 times as high as it is wide,
  // so the climb is too: 13 metres a second here are the 4 that such an aeroplane has, and the 13 of the way down are the 4 of a glide with
  // the air brakes half out. goal.sink: [height, seconds], a steady descent that
  // arrives at that height at that time. goal.level: fly at that height. goal.up: a steeper climb, for
  // a moment, out of the speed that it has.
  const sx = Math.sin(p.course), cz = Math.cos(p.course), turn = G * Math.tan(p.bank) / p.speed / 2; let ground = 0;
  for (const t of [0, 1.5, 3, 5, 7]) ground = Math.max(ground, goal.height(p.x + Math.sin(p.course + turn * t) * p.speed * t, p.z + Math.cos(p.course + turn * t) * p.speed * t) - t * 5);
  const keep = (Math.max(goal.level || 0, ground + (goal.above || goal.clear || 22)) - p.y) * .4, rate = clamp(goal.sink ? Math.max(keep, (goal.sink[0] - p.y) / goal.sink[1]) : keep, -14, goal.up || 13); p.climb += clamp(rate - p.climb, -5 * dt, 9 * dt);
  p.x += sx * p.speed * dt; p.z += cz * p.speed * dt; p.y += p.climb * dt; p.t += dt;
}

// ---------- What it looks like. Nose, right wing, up, in metres: a low wing with a slight dihedral, a cabin for two, a slim boom, a T tail.
const mirror = q => q.map(([a, b, c]) => [a, -b, c]), both = q => [...q, ...mirror(q).reverse()];
const WING = [[[.56, 0, -.38], [.42, 4.6, -.16], [-.62, 4.6, -.16], [-.86, 0, -.38]], [[.42, 4.6, -.16], [.12, 8.1, .06], [-.42, 8.1, .06], [-.62, 4.6, -.16]]];
// Groups of flat shapes. Each has a middle, by which the groups are put in order from far to near. 1: lies flat, .5: stands upright, -1: glass, seen from above only.
const GROUPS = [
  { at: [-.1, 4, -.2], parts: WING.map(q => [q, 1]) }, { at: [-.1, -4, -.2], parts: WING.map(q => [mirror(q), 1]) },
  { at: [-.4, 0, .1], body: true, parts: [
    [both([[2.4, .04, 0], [2.05, .3, .04], [1.2, .5, .1], [-.5, .5, .1], [-1.7, .22, .16], [-4.7, .1, .16]]), 1],
    [[[2.4, 0, 0], [2.05, 0, .22], [1.35, 0, .34], [.6, 0, .8], [-.55, 0, .7], [-1.7, 0, .36], [-4.7, 0, .26], [-4.7, 0, .06], [-1.6, 0, -.24], [.2, 0, -.5], [1.6, 0, -.46], [2.1, 0, -.24]], .5],
    [[[1.3, 0, .36], [.58, 0, .8], [-.5, 0, .7], [-.4, 0, .34], [1.1, 0, .24]], -.5], [both([[1.3, .22, .4], [.6, .3, .78], [-.5, .26, .68]]), -1]] },
  { at: [-4.5, 0, .8], parts: [[[[-3.9, 0, .2], [-4.5, 0, 1.45], [-5.2, 0, 1.45], [-4.9, 0, .05]], .5]] },
  { at: [-4.7, 0, 1.5], parts: [[both([[-4.35, 0, 1.45], [-4.6, 1.6, 1.47], [-5.05, 1.6, 1.47], [-5.2, 0, 1.45]]), 1]] },
];
// Position lights as the rules want them: red on the left wing tip, green on the right, each from dead ahead to 110 degrees, white behind.
const LIGHTS = [[-8.15, .06, "#ff5148", a => a < 0 && a > -110 * RAD], [8.15, .06, "#38e08a", a => a > 0 && a < 110 * RAD]];

// How steep the nose is drawn, and the place of the tail, where the trail begins.
export const pitchOf = p => Math.atan2(p.climb / RELIEF, p.speed) + (p.speed < 32 ? .05 : .02);
export const tail = (p, size) => { const a = pitchOf(p), l = 5 * size, c = Math.cos(a) * l; return [p.x - Math.sin(p.course) * c, p.y - Math.sin(a) * l, p.z - Math.cos(p.course) * c]; };
// project([x, y, z] in metres) gives [x, y, pixels per metre]. size: how much larger than life it is drawn.
export function draw(ctx, p, project, eye, size, flash) {
  const sc = Math.sin(p.course), cc = Math.cos(p.course), pitch = pitchOf(p), sp = Math.sin(pitch), cp = Math.cos(pitch), sb = Math.sin(p.bank), cb = Math.cos(p.bank);
  const nose = [sc * cp, sp, cc * cp], right0 = [cc, 0, -sc], up0 = [-sc * sp, cp, -cc * sp], right = right0.map((v, i) => v * cb - up0[i] * sb), up = up0.map((v, i) => v * cb + right0[i] * sb);
  const place = ([a, b, c]) => [0, 1, 2].map(i => [p.x, p.y, p.z][i] + (nose[i] * a + right[i] * b + up[i] * c) * size), at = q => project(place(q));
  const see = [eye[0] - p.x, eye[1] - p.y, eye[2] - p.z], l = Math.hypot(...see), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], above = dot(up, see) / l, beside = Math.abs(dot(right, see)) / l;
  const far = g => Math.hypot(...place(g.at).map((v, i) => v - eye[i])), tint = ([a, b, c], k) => `rgb(${[a, b, c].map((v, i) => Math.round(v + ([255, 248, 238][i] - v) * k))})`;
  const shape = (q, colour) => { ctx.fillStyle = ctx.strokeStyle = colour; ctx.lineWidth = .4; ctx.beginPath(); q.forEach((v, i) => { const s = at(v); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); }); ctx.closePath(); ctx.fill(); ctx.stroke(); };
  for (const g of GROUPS.map(g => [far(g), g]).sort((a, b) => b[0] - a[0]).map(g => g[1])) {
    const parts = g.body && beside > Math.abs(above) ? [g.parts[0], g.parts[1], g.parts[2]] : g.body ? [g.parts[1], g.parts[2], g.parts[0], g.parts[3]] : g.parts;
    // Upper sides catch the last of the sky, sides stand in half light, lower sides lie in the violet of the land.
    for (const [q, kind] of parts) { if (kind === -1 && above < 0) continue; shape(q, kind < 0 ? "#53295a" : kind === 1 ? tint([196, 152, 182], above > 0 ? 1 : 0) : tint([196, 152, 182], .6)); }
  }
  const aside = Math.atan2(dot(right, see), dot(nose, see)), dotAt = (v, r, c, a) => { const s = at(v); ctx.globalAlpha = a; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; };
  for (const [b, c, colour, seen] of LIGHTS) { if (seen(aside)) { dotAt([-.1, b, c], 1.25, colour, 1); dotAt([-.1, b, c], 2.6, colour, .28); } if (flash) { dotAt([-.1, b, c], 1.5, "#ffffff", 1); dotAt([-.1, b, c], 4, "#ffffff", .3); } }
  if (Math.abs(aside) > 110 * RAD) dotAt([-5.2, 0, 1.4], 1.1, "#ffffff", 1);
}
