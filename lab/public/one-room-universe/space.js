// The shape of the universe, and nothing else.
// A box whose opposite faces are the same face:
//   up/down      glued straight across           (y + LY)
//   front/back   glued straight across           (z + LZ)
//   left/right   glued with a reflection in z    (x + LX, -z)
// The result is a Klein bottle times a circle: flat, closed, no edge, no outside.

export const LX = 4.4, LY = 3.0, LZ = 4.6;
export const HX = LX / 2, HZ = LZ / 2;

// The solid parts, shared by the light rays, the walker and the paper plane.
export const WALL = 0.12;            // walls sit on the minimum side of each face
export const CEIL = 2.74;            // the slab above it is 26 cm thick
export const DOOR = { half: 0.68, h: 2.2 };    // in the front/back face, centred on x = 0
export const SIDE = { half: 0.62, h: 2.15 };   // in the left/right face, centred on z = 0
export const GLASS = { x0: -0.75, x1: 0.75, z0: -0.62, z1: 1.46 };

// Group elements act as (x, y, z) -> (x + tx, y + ty, s z + tz), s = +1 or -1.
export const ONE = { s: 1, t: [0, 0, 0] };
export const A = { s: -1, t: [LX, 0, 0] };
export const B = { s: 1, t: [0, 0, LZ] };
export const C = { s: 1, t: [0, LY, 0] };
export const mul = (g, h) => ({ s: g.s * h.s, t: [g.t[0] + h.t[0], g.t[1] + h.t[1], g.s * h.t[2] + g.t[2]] });
export const inv = (g) => ({ s: g.s, t: [-g.t[0], -g.t[1], -g.s * g.t[2]] });
export const act = (g, p) => [p[0] + g.t[0], p[1] + g.t[1], g.s * p[2] + g.t[2]];
export const actDir = (g, v) => [v[0], v[1], g.s * v[2]];

// Bring a thing that has left the box back into it.
// o = { p: [x, y, z], s: handedness, v?: velocity }. Returns the last crossing or 0.
export function wrap(o) {
  let crossed = 0;
  const p = o.p;
  for (let i = 0; i < 4; i++) {
    if (p[0] >= HX || p[0] < -HX) {
      const d = p[0] >= HX ? -1 : 1;
      p[0] += d * LX; p[2] = -p[2]; o.s = -o.s;
      if (o.v) o.v[2] = -o.v[2];
      crossed = -d * 1;
    } else if (p[2] >= HZ || p[2] < -HZ) {
      const d = p[2] >= HZ ? -1 : 1;
      p[2] += d * LZ; crossed = -d * 3;
    } else if (p[1] >= LY || p[1] < 0) {
      const d = p[1] >= LY ? -1 : 1;
      p[1] += d * LY; crossed = -d * 2;
    } else break;
  }
  return crossed;
}

// The six nearest repeats of a point, with the handedness of each.
export const NEAR = [A, inv(A), B, inv(B), C, inv(C)];
