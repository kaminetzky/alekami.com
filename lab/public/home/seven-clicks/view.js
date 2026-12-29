// The camera. The land is flat, the picture plane stands upright, as in a photograph with a shifted lens: the horizon stays level and
// houses stay straight. Metres on the ground, and pixels of the drawing the composition was made for ("drawing pixels").
// Because the ground is flat, a picture of it that was painted once can be laid under every other place of the camera without an error.

// f: focal length, cx: the place straight ahead, hy: the horizon, h: how high we are. pivot: what we turn round, on the ground.
export const camera = ({ f, cx, hy, h, pivot }) => pose({ f, cx, hy0: hy, h0: h, pivot }, 0, 0, 0, 0);

// turn: how far we have flown round the name, tip: how much higher we are, both keep the name where it is. back and up: metres behind
// and above our place, on the way in.
export function pose(c, turn, tip, back, up) {
  const s = Math.sin(turn), k = Math.cos(turn), [px, py] = c.pivot;
  c.s = s; c.k = k; c.turn = turn; c.x = px - k * px - s * py - s * back; c.y = py + s * px - k * py - k * back;
  c.hy = c.hy0 - c.f * c.h0 * tip / py; c.h = c.h0 * (1 + tip) + up;
  return c;
}
// World to picture: x, y and the distance.
export function project(c, x, y, z = 0, out = []) {
  const dx = x - c.x, dy = y - c.y, v = dx * c.s + dy * c.k; out[0] = c.cx + c.f * (dx * c.k - dy * c.s) / v; out[1] = c.hy + c.f * (c.h - z) / v; out[2] = v; return out;
}
// Picture to world, on the ground. Above the horizon it gives a place far out.
export function ground(c, X, Y, out = []) {
  const v = c.f * c.h / Math.max(Y - c.hy, .5), u = (X - c.cx) * v / c.f; out[0] = c.x + u * c.k + v * c.s; out[1] = c.y - u * c.s + v * c.k; return out;
}
