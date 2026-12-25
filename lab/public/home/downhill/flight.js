// A touring motor glider: 16 metres of wing, white, and a glide of 1 in 20 when its engine idles. Metres, seconds, radians.
// x to the right, z away from the eye, y up. Course 0 flies away from the eye, a positive bank is a turn to the right.
export const UNIT = 300;                                   // metres in one unit of the ground
export const KNOT = .5144;                                  // metres a second
const G = 9.81, RELIEF = 2.5, RAD = Math.PI / 180;
export const CIRCLE = { speed: 55 * KNOT, bank: 30 * RAD };  // the slow turn over the valley: 142 m of radius, 31 s for one round
CIRCLE.radius = CIRCLE.speed ** 2 / (G * Math.tan(CIRCLE.bank));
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
  // Height: over the ground here and for the next seconds. The land is drawn steep, like a relief map, two and a half times as high
  // as it is wide, so the climb is too: 11 metres a second here are the 4.5 that such an aeroplane has. The way down stays gentle.
  const sx = Math.sin(p.course), cz = Math.cos(p.course); let ground = 0; for (const t of [0, 2, 4, 7]) ground = Math.max(ground, goal.height(p.x + sx * p.speed * t, p.z + cz * p.speed * t) - t * 3);
  const rate = clamp((ground + goal.above - p.y) * .4, -5.2, goal.down ? -.8 : 11); p.climb += clamp(rate - p.climb, -4 * dt, 4 * dt);
  p.x += sx * p.speed * dt; p.z += cz * p.speed * dt; p.y += p.climb * dt; p.t += dt;
}

// ---------- What it looks like. Nose, right wing, up, in metres; the low wing with its slight dihedral, the slim tail boom, the high tail.
const mirror = q => q.map(([a, b, c]) => [a, -b, c]);
const WING = [[[.55, .35, -.35], [.42, 4.6, -.16], [-.62, 4.6, -.16], [-.85, .35, -.35]], [[.42, 4.6, -.16], [.12, 8.1, .06], [-.42, 8.1, .06], [-.62, 4.6, -.16]]];
const PARTS = [
  ...WING.map(q => [q, 1]), ...WING.map(q => [mirror(q), 1]),
  [[[2.3, 0, 0], [1.5, .46, .1], [-.6, .5, .1], [-4.6, .13, .16], [-4.6, -.13, .16], [-.6, -.5, .1], [1.5, -.46, .1]], 1],
  [[[2.3, 0, -.05], [1.6, 0, .42], [.4, 0, .85], [-.7, 0, .72], [-4.7, 0, .28], [-4.7, 0, .05], [-.8, 0, -.5], [1.4, 0, -.45]], .5],
  [[[1.35, 0, .52], [.4, 0, .87], [-.5, 0, .76], [-.3, 0, .4], [1.2, 0, .32]], -1],
  [[[-3.9, 0, .2], [-4.5, 0, 1.45], [-5.2, 0, 1.45], [-4.9, 0, .05]], .5],
  [[[-4.35, 0, 1.45], [-4.6, 1.6, 1.47], [-5.05, 1.6, 1.47], [-5.2, 0, 1.45], [-5.05, -1.6, 1.47], [-4.6, -1.6, 1.47]], 1],
];
// Position lights as the rules want them: red on the left wing tip, green on the right, each from dead ahead to 110 degrees, white behind.
const LIGHTS = [[-8.15, .06, "#ff5148", a => a < 0 && a > -110 * RAD], [8.15, .06, "#38e08a", a => a > 0 && a < 110 * RAD]];

// project([x, y, z] in metres) gives [x, y, pixels per metre]. size: how much larger than life it is drawn.
export function draw(ctx, p, project, eye, size, flash) {
  const sc = Math.sin(p.course), cc = Math.cos(p.course), pitch = Math.atan2(p.climb / RELIEF, p.speed) + (p.speed < 32 ? .05 : .02), sp = Math.sin(pitch), cp = Math.cos(pitch), sb = Math.sin(p.bank), cb = Math.cos(p.bank);
  const nose = [sc * cp, sp, cc * cp], right0 = [cc, 0, -sc], up0 = [-sc * sp, cp, -cc * sp], right = right0.map((v, i) => v * cb - up0[i] * sb), up = up0.map((v, i) => v * cb + right0[i] * sb);
  const at = (a, b, c) => { const k = [0, 1, 2].map(i => (nose[i] * a + right[i] * b + up[i] * c) * size); return project([p.x + k[0], p.y + k[1], p.z + k[2]]); };
  const see = [eye[0] - p.x, eye[1] - p.y, eye[2] - p.z], l = Math.hypot(...see), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const above = dot(up, see) / l, tail = dot(nose, see) > 0, list = PARTS.map(([q, kind], i) => [q, kind, i]); if (tail) list.reverse(); // the end that is nearer comes last
  for (const [q, kind] of list) {
    // Upper sides catch the last of the sky, lower sides lie in the violet of the land.
    const lit = kind === 1 ? (above > 0 ? 1 : 0) : .55; ctx.fillStyle = kind < 0 ? "#4a2350" : `rgb(${[[205, 255], [168, 247], [190, 236]].map(([a, b]) => Math.round(a + (b - a) * lit))})`;
    ctx.beginPath(); q.forEach((v, i) => { const s = at(...v); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); }); ctx.closePath(); ctx.fill();
    if (kind > 0) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = .5; ctx.beginPath(); q.concat([q[0]]).forEach((v, i) => { const s = at(...v); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); }); ctx.stroke(); }
  }
  const aside = Math.atan2(dot(right, see), dot(nose, see)), dotAt = (v, r, c, a) => { const s = at(...v); ctx.globalAlpha = a; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, 7); ctx.fill(); ctx.globalAlpha = 1; };
  for (const [b, c, colour, seen] of LIGHTS) { if (seen(aside)) { dotAt([-.1, b, c], 1.25, colour, 1); dotAt([-.1, b, c], 2.6, colour, .28); } if (flash) { dotAt([-.1, b, c], 1.5, "#ffffff", 1); dotAt([-.1, b, c], 4, "#ffffff", .3); } }
  if (Math.abs(aside) > 110 * RAD) dotAt([-5.2, 0, 1.4], 1.1, "#ffffff", 1);
}
